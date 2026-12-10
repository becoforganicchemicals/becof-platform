// supabase/functions/send-order-email/index.ts
// Sends transactional emails via Resend.
//
// Who may send what (anyone holding the public anon key can call this):
//   order_placed, custom_order_placed  the person who placed the order, within
//                                      30 minutes of placing it (guest orders:
//                                      whoever holds the order id)
//   payment_received                   our own payment functions, or an admin
//   order_status_update,
//   custom_order_ready                 an admin
// Every value put into an email is HTML-escaped.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCaller, isRecent } from "../_shared/caller.ts";
import { escapeHtml as h, plainSubject } from "../_shared/html.ts";

const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const FROM_EMAIL = "Becof Organic Chemicals <orders@becoforganicchemicals.com>";
const ADMIN_EMAIL = Deno.env.get("ADMIN_EMAIL") || "admin@becoforganicchemicals.com";
const PLACED_WINDOW_MINUTES = 30;

type SendResult = { to: string; ok: boolean; mocked: boolean; error?: string };

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const kes = (n: unknown) => `KES ${Number(n || 0).toLocaleString()}`;

const brandHeader = `
  <div style="background:#166534;padding:24px 32px;border-radius:12px 12px 0 0;">
    <h1 style="color:#fff;margin:0;font-size:20px;font-family:sans-serif;">Becof Organic Chemicals</h1>
    <p style="color:#bbf7d0;margin:4px 0 0;font-size:13px;font-family:sans-serif;">Growing with Purpose</p>
  </div>
`;
const brandFooter = `
  <div style="background:#f1f5f9;padding:16px 32px;border-radius:0 0 12px 12px;text-align:center;">
    <p style="color:#94a3b8;font-size:12px;font-family:sans-serif;margin:0;">
      © ${new Date().getFullYear()} Becof Organic Chemicals Limited · Ongata Rongai, Kajiado County, Kenya<br/>
      <a href="https://www.becoforganicchemicals.com" style="color:#16a34a;">www.becoforganicchemicals.com</a>
    </p>
  </div>
`;

serve(async (req) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

    // Per request — a module-level list would carry one request's recipients into the next response.
    const sendResults: SendResult[] = [];
    const sendEmail = async (to: string, subject: string, html: string) => {
        if (!to) {
            console.warn("[send-order-email] Skipped — no recipient email:", subject);
            sendResults.push({ to: "", ok: false, mocked: false, error: "missing recipient email" });
            return;
        }
        if (!RESEND_API_KEY) {
            console.log("[MOCK EMAIL] To:", to, "Subject:", subject);
            sendResults.push({ to, ok: false, mocked: true });
            return;
        }
        const res = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
            body: JSON.stringify({ from: FROM_EMAIL, to, subject: plainSubject(subject), html }),
        });
        if (!res.ok) {
            const body = await res.text().catch(() => "");
            console.error("[send-order-email] Resend API error", res.status, body);
            sendResults.push({ to, ok: false, mocked: false, error: `Resend ${res.status}` });
            return;
        }
        sendResults.push({ to, ok: true, mocked: false });
    };

    try {
        const { order_id, order_type = "standard", type, amount, receipt, deposit_amount, status_label } = await req.json();
        if (!order_id || !type) return json({ success: false, error: "order_id and type are required" }, 400);

        const caller = await getCaller(req);

        const supabase = createClient(
            Deno.env.get("SUPABASE_URL")!,
            Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
        );

        // Fetch order + user email
        const table = order_type === "custom" ? "custom_orders" : "orders";
        const { data: order } = await supabase.from(table).select("*").eq("id", order_id).maybeSingle();
        if (!order) return json({ success: false, error: "Order not found" }, 404);

        // ── Who may send this email? ──
        const isOwner = !order.user_id || order.user_id === caller.userId;
        const allowed =
            type === "order_placed" || type === "custom_order_placed"
                ? caller.isAdmin || (isOwner && isRecent(order.created_at, PLACED_WINDOW_MINUTES))
                : caller.isAdmin; // payment_received, order_status_update, custom_order_ready
        if (!allowed) return json({ success: false, error: "Not allowed" }, 403);

        let customerEmail = order.email || "";
        if (!customerEmail && order.user_id) {
            const { data: userData } = await supabase.auth.admin.getUserById(order.user_id);
            customerEmail = userData?.user?.email || "";
        }

        const orderRef = h(String(order_id).slice(0, 8).toUpperCase());

        // ── Email templates by type ──
        // "order_placed" fires the moment the order row is created, before the
        // M-Pesa prompt is even sent. The customer is NOT emailed here — they
        // already have the STK push on their phone, and emailing them "please
        // pay" before they've paid just reads as a confirmation for an unpaid
        // order. Their first email is "payment_received" once M-Pesa confirms.
        // The admin alert still goes out now so unpaid/abandoned checkouts
        // stay visible and can be followed up by phone.
        if (type === "order_placed") {
            await sendEmail(ADMIN_EMAIL, `New Order #${String(order_id).slice(0, 8).toUpperCase()} – ${kes(order.total_amount)} (unpaid)`, `
        <div style="max-width:560px;margin:0 auto;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
          ${brandHeader}
          <div style="padding:32px;background:#fff;font-family:sans-serif;">
            <h2 style="color:#166534;margin:0 0 16px;">New Order Received</h2>
            <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:16px;margin-bottom:20px;">
              <p style="margin:0;font-weight:600;color:#166534;">Order #${orderRef}</p>
              <p style="margin:4px 0 0;color:#475569;font-size:14px;">Amount: ${h(kes(order.total_amount))} (delivery: ${order.delivery_fee ? h(kes(order.delivery_fee)) : "free"})</p>
              <p style="margin:4px 0 0;color:#475569;font-size:14px;">Customer: ${h(order.shipping_address?.full_name)}</p>
              <p style="margin:4px 0 0;color:#475569;font-size:14px;">Phone: ${h(order.shipping_address?.phone)}</p>
              <p style="margin:4px 0 0;color:#b45309;font-size:14px;">Payment: awaiting M-Pesa — customer's first email goes out once payment is confirmed</p>
            </div>
            <a href="https://www.becoforganicchemicals.com/admin" style="background:#166534;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;">View in Admin Dashboard</a>
          </div>
          ${brandFooter}
        </div>
      `);
        }

        if (type === "payment_received") {
            const paid = amount ?? (order_type === "custom" ? order.deposit_amount : order.total_amount);
            const receiptNo = receipt || order.mpesa_receipt_number || "";
            await sendEmail(customerEmail, `Payment Confirmed – #${String(order_id).slice(0, 8).toUpperCase()} | Becof Organic Chemicals`, `
        <div style="max-width:560px;margin:0 auto;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
          ${brandHeader}
          <div style="padding:32px;background:#fff;font-family:sans-serif;">
            <h2 style="color:#166534;margin:0 0 8px;">Payment Confirmed ✓</h2>
            <p style="color:#475569;margin:0 0 20px;">Your M-Pesa payment has been received successfully.</p>
            <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:16px;margin-bottom:20px;">
              ${receiptNo ? `<p style="margin:0;font-weight:600;color:#166534;">Receipt: ${h(receiptNo)}</p>` : ""}
              <p style="margin:${receiptNo ? "4px 0 0" : "0"};color:#475569;font-size:14px;">Amount Paid: ${h(kes(paid))}</p>
              <p style="margin:4px 0 0;color:#475569;font-size:14px;">Order #${orderRef}</p>
            </div>
            <p style="color:#475569;font-size:14px;">
              We will process your order and notify you when it's dispatched.
              For any queries, contact us at support@becoforganicchemicals.com
            </p>
          </div>
          ${brandFooter}
        </div>
      `);
        }

        if (type === "order_status_update") {
            await sendEmail(customerEmail, `Order Update – #${String(order_id).slice(0, 8).toUpperCase()} | Becof Organic Chemicals`, `
        <div style="max-width:560px;margin:0 auto;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
          ${brandHeader}
          <div style="padding:32px;background:#fff;font-family:sans-serif;">
            <h2 style="color:#166534;margin:0 0 8px;">Order Update</h2>
            <p style="color:#475569;margin:0 0 20px;">Your order #${orderRef} has been updated.</p>
            <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:16px;margin-bottom:20px;">
              <p style="margin:0;font-weight:600;color:#166534;">New Status: ${h(status_label)}</p>
              <p style="margin:4px 0 0;color:#475569;font-size:14px;">Order #${orderRef}</p>
            </div>
            <a href="https://www.becoforganicchemicals.com/profile" style="background:#166534;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;">View My Orders</a>
          </div>
          ${brandFooter}
        </div>
      `);
        }

        if (type === "custom_order_placed") {
            await sendEmail(customerEmail || order.email, `Custom Order Received – #${String(order_id).slice(0, 8).toUpperCase()} | Becof Organic Chemicals`, `
        <div style="max-width:560px;margin:0 auto;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
          ${brandHeader}
          <div style="padding:32px;background:#fff;font-family:sans-serif;">
            <h2 style="color:#166534;margin:0 0 8px;">Custom Order Received 🌱</h2>
            <p style="color:#475569;margin:0 0 20px;">Hi ${h(order.full_name)},</p>
            <p style="color:#475569;margin:0 0 20px;">
              We've received your custom order request for <strong>${h(order.product_name)}</strong>.
              Our team will review it and get back to you shortly.
            </p>
            <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:16px;margin-bottom:20px;">
              <p style="margin:0;font-weight:600;color:#166534;">Reference #${orderRef}</p>
              <p style="margin:4px 0 0;color:#475569;font-size:14px;">Product: ${h(order.product_name)}</p>
              <p style="margin:4px 0 0;color:#475569;font-size:14px;">Quantity: ${h(order.quantity)} ${h(order.unit || "")}</p>
              <p style="margin:4px 0 0;color:#475569;font-size:14px;">Delivery to: ${h(order.delivery_address)}, ${h(order.city)}</p>
            </div>
            <p style="color:#475569;font-size:14px;">
              <strong>Next steps:</strong> Our sales team will contact you on <strong>${h(order.phone)}</strong>
              to discuss availability, pricing, delivery fees, and deposit amount.
            </p>
          </div>
          ${brandFooter}
        </div>
      `);

            // Notify admins of new custom order
            await sendEmail(ADMIN_EMAIL, `New Custom Order #${String(order_id).slice(0, 8).toUpperCase()} – ${String(order.product_name ?? "").slice(0, 80)}`, `
        <div style="max-width:560px;margin:0 auto;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
          ${brandHeader}
          <div style="padding:32px;background:#fff;font-family:sans-serif;">
            <h2 style="color:#166534;margin:0 0 16px;">New Custom Order</h2>
            <div style="background:#fef9c3;border:1px solid #fde68a;border-radius:8px;padding:16px;margin-bottom:20px;">
              <p style="margin:0;font-weight:600;color:#92400e;">Requires Review</p>
            </div>
            <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:16px;margin-bottom:20px;">
              <p style="margin:0;font-weight:600;color:#166534;">Reference #${orderRef}</p>
              <p style="margin:4px 0 0;color:#475569;font-size:14px;">Product: ${h(order.product_name)}</p>
              <p style="margin:4px 0 0;color:#475569;font-size:14px;">Qty: ${h(order.quantity)} ${h(order.unit || "")}</p>
              <p style="margin:4px 0 0;color:#475569;font-size:14px;">Customer: ${h(order.full_name)}</p>
              <p style="margin:4px 0 0;color:#475569;font-size:14px;">Phone: ${h(order.phone)}</p>
              <p style="margin:4px 0 0;color:#475569;font-size:14px;">Email: ${h(order.email || "N/A")}</p>
              <p style="margin:4px 0 0;color:#475569;font-size:14px;">Delivery: ${h(order.delivery_address)}, ${h(order.city)}</p>
              ${order.notes ? `<p style="margin:4px 0 0;color:#475569;font-size:14px;white-space:pre-line;">Notes: ${h(order.notes)}</p>` : ""}
            </div>
            <a href="https://www.becoforganicchemicals.com/admin" style="background:#166534;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;">Review in Admin Dashboard</a>
          </div>
          ${brandFooter}
        </div>
      `);
        }

        if (type === "custom_order_ready") {
            await sendEmail(customerEmail || order.email, `Your Custom Order is Ready – #${String(order_id).slice(0, 8).toUpperCase()} | Becof Organic Chemicals`, `
        <div style="max-width:560px;margin:0 auto;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
          ${brandHeader}
          <div style="padding:32px;background:#fff;font-family:sans-serif;">
            <h2 style="color:#166534;margin:0 0 8px;">Your Order is Ready! 🎉</h2>
            <p style="color:#475569;margin:0 0 20px;">Hi ${h(order.full_name)},</p>
            <p style="color:#475569;margin:0 0 20px;">
              Great news! Your custom order for <strong>${h(order.product_name)}</strong> is ready.
            </p>
            <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:16px;margin-bottom:20px;">
              <p style="margin:0;font-weight:600;color:#166534;">Deposit Required: ${h(kes(deposit_amount || order.deposit_amount))}</p>
              <p style="margin:4px 0 0;color:#475569;font-size:14px;">Order #${orderRef}</p>
              <p style="margin:4px 0 0;color:#475569;font-size:14px;">Product: ${h(order.product_name)}</p>
            </div>
            <p style="color:#475569;font-size:14px;margin-bottom:20px;">
              Please log in to your account to pay the deposit and confirm your order.
              Our sales team may also call you to arrange delivery details.
            </p>
            <a href="https://www.becoforganicchemicals.com/profile" style="background:#166534;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;">Pay Deposit Now</a>
          </div>
          ${brandFooter}
        </div>
      `);
        }

        // success = at least one email actually went out through Resend.
        // If RESEND_API_KEY isn't configured, or Resend rejected every send,
        // or there was no recipient to send to at all, this is false — the
        // caller can then tell the admin the update saved but the email didn't go out.
        return json({
            success: sendResults.some(r => r.ok),
            mocked: sendResults.some(r => r.mocked),
            missingRecipient: sendResults.some(r => r.error === "missing recipient email"),
            // Recipient addresses are shown to admins only.
            ...(caller.isAdmin ? { results: sendResults } : {}),
        });

    } catch (err) {
        console.error("[send-order-email]", err);
        return json({ success: false, error: "Email could not be sent" }, 500);
    }
});
