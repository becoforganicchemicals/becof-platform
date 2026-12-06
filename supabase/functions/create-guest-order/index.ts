// supabase/functions/create-guest-order/index.ts
// Creates a standard order with no account attached (user_id stays null) —
// the guest-checkout equivalent of the direct client-side insert Checkout.tsx
// does for a signed-in user. Routed through this edge function (service
// role) instead of an anon RLS policy so the existing "Users can create
// orders" / "Users can view own orders" policies on orders/order_items never
// need to change for authenticated users — a guest-checkout RLS tweak can't
// subtly break the logged-in flow if there isn't one.
//
// Line prices are looked up here from product_variants / products — the
// prices the browser sent are ignored. total_amount is stored as the customer
// saw it, but mpesa-stk-push re-prices the order from the database before
// charging, and refuses to charge less than it really comes to.
//
// Deliberately does NOT touch coupon usage or loyalty points — coupon
// incrementing already happens generically in mpesa-callback/mpesa-stk-query
// keyed off order.coupon_id (not user_id), at the moment payment actually
// clears, so it already covers guest orders correctly. Doing it here too
// would double-increment, and re-introduce the exact "coupon burned before
// payment succeeds" bug that was fixed earlier for the logged-in flow.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { tierUnitPrice } from "../_shared/tiers.ts";

const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

    const fail = (error: string, status = 400) => new Response(JSON.stringify({ success: false, error }), {
        status, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

    try {
        const { email, phone, full_name, address, city, notes, items, total_amount, delivery_fee, coupon_id, discount_amount, affiliate_id } = await req.json();

        if (!email || !String(email).trim()) return fail("Email is required");
        if (!phone || !full_name || !address || !city) return fail("Missing required shipping/contact details");
        if (!Array.isArray(items) || items.length === 0) return fail("Cart is empty");
        if (items.length > 50) return fail("Too many items in one order");
        if (!/^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$/i.test(String(email).trim())) return fail("Enter a valid email address");
        if ([full_name, phone, address, city].some((v) => String(v).length > 300) || String(notes ?? "").length > 2000) {
            return fail("Some details are too long");
        }
        if (typeof total_amount !== "number" || total_amount <= 0) return fail("Invalid order total");
        if (delivery_fee !== undefined && (typeof delivery_fee !== "number" || delivery_fee < 0)) return fail("Invalid delivery fee");
        for (const item of items) {
            if (!item?.product_id || !item?.product_name || !Number.isInteger(item?.quantity) || item.quantity <= 0 || item.quantity > 1000) {
                return fail("Invalid cart item");
            }
            if (item.pack_size_liters !== undefined && item.pack_size_liters !== null
                && (typeof item.pack_size_liters !== "number" || item.pack_size_liters <= 0)) {
                return fail("Invalid pack size");
            }
        }

        const supabase = createClient(
            Deno.env.get("SUPABASE_URL")!,
            Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
        );

        // ── Real prices from the database ──
        const variantIds = items.map((i: any) => i.variant_id).filter(Boolean);
        const productIds = [...new Set(items.map((i: any) => i.product_id))];
        const [{ data: variants }, { data: products }] = await Promise.all([
            variantIds.length
                ? supabase.from("product_variants").select("id, product_id, price, variant_price_tiers (min_quantity, unit_price)").in("id", variantIds)
                : Promise.resolve({ data: [] as any[] }),
            supabase.from("products").select("id, price").in("id", productIds),
        ]);
        const unitPriceOf = (item: any): number | null => {
            if (item.variant_id) {
                const v = (variants ?? []).find((x: any) => x.id === item.variant_id);
                // Bulk price tier for this many packs (same rule as the order_items trigger).
                return v && v.product_id === item.product_id ? tierUnitPrice(Number(v.price), v.variant_price_tiers, Number(item.quantity)) : null;
            }
            const p = (products ?? []).find((x: any) => x.id === item.product_id) as { price: number } | undefined;
            return p ? Number(p.price) : null;
        };
        const pricedItems = [];
        for (const item of items) {
            const unit_price = unitPriceOf(item);
            if (unit_price === null) return fail("A product in your cart is no longer available. Please refresh your cart.");
            pricedItems.push({ ...item, unit_price });
        }

        const shipping_address = { full_name, phone, address, city };

        const { data: order, error: orderErr } = await supabase.from("orders").insert({
            user_id: null,
            email: String(email).trim(),
            total_amount,
            delivery_fee: delivery_fee || 0,
            shipping_address,
            notes: notes || null,
            coupon_id: coupon_id || null,
            discount_amount: discount_amount || 0,
            payment_method: "mpesa",
            payment_status: "pending",
            status: "received",
            order_type: "standard",
            affiliate_id: affiliate_id || null,
        }).select("id").single();

        if (orderErr || !order) return fail(orderErr?.message || "Failed to create order", 500);

        const orderItems = pricedItems.map((item: any) => ({
            order_id: order.id,
            product_id: item.product_id,
            variant_id: item.variant_id || null,
            pack_size_liters: item.pack_size_liters ?? null,
            product_name: item.product_name,
            quantity: item.quantity,
            unit_price: item.unit_price,
            total_price: item.unit_price * item.quantity,
        }));
        const { error: itemsErr } = await supabase.from("order_items").insert(orderItems);
        if (itemsErr) {
            // Order row exists but its items failed — better to leave a
            // traceable orphaned "received" order for admin to spot than to
            // silently report success with no line items on it.
            return fail(itemsErr.message, 500);
        }

        return new Response(JSON.stringify({ success: true, order_id: order.id }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
    } catch (err) {
        console.error("create-guest-order error:", err);
        return fail("Could not create the order. Please try again.", 500);
    }
});
