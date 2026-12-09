// Product recommendations from what we know about a farmer: the crops on
// their profile and what they have bought or put in the cart. Built on the
// crop programmes (lib/cropProgrammes.ts), so every suggestion has a reason
// the farmer can check on the crop page.
import { CROP_PROGRAMMES, type CropProgramme } from "./cropProgrammes";

export type Recommendation = { slug: string; reason: string; cropSlug: string };

const norm = (s: string) => s.trim().toLowerCase().replace(/(es|s)$/, "");

/** Programmes matching free-text crops from a profile ("Maize, Tomatoes"). */
export const programmesForCrops = (crops: string[] | null | undefined): CropProgramme[] => {
  const wanted = (crops ?? []).map(norm).filter((c) => c.length >= 3);
  return CROP_PROGRAMMES.filter((p) =>
    wanted.some((c) =>
      norm(p.slug) === c || norm(p.name) === c ||
      (p.crops ?? "").toLowerCase().split(/[^a-z]+/).map(norm).includes(c)
    )
  );
};

export const recommendProducts = (opts: {
  crops?: string[] | null;
  boughtSlugs?: string[]; // products already bought (paid orders)
  cartSlugs?: string[]; // products in the cart right now
  availableSlugs: string[]; // published products that can be shown
  limit?: number;
}): Recommendation[] => {
  const exclude = new Set(opts.cartSlugs ?? []);
  const available = new Set(opts.availableSlugs);
  const out = new Map<string, Recommendation>();
  const add = (slug: string, reason: string, cropSlug: string) => {
    if (!available.has(slug) || exclude.has(slug) || out.has(slug)) return;
    out.set(slug, { slug, reason, cropSlug });
  };

  // 1. Products in the programmes of the crops they grow, not bought yet.
  const bought = new Set(opts.boughtSlugs ?? []);
  for (const p of programmesForCrops(opts.crops)) {
    for (const step of p.steps) if (!bought.has(step.productSlug)) add(step.productSlug, `Part of the ${p.name.toLowerCase()} programme`, p.slug);
  }

  // 2. Products used alongside what is in the cart or was bought before.
  const owned = [...(opts.cartSlugs ?? []), ...(opts.boughtSlugs ?? [])];
  for (const p of CROP_PROGRAMMES) {
    const anchor = p.steps.find((s) => owned.includes(s.productSlug));
    if (!anchor) continue;
    for (const step of p.steps) {
      if (step.productSlug !== anchor.productSlug && !bought.has(step.productSlug)) {
        add(step.productSlug, `Used with your other Becof products in the ${p.name.toLowerCase()} programme`, p.slug);
      }
    }
  }

  return [...out.values()].slice(0, opts.limit ?? 4);
};
