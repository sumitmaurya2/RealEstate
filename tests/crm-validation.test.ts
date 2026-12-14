import { describe, expect, it } from "vitest";
import { activitySchema, leadSchema, siteVisitSchema, taskSchema } from "@/lib/validation/crm";

const leadInput = {
  name: "Asha Rao",
  phone: "+91 98765 43210",
  email: "asha@example.com",
  source: "website",
  source_detail: "Homepage enquiry",
  listing_type: "buy",
  preferred_location: "Indiranagar, Bengaluru",
  budget_min: "5000000",
  budget_max: "9000000",
  property_category: "residential",
  property_type: "Apartment",
  bedrooms: "3",
  requirements: "Balcony and parking",
  move_timeline: "Within 3 months",
  priority: "high",
  assigned_to: "",
  interested_property_id: "",
};

describe("leadSchema", () => {
  it("normalizes optional numeric budget and bedroom form fields", () => {
    const parsed = leadSchema.safeParse(leadInput);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.budget_min).toBe(5_000_000);
      expect(parsed.data.budget_max).toBe(9_000_000);
      expect(parsed.data.bedrooms).toBe(3);
    }
  });

  it("preserves blank optional numeric inputs as undefined", () => {
    const parsed = leadSchema.safeParse({ ...leadInput, budget_min: "", budget_max: "", bedrooms: "" });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.budget_min).toBeUndefined();
      expect(parsed.data.bedrooms).toBeUndefined();
    }
  });

  it("rejects invalid phone numbers and reversed budget ranges", () => {
    expect(leadSchema.safeParse({ ...leadInput, phone: "123" }).success).toBe(false);
    expect(leadSchema.safeParse({ ...leadInput, budget_min: "9000000", budget_max: "5000000" }).success).toBe(false);
  });
});

describe("task and site visit validation", () => {
  it("accepts browser datetime-local values for scheduling", () => {
    expect(taskSchema.safeParse({ title: "Call customer", task_type: "call", priority: "normal", due_at: "2026-12-01T15:30", lead_id: "", assigned_to: "" }).success).toBe(true);
    expect(siteVisitSchema.safeParse({ lead_id: "00000000-0000-4000-8000-000000000001", property_id: "00000000-0000-4000-8000-000000000002", scheduled_at: "2026-12-02T10:00", ends_at: "", assigned_to: "", meeting_location: "Main gate", internal_notes: "Call on arrival" }).success).toBe(true);
  });

  it("validates manual communication history entries", () => {
    expect(activitySchema.safeParse({ activity_type: "call", subject: "Initial discussion", body: "Customer prefers a site visit on Friday." }).success).toBe(true);
    expect(activitySchema.safeParse({ activity_type: "unknown", subject: "x" }).success).toBe(false);
  });
});
