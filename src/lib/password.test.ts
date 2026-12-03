import { describe, expect, it } from "vitest";
import { generateTempPassword } from "./password";

describe("generateTempPassword", () => {
  it("has the Becof prefix, 10 random characters and no look-alikes", () => {
    const p = generateTempPassword();
    expect(p).toMatch(/^Becof@[A-HJ-NP-Z2-9]{10}$/);
  });
  it("does not repeat", () => {
    const seen = new Set(Array.from({ length: 500 }, () => generateTempPassword()));
    expect(seen.size).toBe(500);
  });
});
