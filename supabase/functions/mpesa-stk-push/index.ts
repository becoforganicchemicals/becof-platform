// supabase/functions/mpesa-stk-push/index.ts
// LIVE Daraja STK Push — production credentials, real money moves. Set MOCK_MODE = true
// to fall back to the simulated flow (e.g. for local/demo use without real payments).
//
// The amount charged is worked out HERE from the database, never taken from the
// request: a standard order is re-priced from current pack prices, its coupon and
// its points (see _shared/pricing.ts); a custom order charges the deposit an admin
// set. The request's `amount` field is ignored — older website builds still send it.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCaller } from "../_shared/caller.ts";
import { darajaPassword, darajaTimestamp, getDarajaToken } from "../_shared/daraja.ts";
import { expectedOrderTotal, pointsBalanceOf, TOTAL_TOLERANCE_KES, type CouponRow } from "../_shared/pricing.ts";
import { tierUnitPrice } from "../_shared/tiers.ts";

const MOCK_MODE = false; // ← LIVE: real Daraja production API, real charges

// ── Real Daraja credentials (set these in Supabase Edge Function secrets) ──
// DARAJA_CONSUMER_KEY, DARAJA_CONSUMER_SECRET, DARAJA_SHORTCODE (PayBill),
// DARAJA_PASSKEY, DARAJA_CALLBACK_URL → https://<project>.supabase.co/functions/v1/mpesa-callback

const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// deno-lint-ignore no-explicit-any
type Supabase = any; // untyped client: this project has no generated Deno types

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const fail = (error: string, status = 400) => json({ success: false, error }, status);

/** What a standard order should cost right now, from database prices. */
const priceStandardOrder = async (supabase: Supabase, order: Record<string, any>) => {
    const { data: items } = await supabase
        .from("order_items")
        .select("product_id, variant_id, quantity")
        .eq("order_id", order.id);
    if (!items || items.length === 0) return { error: "This order has no items." };

    const variantIds = items.map((i: any) => i.variant_id).filter(Boolean);
    const productIds = [...new Set(items.map((i: any) => i.product_id))];
    const [{ data: variants }, { data: products }] = await Promise.all([
        variantIds.length
            ? supabase.from("product_variants").select("id, product_id, price, variant_price_tiers (min_quantity, unit_price)").in("id", variantIds)
            : Promise.resolve({ data: [] as any[] }),
        supabase.from("products").select("id, price").in("id", productIds),
    ]);

    const lines = [];
    for (const item of items as any[]) {
        const quantity = Number(item.quantity);
        if (!Number.isInteger(quantity) || quantity <= 0) return { error: "This order has an invalid quantity." };
        let unitPrice: number | undefined;
        if (item.variant_id) {
            const v = (variants ?? []).find((x: any) => x.id === item.variant_id);
            // The pack must belong to the product on the line, or a cheap pack of
            // one product could be used to price another.
            if (!v || v.product_id !== item.product_id) return { error: "A pack size on this order no longer exists." };
            // Bulk price tier for this many packs (same rule as the order_items trigger).
            unitPrice = tierUnitPrice(Number(v.price), v.variant_price_tiers, quantity);
        } else {
            // Lines from before pack sizes existed: the product's listed price (CartContext legacyPack).
            const p = (products ?? []).find((x: any) => x.id === item.product_id) as { price: number } | undefined;
            if (!p) return { error: "A product on this order no longer exists." };
            unitPrice = Number(p.price);
        }
        lines.push({ unitPrice, quantity });
    }

    let coupon: CouponRow | null = null;
    if (order.coupon_id) {
        const { data } = await supabase.from("coupons").select("*").eq("id", order.coupon_id).maybeSingle();
        coupon = (data as CouponRow | null) ?? null;
    }

    let pointsBalance = 0;
    const pointsRequested = Number(order.points_redeemed || 0);
    if (pointsRequested > 0 && order.user_id) {
        const { data: ledger } = await supabase.from("loyalty_points").select("points, expires_at").eq("user_id", order.user_id);
        pointsBalance = pointsBalanceOf(ledger ?? []);
    }

    return { expected: expectedOrderTotal({ lines, coupon, pointsRequested, pointsBalance }) };
};

serve(async (req) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

    try {
        const { phone, order_id, order_type = "standard" } = await req.json();
        if (!phone || !order_id) return fail("phone and order_id are required");

        // Normalise phone → 2547XXXXXXXX / 2541XXXXXXXX
        const normalised = String(phone).replace(/\s/g, "").replace(/^(\+?254|0)/, "254");
        if (!/^254[17]\d{8}$/.test(normalised)) return fail("Enter a valid Safaricom number, e.g. 0712 345 678");

        const isCustom = order_type === "custom";
        const table = isCustom ? "custom_orders" : "orders";

        const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
        const { data: order } = await supabase.from(table).select("*").eq("id", order_id).maybeSingle();
        if (!order) return fail("Order not found", 404);

        // An order that belongs to an account can only be paid by that account
        // (or an admin). Guest orders have no owner: their unguessable id, which
        // only the person who placed the order has, is the key.
        const caller = await getCaller(req);
        if (order.user_id && order.user_id !== caller.userId && !caller.isAdmin) return fail("Order not found", 404);

        if (order.payment_status === "paid" || (isCustom && order.deposit_paid)) {
            return fail("This order has already been paid.", 409);
        }

        // ── The amount to charge, from the database ──
        let chargeAmount: number;
        if (isCustom) {
            chargeAmount = Number(order.deposit_amount);
            if (!(chargeAmount > 0)) return fail("No deposit has been set for this order yet.", 409);
        } else {
            const priced = await priceStandardOrder(supabase, order);
            if ("error" in priced) return fail(priced.error as string, 409);
            const recorded = Number(order.total_amount);
            // The customer pays the total they agreed at checkout, but never less
            // than what the items, coupon and points actually come to today.
            if (!(recorded >= priced.expected!.total - TOTAL_TOLERANCE_KES)) {
                console.error(`mpesa-stk-push: order ${order.id} total ${recorded} is below the recomputed ${priced.expected!.total}`, priced.expected);
                return fail("Prices or your coupon have changed since this order was placed. Please place the order again from your cart.", 409);
            }
            chargeAmount = recorded;
        }
        const amount = Math.ceil(chargeAmount);

        if (MOCK_MODE) {
            // ── MOCK: simulate STK push, auto-confirm after 6 s ──
            const mockCheckoutRequestId = `mock-${Date.now()}`;
            await supabase.from(table).update({
                mpesa_checkout_request_id: mockCheckoutRequestId,
                payment_status: "awaiting_pin",
                phone_number: normalised,
            }).eq("id", order_id);

            const confirmAsync = async () => {
                await new Promise(r => setTimeout(r, 6000));
                const mockReceipt = `MPX${Math.random().toString(36).substring(2, 10).toUpperCase()}`;
                await supabase.from(table).update({
                    payment_status: "paid",
                    mpesa_receipt_number: mockReceipt,
                    status: isCustom ? "deposit_paid" : "confirmed",
                    ...(isCustom ? { deposit_paid: true, deposit_receipt: mockReceipt } : {}),
                }).eq("id", order_id);
                if (order.user_id) {
                    await supabase.from("order_notifications").insert({
                        user_id: order.user_id, order_id, order_type,
                        type: "payment_received",
                        message: `Payment of KES ${amount} received. Receipt: ${mockReceipt}`,
                    });
                }
                const { data: emailResult, error: emailError } = await supabase.functions.invoke("send-order-email", {
                    body: { order_id, order_type, type: "payment_received", amount, receipt: mockReceipt },
                });
                if (emailError || !emailResult?.success) {
                    console.error("mpesa-stk-push: payment email not sent", emailError?.message ?? emailResult);
                }
            };
            // @ts-ignore Deno runtime
            if (typeof EdgeRuntime !== "undefined") EdgeRuntime.waitUntil(confirmAsync());
            else confirmAsync();

            return json({
                success: true,
                CheckoutRequestID: mockCheckoutRequestId,
                CustomerMessage: `[MOCK] STK push sent to ${normalised}. Enter PIN to confirm.`,
            });
        }

        // ── REAL Daraja STK Push ──
        const access_token = await getDarajaToken();
        if (!access_token) {
            return fail("Failed to authenticate with Daraja — check DARAJA_CONSUMER_KEY/DARAJA_CONSUMER_SECRET", 500);
        }

        const shortcode = Deno.env.get("DARAJA_SHORTCODE")!;
        const timestamp = darajaTimestamp();
        const stkRes = await fetch("https://api.safaricom.co.ke/mpesa/stkpush/v1/processrequest", {
            method: "POST",
            headers: { Authorization: `Bearer ${access_token}`, "Content-Type": "application/json" },
            body: JSON.stringify({
                BusinessShortCode: shortcode,
                Password: darajaPassword(timestamp),
                Timestamp: timestamp,
                TransactionType: "CustomerPayBillOnline",
                Amount: amount,
                PartyA: normalised,
                PartyB: shortcode,
                PhoneNumber: normalised,
                CallBackURL: Deno.env.get("DARAJA_CALLBACK_URL")!,
                AccountReference: `BECOF-${String(order_id).slice(0, 8).toUpperCase()}`,
                TransactionDesc: "Becof Organic Chemicals Payment",
            }),
        });
        const stkData = await stkRes.json().catch(() => ({}));

        if (stkData.ResponseCode === "0") {
            await supabase.from(table).update({
                mpesa_checkout_request_id: stkData.CheckoutRequestID,
                payment_status: "awaiting_pin",
                phone_number: normalised,
            }).eq("id", order_id);

            return json({ success: true, amount, CheckoutRequestID: stkData.CheckoutRequestID, CustomerMessage: stkData.CustomerMessage });
        }

        // Daraja rejected the request (bad shortcode/passkey, invalid phone, etc.)
        return fail(stkData.errorMessage || stkData.ResponseDescription || "STK push request failed");

    } catch (err) {
        console.error("mpesa-stk-push error:", err);
        return fail("Something went wrong starting the payment. Please try again.", 500);
    }
});
