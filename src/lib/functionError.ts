// supabase.functions.invoke() turns any non-2xx answer into a generic
// "Edge Function returned a non-2xx status code" error. Our functions put a
// readable message in the JSON body ({ error: "..." }); this pulls it out so
// the person sees "Prices have changed…" instead of a status code.

type MaybeHttpError = { message?: string; context?: { json?: () => Promise<unknown> } } | null | undefined;

export async function functionErrorMessage(error: unknown, fallback: string): Promise<string> {
  const err = error as MaybeHttpError;
  try {
    const body = await err?.context?.json?.();
    const message = (body as { error?: unknown } | undefined)?.error;
    if (typeof message === "string" && message.trim()) return message;
  } catch {
    // Body was not JSON or was already read: use the fallback.
  }
  return fallback;
}
