import { describe, expect, it } from "vitest";
import { inquirySchema } from "@/lib/validation/inquiry";

describe("inquirySchema", () => {
  it("requires customer consent and valid contact information", () => {
    expect(inquirySchema.safeParse({ name: "Asha Rao", phone: "+919876543210", email: "asha@example.com", consent: "on", website: "" }).success).toBe(true);
    expect(inquirySchema.safeParse({ name: "Asha Rao", phone: "+919876543210", consent: "" }).success).toBe(false);
  });

  it("rejects overlong messages", () => {
    expect(inquirySchema.safeParse({ name: "Asha Rao", phone: "+919876543210", consent: "on", message: "x".repeat(2001) }).success).toBe(false);
  });
});
