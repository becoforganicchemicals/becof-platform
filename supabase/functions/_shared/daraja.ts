// Talking to Safaricom Daraja (production).
// Credentials come from the edge function secrets:
//   DARAJA_CONSUMER_KEY, DARAJA_CONSUMER_SECRET, DARAJA_SHORTCODE, DARAJA_PASSKEY

const DARAJA_BASE = "https://api.safaricom.co.ke";

export const darajaTimestamp = () => new Date().toISOString().replace(/[-:T.Z]/g, "").slice(0, 14);

export const darajaPassword = (timestamp: string) =>
  btoa(`${Deno.env.get("DARAJA_SHORTCODE")!}${Deno.env.get("DARAJA_PASSKEY")!}${timestamp}`);

export const getDarajaToken = async (): Promise<string | null> => {
  const key = Deno.env.get("DARAJA_CONSUMER_KEY");
  const secret = Deno.env.get("DARAJA_CONSUMER_SECRET");
  if (!key || !secret) return null;
  const res = await fetch(`${DARAJA_BASE}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${btoa(`${key}:${secret}`)}` },
  });
  const body = await res.json().catch(() => ({}));
  return body?.access_token ?? null;
};

export type StkStatus =
  | { resolved: false; description: string }
  | { resolved: true; resultCode: string; description: string };

/**
 * Ask Safaricom directly how an STK push ended. This is the source of truth:
 * the callback URL is public, so a callback body alone proves nothing.
 */
export const queryStkStatus = async (checkoutRequestId: string): Promise<StkStatus> => {
  const token = await getDarajaToken();
  if (!token) return { resolved: false, description: "Could not authenticate with Daraja" };
  const timestamp = darajaTimestamp();
  const res = await fetch(`${DARAJA_BASE}/mpesa/stkpushquery/v1/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      BusinessShortCode: Deno.env.get("DARAJA_SHORTCODE"),
      Password: darajaPassword(timestamp),
      Timestamp: timestamp,
      CheckoutRequestID: checkoutRequestId,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (data?.ResultCode === undefined || data?.ResultCode === null) {
    return { resolved: false, description: data?.errorMessage || data?.ResponseDescription || "Still being processed by Safaricom" };
  }
  return { resolved: true, resultCode: String(data.ResultCode), description: data.ResultDesc ?? "" };
};
