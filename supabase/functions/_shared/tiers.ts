// Bulk price tiers. Must give the same price as public.tier_unit_price()
// (migration 0010) and src/lib/tiers.ts (src/lib/tiers.test.ts checks).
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
