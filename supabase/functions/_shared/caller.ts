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

  const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data?.user) return ANONYMOUS; // the public anon key, or an expired session

  const { data: isAdmin } = await client.rpc("is_admin_or_super");
  return { userId: data.user.id, isAdmin: isAdmin === true, isService: false };
};

/** True when the row was created within the last `minutes` minutes. */
export const isRecent = (createdAt: string | null | undefined, minutes: number): boolean => {
  if (!createdAt) return false;
  const age = Date.now() - new Date(createdAt).getTime();
  return age >= -60_000 && age <= minutes * 60_000;
};
