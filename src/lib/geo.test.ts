import { describe, expect, it } from "vitest";
import { formatLocation, parseLocation } from "./geo";

describe("parseLocation", () => {
  it("reads plain coordinates", () => {
    expect(parseLocation("-1.2921, 36.8219")).toEqual({ latitude: -1.2921, longitude: 36.8219 });
    expect(parseLocation("  -0.3031 36.0800 ")).toEqual({ latitude: -0.3031, longitude: 36.08 });
  });
  it("reads Google Maps links", () => {
    expect(parseLocation("https://www.google.com/maps/@-1.2921,36.8219,15z")).toEqual({ latitude: -1.2921, longitude: 36.8219 });
    expect(parseLocation("https://maps.google.com/?q=-3.63,39.85")).toEqual({ latitude: -3.63, longitude: 39.85 });
    expect(parseLocation("https://www.google.com/maps/place/X/data=!3d-1.28!4d36.81")).toEqual({ latitude: -1.28, longitude: 36.81 });
  });
  it("rejects anything else", () => {
    expect(parseLocation("")).toBeNull();
    expect(parseLocation("Nairobi")).toBeNull();
    expect(parseLocation("120, 36")).toBeNull();
    expect(parseLocation("https://maps.app.goo.gl/abc123")).toBeNull();
  });
  it("formats stored coordinates for editing", () => {
    expect(formatLocation(-1.29, 36.82)).toBe("-1.29, 36.82");
    expect(formatLocation(null, 36.82)).toBe("");
  });
});
