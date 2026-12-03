// Server-side copy of the checkout pricing rules, so the amount charged
// over M-Pesa is worked out from database prices — never from numbers the
// browser sent. Must match the website:
//   - delivery:  src/lib/delivery.ts            (DELIVERY_FEE, FREE_DELIVERY_THRESHOLD)
//   - points:    src/hooks/useLoyaltyPoints.ts  (KES_PER_POINT_REDEEMED, MAX_REDEMPTION_FRACTION)
//   - coupons:   src/pages/Checkout.tsx         (applyCoupon)
// If you change any of those, change this file too (pricing.test.ts checks the rules).

export const DELIVERY_FEE = 300;
export const FREE_DELIVERY_THRESHOLD = 10000;
export const KES_PER_POINT_REDEEMED = 2;
export const MAX_REDEMPTION_FRACTION = 0.1;

/** Allowed rounding gap, in KES, between the order total and the recomputed total. */
export const TOTAL_TOLERANCE_KES = 1;

export type PricedLine = { unitPrice: number; quantity: number };

export type CouponRow = {
  is_active: boolean;
  expires_at: string | null;
  max_uses: number | null;
  current_uses: number;
  min_order_amount: number | null;
  discount_type: string;
  discount_value: number;
};

export const deliveryFeeFor = (subtotal: number) =>
  subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE;

/** Discount a coupon gives on this subtotal right now, or 0 if it no longer applies. */
export const couponDiscount = (coupon: CouponRow | null, subtotal: number, now = new Date()): number => {
  if (!coupon || !coupon.is_active) return 0;
  if (coupon.expires_at && new Date(coupon.expires_at) < now) return 0;
  if (coupon.max_uses && coupon.current_uses >= coupon.max_uses) return 0;
  if (coupon.min_order_amount && subtotal < Number(coupon.min_order_amount)) return 0;
  const raw = coupon.discount_type === "percentage"
    ? subtotal * Number(coupon.discount_value) / 100
    : Number(coupon.discount_value);
  return Math.max(0, Math.min(raw, subtotal));
};

export type ExpectedTotal = {
  subtotal: number;
  discount: number;
  pointsAllowed: number;
  pointsDiscount: number;
  deliveryFee: number;
  total: number;
};

export const expectedOrderTotal = (opts: {
  lines: PricedLine[];
  coupon: CouponRow | null;
  pointsRequested: number;
  pointsBalance: number;
  now?: Date;
}): ExpectedTotal => {
  const subtotal = opts.lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
  const discount = couponDiscount(opts.coupon, subtotal, opts.now);
  const cap = Math.max(0, Math.floor(((subtotal - discount) * MAX_REDEMPTION_FRACTION) / KES_PER_POINT_REDEEMED));
  const pointsAllowed = Math.max(0, Math.min(Math.floor(opts.pointsRequested || 0), Math.floor(opts.pointsBalance || 0), cap));
  const pointsDiscount = pointsAllowed * KES_PER_POINT_REDEEMED;
  const deliveryFee = deliveryFeeFor(subtotal);
  return { subtotal, discount, pointsAllowed, pointsDiscount, deliveryFee, total: subtotal - discount - pointsDiscount + deliveryFee };
};

/** Points a customer can spend: earned points not yet expired, minus redemptions. */
export const pointsBalanceOf = (ledger: { points: number; expires_at: string | null }[], now = new Date()) =>
  ledger.reduce((sum, row) => (!row.expires_at || new Date(row.expires_at) > now ? sum + row.points : sum), 0);
