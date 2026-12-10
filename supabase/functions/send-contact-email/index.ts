// supabase/functions/send-contact-email/index.ts
// The contact form posts here. This function saves the message to
// contact_messages (the admin inbox) and then emails the team and the sender.
//
// Saving and emailing happen together so every email belongs to exactly one
// saved message: the function can't be replayed to send emails on its own.
// The checks match the contact_messages insert policy (migration 0007) and
// src/lib/validation.ts.
//
// The confirmation goes to an address typed into a public form, so it never
// repeats what the sender wrote (name or message): otherwise anyone could use
// it to send their own text to any inbox under the Becof name.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { escapeHtml as h, plainSubject } from "../_shared/html.ts";

const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const FROM_EMAIL = "Becof Website <noreply@becoforganicchemicals.com>";
const TEAM_EMAIL = "info@becoforganic.com";

// Must match TOPICS in src/pages/Contact.tsx.
const TOPICS = new Set([
    "Product Inquiry",
    "Bulk / Wholesale Order",
    "Partnership Opportunity",
    "Technical Support",
    "Sustainability & Certification",
    "Media & Press",
    "Other",
]);
const EMAIL_RE = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$/i;

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const sendEmail = async (to: string, subject: string, html: string, replyTo?: string): Promise<boolean> => {
    if (!RESEND_API_KEY) {
        console.log("[MOCK EMAIL] To:", to, "| Subject:", subject);
        return false;
    }
    // Never throws: the message is already saved when this runs, and an error
    // here must not tell the visitor it failed (they would send it again).
    try {
        const res = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${RESEND_API_KEY}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ from: FROM_EMAIL, to, subject: plainSubject(subject), html, ...(replyTo ? { reply_to: replyTo } : {}) }),
        });
        if (!res.ok) console.error("Resend error:", res.status, await res.text().catch(() => ""));
        return res.ok;
    } catch (err) {
        console.error("Resend request failed:", err);
        return false;
    }
};

const brandHeader = `
  <div style="background:#166534;padding:24px 32px;border-radius:12px 12px 0 0;">
    <h1 style="color:#fff;margin:0;font-size:20px;font-family:Georgia,serif;">Becof Organic Chemicals</h1>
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

    try {
        const body = await req.json().catch(() => ({}));
        const name = String(body.name ?? "").trim();
        const email = String(body.email ?? "").trim();
        const phone = String(body.phone ?? "").trim();
        const topic = TOPICS.has(String(body.topic ?? "")) ? String(body.topic) : "";
        const message = String(body.message ?? "").trim();

        // ── Validate (same limits as the contact_messages insert policy) ──
        if (name.length < 2 || name.length > 160) return json({ success: false, error: "Please enter your full name." }, 400);
        if (email.length < 5 || email.length > 254 || !EMAIL_RE.test(email)) {
            return json({ success: false, error: "Please enter a valid email address." }, 400);
        }
        if (phone.length > 40) return json({ success: false, error: "That phone number is too long." }, 400);
        if (message.length < 2 || message.length > 10000) {
            return json({ success: false, error: "Please write a message (up to 10,000 characters)." }, 400);
        }

        // ── 1. Save to the admin inbox ──
        const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
        const { error: saveError } = await supabase.from("contact_messages").insert({
            name, email, phone: phone || null, topic: topic || null, message,
        });
        if (saveError) {
            console.error("[send-contact-email] could not save message:", saveError.message);
            return json({ success: false, error: "Your message could not be saved." }, 500);
        }

        // ── 2. Notify the Becof team (reply goes straight to the sender) ──
        const mailto = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent("Re: Your inquiry to Becof Organic Chemicals")}`;
        const teamOk = await sendEmail(
            TEAM_EMAIL,
            `New Contact Form Message${topic ? ` – ${topic}` : ""} from ${name.slice(0, 80)}`,
            `
      <div style="max-width:580px;margin:0 auto;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
        ${brandHeader}
        <div style="padding:32px;background:#fff;font-family:sans-serif;">
          <h2 style="color:#166534;margin:0 0 16px;font-size:18px;">New Website Inquiry</h2>

          <table style="width:100%;border-collapse:collapse;margin-bottom:20px;">
            <tr>
              <td style="padding:8px 0;border-bottom:1px solid #f1f5f9;color:#94a3b8;font-size:13px;width:120px;">Name</td>
              <td style="padding:8px 0;border-bottom:1px solid #f1f5f9;color:#1e293b;font-size:14px;font-weight:600;">${h(name)}</td>
            </tr>
            <tr>
              <td style="padding:8px 0;border-bottom:1px solid #f1f5f9;color:#94a3b8;font-size:13px;">Email</td>
              <td style="padding:8px 0;border-bottom:1px solid #f1f5f9;color:#1e293b;font-size:14px;">
                <a href="${h(mailto)}" style="color:#16a34a;">${h(email)}</a>
              </td>
            </tr>
            ${phone ? `
            <tr>
              <td style="padding:8px 0;border-bottom:1px solid #f1f5f9;color:#94a3b8;font-size:13px;">Phone</td>
              <td style="padding:8px 0;border-bottom:1px solid #f1f5f9;color:#1e293b;font-size:14px;">${h(phone)}</td>
            </tr>
            ` : ""}
            ${topic ? `
            <tr>
              <td style="padding:8px 0;border-bottom:1px solid #f1f5f9;color:#94a3b8;font-size:13px;">Topic</td>
              <td style="padding:8px 0;border-bottom:1px solid #f1f5f9;color:#1e293b;font-size:14px;">
                <span style="background:#f0fdf4;color:#166534;padding:2px 10px;border-radius:20px;font-size:13px;font-weight:600;">${h(topic)}</span>
              </td>
            </tr>
            ` : ""}
          </table>

          <div style="background:#f8fafc;border-left:4px solid #166534;border-radius:0 8px 8px 0;padding:16px;margin-bottom:24px;">
            <p style="margin:0 0 8px;color:#94a3b8;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">Message</p>
            <p style="margin:0;color:#334155;font-size:14px;line-height:1.7;white-space:pre-line;">${h(message)}</p>
          </div>

          <p style="margin:0 0 16px;color:#94a3b8;font-size:12px;">This message is also saved in the admin inbox. It was typed into the public website form: check links before opening them.</p>

          <a href="${h(mailto)}"
            style="display:inline-block;background:#166534;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;">
            Reply to ${h(name)} →
          </a>
        </div>
        ${brandFooter}
      </div>
      `,
            email,
        );

        // ── 3. Confirmation to the sender (no visitor-written text in it) ──
        await sendEmail(
            email,
            `We've received your message – Becof Organic Chemicals`,
            `
      <div style="max-width:560px;margin:0 auto;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
        ${brandHeader}
        <div style="padding:32px;background:#fff;font-family:sans-serif;">
          <h2 style="color:#166534;margin:0 0 8px;font-family:Georgia,serif;font-size:22px;">
            Thank you for contacting us 🌿
          </h2>
          <p style="color:#475569;margin:0 0 20px;font-size:15px;line-height:1.7;">
            We've received your message and a member of our team will get back to you
            at this email address within <strong>24 hours</strong>.
          </p>

          ${topic ? `
          <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:14px 16px;margin-bottom:20px;">
            <p style="margin:0;color:#166534;font-size:13px;">
              <strong>Your inquiry topic:</strong> ${h(topic)}
            </p>
          </div>
          ` : ""}

          <p style="color:#475569;font-size:14px;margin-bottom:6px;">In the meantime, you can:</p>
          <p style="color:#475569;font-size:14px;margin:0 0 4px;">
            📦 <a href="https://www.becoforganicchemicals.com/products" style="color:#16a34a;">Browse our products</a>
          </p>
          <p style="color:#475569;font-size:14px;margin:0 0 4px;">
            🌱 <a href="https://www.becoforganicchemicals.com/learn" style="color:#16a34a;">Read our learning resources</a>
          </p>
          <p style="color:#475569;font-size:14px;margin:0 0 20px;">
            🤝 <a href="https://www.becoforganicchemicals.com/partners" style="color:#16a34a;">Explore partnership opportunities</a>
          </p>

          <p style="color:#94a3b8;font-size:13px;margin:0;">
            For urgent matters, call us directly at <strong style="color:#475569;">+254 735 283 397</strong>.
            If you didn't contact Becof, you can ignore this email.
          </p>
        </div>
        ${brandFooter}
      </div>
      `
        );

        // saved: the message is in the admin inbox — that is what the visitor needs.
        return json({ success: true, saved: true, emailed: teamOk });

    } catch (err) {
        console.error("[send-contact-email]", err);
        return json({ success: false, error: "Your message could not be sent." }, 500);
    }
});
