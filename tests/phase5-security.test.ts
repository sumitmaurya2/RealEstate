import { describe, expect, it } from "vitest";
import { csvCell } from "@/lib/security/csv";
import { hasValidImageSignature, safeImageFileName } from "@/lib/security/file-validation";
import { safeInternalPath } from "@/lib/security/redirect";
import { readBodyLimited, readTextBodyLimited, RequestBodyTooLargeError } from "@/lib/security/request-body";

describe("Phase 5 security utilities", () => {
  it("neutralizes spreadsheet formulas and correctly quotes CSV values", () => {
    expect(csvCell("=HYPERLINK(\"https://bad.example\")")).toBe("\"'=HYPERLINK(\"\"https://bad.example\"\")\"");
    expect(csvCell("  +SUM(A1:A3)")).toBe("\"'  +SUM(A1:A3)\"");
    expect(csvCell("A \"quoted\" value")).toBe("\"A \"\"quoted\"\" value\"");
    expect(csvCell(null)).toBe("\"\"");
  });

  it("accepts supported image signatures and rejects MIME spoofing", () => {
    expect(hasValidImageSignature("image/jpeg", new Uint8Array([0xff, 0xd8, 0xff, 0x00]))).toBe(true);
    expect(hasValidImageSignature("image/png", new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true);
    expect(hasValidImageSignature("image/webp", new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]))).toBe(true);
    expect(hasValidImageSignature("image/png", new Uint8Array([0xff, 0xd8, 0xff, 0x00]))).toBe(false);
    expect(hasValidImageSignature("image/svg+xml", new Uint8Array([0x3c, 0x73, 0x76, 0x67]))).toBe(false);
    expect(safeImageFileName("../../My photo<script>.jpg", "image/jpeg")).toMatch(/^My-photo-script\.jpg$/);
  });

  it("allows only same-origin internal callback paths", () => {
    expect(safeInternalPath("/admin?tab=leads#today")).toBe("/admin?tab=leads#today");
    expect(safeInternalPath("//evil.example/path")).toBe("/admin");
    expect(safeInternalPath("https://evil.example/path")).toBe("/admin");
    expect(safeInternalPath("/\\\\evil.example/path")).toBe("/admin");
    expect(safeInternalPath(null, "/auth/login")).toBe("/auth/login");
  });

  it("enforces request byte limits even when Content-Length is absent", async () => {
    const request = new Request("https://example.test/api", { method: "POST", body: "hello" });
    await expect(readTextBodyLimited(request, 5)).resolves.toBe("hello");

    const binary = new Request("https://example.test/api", { method: "POST", body: new Uint8Array([1, 2, 3]) });
    expect([...await readBodyLimited(binary, 3)]).toEqual([1, 2, 3]);
    const tooLarge = new Request("https://example.test/api", { method: "POST", body: "this is too long" });
    await expect(readTextBodyLimited(tooLarge, 5)).rejects.toBeInstanceOf(RequestBodyTooLargeError);
  });
});
