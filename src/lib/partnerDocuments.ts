import { supabase } from "@/integrations/supabase/client";

// Distributor applicants' business registration certificates live in the
// private "partner-documents" bucket (migration 0014). Applicants can upload
// but never read; admins open a file through a link that works for a few
// minutes, made fresh on every click.
export const PARTNER_DOCS_BUCKET = "partner-documents";
const LEGACY_BUCKET = "partner-assets"; // public: logos only from now on
const LINK_SECONDS = 5 * 60;

const EXTENSIONS: Record<string, string> = { pdf: "pdf", jpg: "jpg", jpeg: "jpg", png: "png" };

/** A random file name, so the path reveals nothing about the applicant. */
export const certificatePath = (fileName: string) => {
  const ext = EXTENSIONS[fileName.split(".").pop()?.toLowerCase() ?? ""] ?? "pdf";
  return `certs/${crypto.randomUUID()}.${ext}`;
};

/** Uploads an applicant's certificate. Returns its storage path, or null. */
export const uploadCertificate = async (file: File) => {
  const path = certificatePath(file.name);
  const { error } = await supabase.storage.from(PARTNER_DOCS_BUCKET).upload(path, file, { contentType: file.type || undefined });
  return error ? null : path;
};

/** Applications from before the move stored a full public web address. */
export const isLegacyCertificate = (value: string) => /^https?:\/\//i.test(value);

const legacyPath = (url: string) => {
  const marker = `/object/public/${LEGACY_BUCKET}/`;
  const at = url.indexOf(marker);
  return at === -1 ? null : decodeURIComponent(url.slice(at + marker.length).split("?")[0]);
};

/**
 * Opens a certificate in a new tab. The tab is opened straight away (browsers
 * block tabs opened after a wait) and pointed at the file once the link is ready.
 */
export const openCertificate = async (value: string) => {
  if (isLegacyCertificate(value)) {
    window.open(value, "_blank", "noopener,noreferrer");
    return;
  }
  const tab = window.open("", "_blank");
  if (tab) { tab.opener = null; tab.document.title = "Opening certificate…"; }
  const { data, error } = await supabase.storage.from(PARTNER_DOCS_BUCKET).createSignedUrl(value, LINK_SECONDS);
  if (error || !data?.signedUrl) {
    tab?.close();
    throw error || new Error("No link");
  }
  if (tab) tab.location.replace(data.signedUrl);
  else window.open(data.signedUrl, "_blank", "noopener,noreferrer");
};

type LegacyApplication = { id: string; business_reg_cert_url?: string | null };

/**
 * One-off move of certificates uploaded before migration 0014: copies each one
 * into the private bucket, points the application at the copy, deletes the
 * public original, then deletes any leftover files in the old public folder
 * (test uploads that no application uses).
 */
export const moveLegacyCertificates = async (applications: LegacyApplication[]) => {
  let moved = 0, failed = 0, removed = 0;
  for (const app of applications) {
    const url = app.business_reg_cert_url;
    const from = url && isLegacyCertificate(url) ? legacyPath(url) : null;
    if (!from) continue;
    const to = certificatePath(from);
    const copied = await supabase.storage.from(LEGACY_BUCKET).copy(from, to, { destinationBucket: PARTNER_DOCS_BUCKET });
    if (copied.error) { failed++; continue; }
    const saved = await supabase.from("distributor_applications").update({ business_reg_cert_url: to }).eq("id", app.id);
    if (saved.error) { failed++; continue; }
    moved++;
  }
  // Everything left in the old public folder is now unused (or just copied).
  const { data: leftovers } = await supabase.storage.from(LEGACY_BUCKET).list("certs", { limit: 1000 });
  const paths = (leftovers || []).filter((f) => f.id).map((f) => `certs/${f.name}`);
  if (paths.length && failed === 0) {
    const { data: gone } = await supabase.storage.from(LEGACY_BUCKET).remove(paths);
    removed = gone?.length ?? 0;
  }
  return { moved, failed, removed, left: failed === 0 ? paths.length - removed : paths.length };
};
