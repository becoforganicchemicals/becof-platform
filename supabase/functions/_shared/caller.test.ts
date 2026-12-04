import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { jwtRole } from "./caller.ts";

const fakeJwt = (payload: unknown) =>
  `eyJhbGciOiJIUzI1NiJ9.${btoa(JSON.stringify(payload)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_")}.sig`;

Deno.test("jwtRole reads the role claim", () => {
  assertEquals(jwtRole(fakeJwt({ role: "service_role" })), "service_role");
  assertEquals(jwtRole(fakeJwt({ role: "anon", sub: "x" })), "anon");
});

Deno.test("jwtRole returns null for anything that is not a JWT", () => {
  assertEquals(jwtRole("sb_secret_abc"), null);
  assertEquals(jwtRole("a.%%%.c"), null);
  assertEquals(jwtRole(fakeJwt({ sub: "x" })), null);
});
