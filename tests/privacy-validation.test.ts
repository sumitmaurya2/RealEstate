import { describe, expect, it } from "vitest";
import { privacyRequestSchema } from "@/lib/validation/privacy";

describe("privacy request validation", () => {
  const valid = {
    name: "Asha Sharma",
    email: "asha@example.com",
    request_type: "access",
    details: "Please share the information connected to my enquiry.",
    consent: "true",
  };

  it("accepts a consented privacy request", () => {
    expect(privacyRequestSchema.safeParse(valid).success).toBe(true);
  });

  it("requires affirmative consent", () => {
    expect(privacyRequestSchema.safeParse({ ...valid, consent: "false" }).success).toBe(false);
  });

  it("rejects unsupported request types and oversized details", () => {
    expect(privacyRequestSchema.safeParse({ ...valid, request_type: "erase_everything" }).success).toBe(false);
    expect(privacyRequestSchema.safeParse({ ...valid, details: "x".repeat(3001) }).success).toBe(false);
  });
});
