import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { isValidMpesaPhone, normaliseMpesaPhone, shouldAskSafaricom } from "./mpesa";

describe("M-Pesa phone numbers", () => {
  it("accepts the usual ways of writing a Kenyan mobile number", () => {
    for (const p of ["0712345678", "0112345678", "+254712345678", "254712345678", "0712 345 678"]) {
      expect(isValidMpesaPhone(p)).toBe(true);
    }
    expect(normaliseMpesaPhone("0712 345 678")).toBe("254712345678");
  });
  it("rejects numbers the payment function would refuse", () => {
    for (const p of ["0212345678", "071234567", "07123456789", "", "abc"]) {
      expect(isValidMpesaPhone(p)).toBe(false);
    }
  });
});

describe("polling fallback", () => {
  it("asks Safaricom from the 6th poll, then every 5th", () => {
    const asked = Array.from({ length: 30 }, (_, i) => i + 1).filter(shouldAskSafaricom);
    expect(asked).toEqual([6, 11, 16, 21, 26]);
  });
});
