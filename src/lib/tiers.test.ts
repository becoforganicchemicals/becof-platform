import { describe, expect, it } from "vitest";
import { nextTier, tierUnitPrice, usefulTiers, type PriceTier } from "./tiers";
import { tierUnitPrice as serverTierUnitPrice } from "../../supabase/functions/_shared/tiers";

const tiers: PriceTier[] = [
  { min_quantity: 50, unit_price: 1800 },
  { min_quantity: 10, unit_price: 1950 },
  { min_quantity: 100, unit_price: 2500 }, // dearer than normal: never applies
];

describe("bulk price tiers", () => {
  it("uses the highest tier reached", () => {
    expect(tierUnitPrice(2100, tiers, 1)).toBe(2100);
    expect(tierUnitPrice(2100, tiers, 9)).toBe(2100);
    expect(tierUnitPrice(2100, tiers, 10)).toBe(1950);
    expect(tierUnitPrice(2100, tiers, 49)).toBe(1950);
    expect(tierUnitPrice(2100, tiers, 50)).toBe(1800);
  });

  it("never charges more than the normal price", () => {
    expect(tierUnitPrice(2100, tiers, 120)).toBe(2100);
    expect(tierUnitPrice(2100, [], 500)).toBe(2100);
    expect(tierUnitPrice(2100, null, 500)).toBe(2100);
  });

  it("gives the same price as the server for every quantity", () => {
    for (let q = 1; q <= 150; q++) {
      expect(tierUnitPrice(2100, tiers, q)).toBe(serverTierUnitPrice(2100, tiers, q));
    }
  });

  it("lists the tiers worth showing and the next one to reach", () => {
    expect(usefulTiers(2100, tiers).map((t) => t.min_quantity)).toEqual([10, 50]);
    expect(nextTier(2100, tiers, 4)?.min_quantity).toBe(10);
    expect(nextTier(2100, tiers, 10)?.min_quantity).toBe(50);
    expect(nextTier(2100, tiers, 60)).toBeNull();
  });
});
