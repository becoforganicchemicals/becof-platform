import { describe, expect, it } from "vitest";
import { CROP_PROGRAMMES } from "./cropProgrammes";
import { programmesForCrops, recommendProducts } from "./recommendations";

const all = [...new Set(CROP_PROGRAMMES.flatMap((p) => p.steps.map((s) => s.productSlug)))];
const maize = CROP_PROGRAMMES.find((p) => p.slug === "maize")!;

describe("recommendations", () => {
  it("matches crops typed in a profile to programmes", () => {
    expect(programmesForCrops(["Maize"]).map((p) => p.slug)).toEqual(["maize"]);
    expect(programmesForCrops(["  potatoes "]).map((p) => p.slug)).toEqual(["potatoes"]);
    expect(programmesForCrops(["Tomatoes"]).map((p) => p.slug)).toEqual(["vegetables"]);
    expect(programmesForCrops(["xx", ""])).toEqual([]);
    expect(programmesForCrops(null)).toEqual([]);
  });

  it("suggests the programme products for their crops, with a reason", () => {
    const recs = recommendProducts({ crops: ["Maize"], availableSlugs: all, limit: 10 });
    expect(recs.map((r) => r.slug)).toEqual([...new Set(maize.steps.map((s) => s.productSlug))]);
    expect(recs[0].reason).toBe("Part of the maize programme");
  });

  it("never suggests what is already in the cart or unavailable", () => {
    const first = maize.steps[0].productSlug;
    const recs = recommendProducts({ crops: ["Maize"], cartSlugs: [first], availableSlugs: all.filter((s) => s !== maize.steps[1]?.productSlug), limit: 10 });
    expect(recs.some((r) => r.slug === first)).toBe(false);
    expect(recs.some((r) => r.slug === maize.steps[1]?.productSlug)).toBe(false);
  });

  it("suggests companions of cart items for people with no crops on file", () => {
    const recs = recommendProducts({ cartSlugs: [maize.steps[0].productSlug], availableSlugs: all });
    expect(recs.length).toBeGreaterThan(0);
    expect(recs.every((r) => r.slug !== maize.steps[0].productSlug)).toBe(true);
  });
});
