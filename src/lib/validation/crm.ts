import { z } from "zod";

const optionalText = (max: number) => z.string().trim().max(max).optional().or(z.literal(""));
const optionalNumber = z.preprocess((value) => value === "" || value === undefined || value === null ? undefined : Number(value), z.number().finite().min(0).optional());

export const leadSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(30).refine((value) => { const digits = value.replace(/\D/g, "").length; return digits >= 7 && digits <= 15; }, "Enter a valid phone number with 7 to 15 digits"),
  email: z.union([z.string().trim().email().max(254), z.literal("")]).optional(),
  source: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{2,40}$/),
  source_detail: optionalText(300),
  listing_type: z.enum(["buy", "rent", "lease"]).optional().or(z.literal("")),
  preferred_location: optionalText(160),
  budget_min: optionalNumber,
  budget_max: optionalNumber,
  property_category: z.enum(["residential", "commercial"]).optional().or(z.literal("")),
  property_type: optionalText(100),
  bedrooms: z.preprocess((value) => value === "" || value === undefined || value === null ? undefined : Number(value), z.number().int().min(0).max(30).optional()),
  requirements: optionalText(2000),
  move_timeline: optionalText(100),
  priority: z.enum(["low", "normal", "high", "urgent"]),
  assigned_to: z.union([z.string().uuid(), z.literal("")]).optional(),
  interested_property_id: z.union([z.string().uuid(), z.literal("")]).optional(),
}).refine((value) => value.budget_min === undefined || value.budget_max === undefined || value.budget_max >= value.budget_min, {
  message: "Maximum budget must be greater than or equal to minimum budget",
  path: ["budget_max"],
});

export const taskSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: optionalText(2000),
  task_type: z.enum(["follow_up", "call", "email", "document", "meeting", "other"]),
  priority: z.enum(["low", "normal", "high", "urgent"]),
  due_at: z.string().min(1).max(40),
  lead_id: z.union([z.string().uuid(), z.literal("")]).optional(),
  assigned_to: z.union([z.string().uuid(), z.literal("")]).optional(),
});

export const siteVisitSchema = z.object({
  lead_id: z.string().uuid(),
  property_id: z.string().uuid(),
  assigned_to: z.union([z.string().uuid(), z.literal("")]).optional(),
  scheduled_at: z.string().min(1).max(40),
  ends_at: z.string().max(40).optional().or(z.literal("")),
  meeting_location: optionalText(300),
  internal_notes: optionalText(2000),
});

export const activitySchema = z.object({
  activity_type: z.enum(["note", "call", "email", "whatsapp"]),
  subject: z.string().trim().min(2).max(160),
  body: optionalText(3000),
});
