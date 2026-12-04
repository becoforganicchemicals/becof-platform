// Who is calling this edge function?
//
// Every function here is reachable by anyone who has the public anon key
// (it ships in the website), so each function must decide for itself what a
// caller may do. This resolves the caller once:
//   - isService: another of our edge functions, calling with the service-role key
//   - isAdmin:   a signed-in admin or super admin (or isService)
//   - userId:    the signed-in user, or null for a visitor
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

export type Caller = { userId: string | null; isAdmin: boolean; isService: boolean };

const ANONYMOUS: Caller = { userId: null, isAdmin: false, isService: false };

export const getCaller = async (req: Request): Promise<Caller> => {
  const header = req.headers.get("Authorization") ?? "";
  const token = header.replace(/^Bearer\s+/i, "").trim();
  if (!token) return ANONYMOUS;

  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (serviceKey && token === serviceKey) return { userId: null, isAdmin: true, isService: true };

  // Another of our functions may reach us with a service-role token that is
  // not the exact key string (the platform can pass it on in another form).
  // The role claim alone proves nothing, so confirm it with the Auth admin
  // API, which accepts only a genuine, correctly signed service-role token.
  if (jwtRole(token) === "service_role" && await isGenuineServiceToken(token)) {
    return { userId: null, isAdmin: true, isService: true };
  }

  const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data?.user) return ANONYMOUS; // the public anon key, or an expired session

  const { data: isAdmin } = await client.rpc("is_admin_or_super");
  return { userId: data.user.id, isAdmin: isAdmin === true, isService: false };
};

/** The role claim of a JWT, read without checking its signature (callers must verify). */
export const jwtRole = (token: string): string | null => {
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=");
    const role = JSON.parse(atob(b64))?.role;
    return typeof role === "string" ? role : null;
  } catch {
    return null;
  }
};

const isGenuineServiceToken = async (token: string): Promise<boolean> => {
  try {
    const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/admin/users?page=1&per_page=1`, {
      headers: { Authorization: `Bearer ${token}`, apikey: Deno.env.get("SUPABASE_ANON_KEY") ?? "" },
    });
    await res.body?.cancel();
    return res.ok;
  } catch {
    return false;
  }
};

/** True when the row was created within the last `minutes` minutes. */
export const isRecent = (createdAt: string | null | undefined, minutes: number): boolean => {
  if (!createdAt) return false;
  const age = Date.now() - new Date(createdAt).getTime();
  return age >= -60_000 && age <= minutes * 60_000;
};
