import { supabase } from "@/integrations/supabase/client";

// The distributor marketing kit (migration 0010): files live in the private
// "marketing-assets" bucket and are downloaded through short-lived links.
export const MARKETING_BUCKET = "marketing-assets";

export const MARKETING_CATEGORIES = [
  { value: "logo", label: "Logos" },
  { value: "poster", label: "Posters and flyers" },
  { value: "social", label: "Social media posts" },
  { value: "product_photo", label: "Product photos" },
  { value: "brochure", label: "Brochures and price lists" },
  { value: "other", label: "Other" },
] as const;

export const categoryLabel = (value: string) =>
  MARKETING_CATEGORIES.find((c) => c.value === value)?.label ?? "Other";

export const MAX_ASSET_BYTES = 50 * 1024 * 1024; // 50 MB

export const formatBytes = (n: number | null | undefined) => {
  if (!n) return "";
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
};

export type MarketingAsset = {
  id: string; title: string; description: string | null; category: string;
  file_path: string; file_name: string; mime_type: string | null; size_bytes: number | null;
  published: boolean; created_at: string;
};

/** Opens a 10-minute download link for a kit file. */
export const downloadAsset = async (asset: Pick<MarketingAsset, "file_path" | "file_name">) => {
  const { data, error } = await supabase.storage
    .from(MARKETING_BUCKET)
    .createSignedUrl(asset.file_path, 600, { download: asset.file_name });
  if (error || !data?.signedUrl) throw error || new Error("No download link");
  window.open(data.signedUrl, "_blank", "noopener");
};
