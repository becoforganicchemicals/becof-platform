// Run with: npx deno test supabase/functions/_shared/pricing.test.ts
import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { couponDiscount, expectedOrderTotal, pointsBalanceOf, type CouponRow } from "./pricing.ts";

const coupon = (over: Partial<CouponRow> = {}): CouponRow => ({
  is_active: true, expires_at: null, max_uses: null, current_uses: 0,
  min_order_amount: null, discount_type: "percentage", discount_value: 10, ...over,
});
const now = new Date("2026-12-01T12:00:00Z");

Deno.test("small order pays delivery", () => {
  const t = expectedOrderTotal({ lines: [{ unitPrice: 2100, quantity: 2 }], coupon: null, pointsRequested: 0, pointsBalance: 0, now });
  assertEquals(t, { subtotal: 4200, discount: 0, pointsAllowed: 0, pointsDiscount: 0, deliveryFee: 300, total: 4500 });
});

Deno.test("free delivery from KES 10,000, judged before discounts", () => {
  const t = expectedOrderTotal({ lines: [{ unitPrice: 5000, quantity: 2 }], coupon: coupon(), pointsRequested: 0, pointsBalance: 0, now });
  assertEquals(t.deliveryFee, 0);
  assertEquals(t.total, 9000);
});

Deno.test("coupon rules match checkout", () => {
  assertEquals(couponDiscount(coupon({ discount_type: "fixed", discount_value: 500 }), 4000, now), 500);
  assertEquals(couponDiscount(coupon({ discount_type: "fixed", discount_value: 5000 }), 4000, now), 4000);
  assertEquals(couponDiscount(coupon({ is_active: false }), 4000, now), 0);
  assertEquals(couponDiscount(coupon({ expires_at: "2026-11-30T00:00:00Z" }), 4000, now), 0);
  assertEquals(couponDiscount(coupon({ max_uses: 5, current_uses: 5 }), 4000, now), 0);
  assertEquals(couponDiscount(coupon({ min_order_amount: 5000 }), 4000, now), 0);
});

Deno.test("points capped by balance and by 10% of the discounted subtotal", () => {
  // subtotal 4000, 10% coupon -> 3600; cap = floor(360 / 2) = 180 points
  const capped = expectedOrderTotal({ lines: [{ unitPrice: 4000, quantity: 1 }], coupon: coupon(), pointsRequested: 500, pointsBalance: 1000, now });
  assertEquals(capped.pointsAllowed, 180);
  assertEquals(capped.total, 4000 - 400 - 360 + 300);
  const byBalance = expectedOrderTotal({ lines: [{ unitPrice: 4000, quantity: 1 }], coupon: null, pointsRequested: 150, pointsBalance: 40, now });
  assertEquals(byBalance.pointsAllowed, 40);
});

Deno.test("expired points do not count", () => {
  assertEquals(pointsBalanceOf([
    { points: 100, expires_at: null },
    { points: 50, expires_at: "2026-11-01T00:00:00Z" },
    { points: -30, expires_at: null },
  ], now), 70);
});
