import { describe, expect, it } from "vitest";
import { isValidEmail, trimmedLength } from "./validation";

describe("isValidEmail", () => {
  it("accepts ordinary addresses, ignoring surrounding spaces and case", () => {
    expect(isValidEmail("jane@example.com")).toBe(true);
    expect(isValidEmail("  John.Kamau+farm@Agro-Vet.co.ke ")).toBe(true);
  });

  it("rejects addresses the database policy would reject", () => {
    expect(isValidEmail("")).toBe(false);
    expect(isValidEmail("jane")).toBe(false);
    expect(isValidEmail("jane@example")).toBe(false);
    expect(isValidEmail("jane@example.c")).toBe(false);
    expect(isValidEmail("jane doe@example.com")).toBe(false);
  });
});

describe("trimmedLength", () => {
  it("counts characters without surrounding whitespace", () => {
    expect(trimmedLength("  ab  ")).toBe(2);
    expect(trimmedLength(null)).toBe(0);
  });
});
