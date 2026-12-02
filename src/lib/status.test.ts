import { describe, it, expect } from "vitest";
import { statusLabel, statusTone } from "./status";

describe("statusTone", () => {
  it("gives each order stage its tone", () => {
    expect(statusTone("pending")).toBe("warning");
    expect(statusTone("received")).toBe("info");
    expect(statusTone("confirmed")).toBe("primary");
    expect(statusTone("out_for_delivery")).toBe("earth");
    expect(statusTone("delivered")).toBe("success");
    expect(statusTone("cancelled")).toBe("destructive");
    expect(statusTone("refunded")).toBe("neutral");
  });

  it("ignores case and falls back to neutral", () => {
    expect(statusTone("Approved")).toBe("success");
    expect(statusTone("something_new")).toBe("neutral");
    expect(statusTone(null)).toBe("neutral");
  });
});

describe("statusLabel", () => {
  it("turns a status value into readable text", () => {
    expect(statusLabel("out_for_delivery")).toBe("Out for delivery");
    expect(statusLabel("paid")).toBe("Paid");
    expect(statusLabel("")).toBe("Unknown");
  });
});
