import { describe, expect, it } from "vitest";
import { captureLeadSchema, chatRequestSchema, handoverSchema, propertySearchSchema, requestSiteVisitSchema } from "@/lib/ai/schemas";

describe("AI assistant input validation", () => {
  it("requires a bounded chat message and UUID idempotency key", () => {
    expect(chatRequestSchema.safeParse({ message: "Find 2-bedroom flats", clientMessageId: crypto.randomUUID() }).success).toBe(true);
    expect(chatRequestSchema.safeParse({ message: " ", clientMessageId: "not-a-uuid" }).success).toBe(false);
  });

  it("rejects inverted property budget ranges and unknown search fields", () => {
    expect(propertySearchSchema.safeParse({ min_price: 9000000, max_price: 4000000 }).success).toBe(false);
    expect(propertySearchSchema.safeParse({ city: "Lucknow", tenant_id: "other-tenant" }).success).toBe(false);
  });

  it("allows a handover without contact data but requires name and phone together", () => {
    expect(handoverSchema.safeParse({ reason: "Please call me" }).success).toBe(true);
    expect(handoverSchema.safeParse({ name: "Asha Sharma" }).success).toBe(false);
    expect(handoverSchema.safeParse({ name: "Asha Sharma", phone: "+91 98765 43210" }).success).toBe(true);
  });

  it("rejects inverted area ranges and requires an explicit timezone for visit requests", () => {
    expect(propertySearchSchema.safeParse({ min_area: 1800, max_area: 900 }).success).toBe(false);
    const base = { name: "Asha Sharma", phone: "9876543210", property_id: crypto.randomUUID() };
    expect(requestSiteVisitSchema.safeParse({ ...base, scheduled_at: "2027-01-10T10:00:00+05:30" }).success).toBe(true);
    expect(requestSiteVisitSchema.safeParse({ ...base, scheduled_at: "2027-01-10T10:00:00" }).success).toBe(false);
  });

  it("validates contact details and budget ranges before CRM capture", () => {
    expect(captureLeadSchema.safeParse({ name: "Asha Sharma", phone: "+91 98765 43210" }).success).toBe(true);
    expect(captureLeadSchema.safeParse({ name: "A", phone: "123" }).success).toBe(false);
    expect(captureLeadSchema.safeParse({ name: "Asha Sharma", phone: "9876543210", budget_min: 8000000, budget_max: 5000000 }).success).toBe(false);
  });
});
