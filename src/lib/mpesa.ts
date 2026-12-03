import { supabase } from "@/integrations/supabase/client";

// The same rule mpesa-stk-push applies: a Safaricom or Airtel mobile number,
// written 07…, 01…, +2547… or 2541….
export function normaliseMpesaPhone(raw: string): string {
  return raw.replace(/\s/g, "").replace(/^(\+?254|0)/, "254");
}
export function isValidMpesaPhone(raw: string): boolean {
  return /^254[17]\d{8}$/.test(normaliseMpesaPhone(raw));
}

// Payment pages poll the order every 3 s. Normally M-Pesa's callback marks it
// paid; the callback now double-checks each payment with Safaricom first, and
// sometimes it is late or never comes. From the 6th poll (about 18 s in), every
// 5th poll asks mpesa-stk-query to check with Safaricom directly, which marks
// the order paid or failed itself; the next poll then sees the result.
export const PAYMENT_POLL_MS = 3000;
export const PAYMENT_POLL_MAX_ATTEMPTS = 30; // about 90 s

export function shouldAskSafaricom(attempt: number): boolean {
  return attempt >= 6 && (attempt - 6) % 5 === 0;
}

export function askSafaricom(orderId: string, orderType: "standard" | "custom"): void {
  supabase.functions
    .invoke("mpesa-stk-query", { body: { order_id: orderId, order_type: orderType } })
    .catch(() => { /* the next poll or the callback will still settle it */ });
}
