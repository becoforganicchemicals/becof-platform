// Bulk price tiers on the website. Same rule as the server
// (supabase/functions/_shared/tiers.ts) and the database
// (public.tier_unit_price, migration 0010); tiers.test.ts checks they agree.
//
// From min_quantity packs on one order line, each pack costs unit_price. The
// tier with the highest min_quantity reached applies, and a tier can never
// make a pack dearer than its normal price.

export type PriceTier = { min_quantity: number; unit_price: number };

export const tierUnitPrice = (basePrice: number, tiers: PriceTier[] | null | undefined, quantity: number): number => {
  let best: PriceTier | null = null;
  for (const t of tiers ?? []) {
    if (Number(t.min_quantity) <= quantity && (!best || Number(t.min_quantity) > Number(best.min_quantity))) best = t;
  }
  return best ? Math.min(Number(basePrice), Number(best.unit_price)) : Number(basePrice);
};

/** Tiers worth showing to a buyer: cheaper than the normal price, smallest quantity first. */
export const usefulTiers = (basePrice: number, tiers: PriceTier[] | null | undefined): PriceTier[] =>
  [...(tiers ?? [])]
    .filter((t) => Number(t.unit_price) < Number(basePrice))
    .sort((a, b) => a.min_quantity - b.min_quantity);

/** The next tier a line could reach, to nudge "buy 3 more to pay KES x each". */
export const nextTier = (basePrice: number, tiers: PriceTier[] | null | undefined, quantity: number): PriceTier | null => {
  const current = tierUnitPrice(basePrice, tiers, quantity);
  return usefulTiers(basePrice, tiers).find((t) => t.min_quantity > quantity && Number(t.unit_price) < current) ?? null;
};
