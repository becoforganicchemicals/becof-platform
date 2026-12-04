// supabase/functions/mpesa-callback/index.ts
// Receives the Daraja STK Push result callback (DARAJA_CALLBACK_URL) and finalises the order.
// Only relevant once MOCK_MODE is turned off in mpesa-stk-push — set this function's
// verify_jwt to false in config.toml since Safaricom never sends a Supabase auth header.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { queryStkStatus } from "../_shared/daraja.ts";

// Safaricom cancellation code — everything else is treated as a generic failure.
const USER_CANCELLED_CODE = 1032;

serve(async (req) => {
    // Always acknowledge with 200 + ResultCode 0 so Safaricom doesn't retry the callback,
    // even when we fail to process it internally.
    const ack = () => new Response(JSON.stringify({ ResultCode: 0, ResultDesc: "Accepted" }), {
        headers: { "Content-Type": "application/json" },
    });

    try {
        const payload = await req.json();
        const stkCallback = payload?.Body?.stkCallback;

        if (!stkCallback?.CheckoutRequestID) {
            console.error("mpesa-callback: missing CheckoutRequestID", JSON.stringify(payload));
            return ack();
        }

        const { CheckoutRequestID, ResultCode, CallbackMetadata } = stkCallback;

        const supabase = createClient(
            Deno.env.get("SUPABASE_URL")!,
            Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
        );

        // We don't know order_type from the callback itself, so look it up by
        // the CheckoutRequestID we stored when the STK push was sent.
        // payment_status/coupon_id/points_redeemed are fetched so we can (a)
        // tell whether this order was already marked paid before (idempotency
        // — Safaricom can retry a callback) and (b) apply the coupon/points
        // side effects exactly once, at the moment payment actually lands.
        const { data: standardOrder } = await supabase
            .from("orders")
            .select("id, user_id, payment_status, coupon_id, points_redeemed, total_amount")
            .eq("mpesa_checkout_request_id", CheckoutRequestID)
            .maybeSingle();

        let table: "orders" | "custom_orders" | null = null;
        let order: { id: string; user_id: string | null; payment_status?: string | null; coupon_id?: string | null; points_redeemed?: number | null; total_amount?: number | null; deposit_amount?: number | null } | null = null;

        if (standardOrder) {
            table = "orders";
            order = standardOrder;
        } else {
            const { data: customOrder } = await supabase
                .from("custom_orders")
                .select("id, user_id, deposit_amount")
                .eq("mpesa_checkout_request_id", CheckoutRequestID)
                .maybeSingle();
            if (customOrder) {
                table = "custom_orders";
                order = customOrder;
            }
        }

        if (!table || !order) {
            console.error("mpesa-callback: no order found for CheckoutRequestID", CheckoutRequestID);
            return ack();
        }

        const isCustom = table === "custom_orders";
        const orderType = isCustom ? "custom" : "standard";

        // This URL is public (Safaricom sends no auth header), so anyone could
        // post a fake "ResultCode: 0" here. Never trust the body: ask Safaricom
        // directly how this STK push really ended, and act only on that answer.
        // If Safaricom hasn't resolved it yet, change nothing — the admin
        // "Check M-Pesa status" button (mpesa-stk-query) can settle it later.
        // Safaricom sends the callback the moment the payment completes, and
        // its query endpoint can lag a few seconds behind — retry briefly.
        let verified = await queryStkStatus(CheckoutRequestID);
        for (let attempt = 1; !verified.resolved && attempt <= 3; attempt++) {
            await new Promise(r => setTimeout(r, 2500));
            verified = await queryStkStatus(CheckoutRequestID);
        }
        if (!verified.resolved) {
            console.error("mpesa-callback: Daraja has not resolved", CheckoutRequestID, "-", verified.description, "| callback said", ResultCode);
            return ack();
        }
        if (String(verified.resultCode) !== String(ResultCode)) {
            console.error("mpesa-callback: callback ResultCode", ResultCode, "does not match Daraja", verified.resultCode, "for", CheckoutRequestID, "— using Daraja");
        }
        const verifiedCode = Number(verified.resultCode);

        if (verifiedCode === 0) {
            // Payment is confirmed by Safaricom. The receipt number only arrives
            // in the callback body, so it is taken from there, but only if it
            // looks like a real M-Pesa receipt (letters and digits).
            const items: Array<{ Name: string; Value: string | number }> = CallbackMetadata?.Item ?? [];
            const getItem = (name: string) => items.find(i => i.Name === name)?.Value;
            const amount = isCustom ? order.deposit_amount : order.total_amount;
            const rawReceipt = getItem("MpesaReceiptNumber");
            const receipt = typeof rawReceipt === "string" && /^[A-Z0-9]{6,20}$/i.test(rawReceipt) ? rawReceipt : undefined;

            // Atomic "claim": only updates (and returns) a row if this call is
            // the one moving the order into paid. The order status moves to
            // confirmed / deposit_paid only here, so a late or repeated
            // callback can never pull an order an admin has already
            // dispatched or delivered back to "confirmed".
            const { data: claimedRows } = await supabase.from(table)
                .update({
                    payment_status: "paid",
                    status: isCustom ? "deposit_paid" : "confirmed",
                    ...(isCustom ? { deposit_paid: true } : {}),
                })
                .eq("id", order.id)
                .neq("payment_status", "paid")
                .select("id");
            const wonTheRace = (claimedRows?.length ?? 0) > 0;

            // Backfill the receipt even when mpesa-stk-query marked the order
            // paid first (query responses carry no receipt; only this callback does).
            if (receipt) {
                await supabase.from(table).update({
                    mpesa_receipt_number: receipt,
                    ...(isCustom ? { deposit_receipt: receipt } : {}),
                }).eq("id", order.id);
            }

            // Coupon usage + points redemption are applied exactly once, only
            // for standard orders, only on the actual transition into "paid"
            // — never on a retried/duplicate callback for an order already
            // marked paid. This is deliberately AFTER payment succeeds, not
            // at order creation, so an abandoned/failed payment never costs
            // the customer a coupon use or their points.
            if (!isCustom && wonTheRace) {
                if (order.coupon_id) {
                    const { data: coupon } = await supabase.from("coupons").select("current_uses").eq("id", order.coupon_id).maybeSingle();
                    if (coupon) {
                        await supabase.from("coupons").update({ current_uses: coupon.current_uses + 1 }).eq("id", order.coupon_id);
                    }
                }
                if (order.points_redeemed && order.points_redeemed > 0) {
                    const { data: existingRedemption } = await supabase
                        .from("loyalty_points")
                        .select("id")
                        .eq("order_id", order.id)
                        .eq("type", "redemption")
                        .maybeSingle();
                    if (!existingRedemption && order.user_id) {
                        const { data: ledger } = await supabase.from("loyalty_points").select("points, expires_at").eq("user_id", order.user_id);
                        const now = new Date();
                        const balance = (ledger || []).reduce((sum, row) => {
                            const valid = !row.expires_at || new Date(row.expires_at) > now;
                            return valid ? sum + row.points : sum;
                        }, 0);
                        // Best-effort: if the customer's balance can no longer cover
                        // this (e.g. spent on a different order that paid first), skip
                        // the deduction rather than block a payment that already
                        // succeeded — this is intentionally not a hard failure.
                        if (balance >= order.points_redeemed) {
                            await supabase.from("loyalty_points").insert({
                                user_id: order.user_id,
                                points: -order.points_redeemed,
                                type: "redemption",
                                order_id: order.id,
                                description: `Redeemed on order #${String(order.id).slice(0, 8).toUpperCase()}`,
                            });
                        } else {
                            console.error(`mpesa-callback: insufficient points balance to redeem on order ${order.id} (have ${balance}, need ${order.points_redeemed}) — skipping redemption`);
                        }
                    }
                }
            }

            // Tell the customer once, when the order first becomes paid, not
            // again for every retried callback.
            if (wonTheRace && order.user_id) {
                await supabase.from("order_notifications").insert({
                    user_id: order.user_id,
                    order_id: order.id,
                    order_type: orderType,
                    type: "payment_received",
                    message: `Payment of KES ${Number(amount).toLocaleString()} received.${receipt ? ` Receipt: ${receipt}` : ""}`,
                });
            }

            if (wonTheRace) {
                const { data: emailResult, error: emailError } = await supabase.functions.invoke("send-order-email", {
                    body: { order_id: order.id, order_type: orderType, type: "payment_received", amount, receipt },
                });
                if (emailError || !emailResult?.success) {
                    console.error("mpesa-callback: payment email not sent", emailError?.message ?? emailResult);
                }
            }
        } else {
            // Never downgrade an order that is already paid.
            await supabase.from(table).update({
                payment_status: verifiedCode === USER_CANCELLED_CODE ? "cancelled" : "failed",
            }).eq("id", order.id).neq("payment_status", "paid");
        }

        return ack();
    } catch (err) {
        console.error("mpesa-callback error:", err);
        return ack();
    }
});
