import { describe, expect, it } from "vitest";
import { certificatePath, isLegacyCertificate } from "./partnerDocuments";

// Must match the storage rule in migration 0014.
const ALLOWED = /^certs\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|jpg|png)$/;

describe("certificatePath", () => {
  it("makes random names the storage rule accepts", () => {
    for (const name of ["Benjamin Baya.pdf", "IMG-20240610-WA0017.JPG", "scan.jpeg", "cert.png", "inbound123.pdf"]) {
      expect(certificatePath(name)).toMatch(ALLOWED);
    }
  });
  it("falls back to pdf for other extensions and never reuses a name", () => {
    expect(certificatePath("weird.tiff")).toMatch(/\.pdf$/);
    expect(certificatePath("a.pdf")).not.toBe(certificatePath("a.pdf"));
  });
});

describe("isLegacyCertificate", () => {
  it("tells old public links from private paths", () => {
    expect(isLegacyCertificate("https://x.supabase.co/storage/v1/object/public/partner-assets/certs/1-a.pdf")).toBe(true);
    expect(isLegacyCertificate("certs/abcdef01-2345-6789-abcd-ef0123456789.pdf")).toBe(false);
  });
});
