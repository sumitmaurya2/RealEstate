import { z } from "zod";

export const chatRequestSchema = z.object({
  conversationId: z.string().uuid().optional().nullable(),
  clientMessageId: z.string().uuid(),
  message: z.string().trim().min(1).max(4000),
  contactConsent: z.boolean().default(false),
});

export const propertySearchSchema = z.object({
  match_mode: z.enum(["exact", "broader"]).default("exact"),
  listing_type: z.enum(["buy", "rent", "lease"]).optional(),
  property_category: z.enum(["residential", "commercial"]).optional(),
  city: z.string().trim().min(2).max(80).optional(),
  locality: z.string().trim().min(2).max(100).optional(),
  property_type: z.string().trim().min(2).max(60).optional(),
  min_price: z.number().finite().min(0).optional(),
  max_price: z.number().finite().min(0).optional(),
  bedrooms: z.number().int().min(0).max(30).optional(),
  min_area: z.number().finite().min(0).optional(),
  max_area: z.number().finite().min(0).optional(),
  required_amenities: z.array(z.string().trim().min(2).max(50)).max(10).optional(),
}).strict()
  .refine((value) => value.min_price === undefined || value.max_price === undefined || value.min_price <= value.max_price, {
    message: "The minimum budget must not exceed the maximum budget.",
  })
  .refine((value) => value.min_area === undefined || value.max_area === undefined || value.min_area <= value.max_area, {
    message: "The minimum area must not exceed the maximum area.",
  });

export const captureLeadSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(30).refine((value) => {
    const digits = value.replace(/\D/g, "").length;
    return digits >= 7 && digits <= 15;
  }, "Enter a valid phone number with 7 to 15 digits."),
  email: z.string().trim().email().max(254).optional().or(z.literal("")),
  listing_type: z.enum(["buy", "rent", "lease"]).optional(),
  preferred_location: z.string().trim().max(160).optional(),
  budget_min: z.number().finite().min(0).optional(),
  budget_max: z.number().finite().min(0).optional(),
  property_category: z.enum(["residential", "commercial"]).optional(),
  property_type: z.string().trim().max(100).optional(),
  bedrooms: z.number().int().min(0).max(30).optional(),
  requirements: z.string().trim().max(2000).optional(),
  move_timeline: z.string().trim().max(100).optional(),
  property_id: z.string().uuid().optional(),
}).strict().refine((value) => value.budget_min === undefined || value.budget_max === undefined || value.budget_max >= value.budget_min, {
  message: "Maximum budget must be greater than or equal to minimum budget.",
});

export const handoverSchema = z.object({
  reason: z.string().trim().max(500).optional(),
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().min(7).max(30).optional().refine((value) => {
    if (value === undefined) return true;
    const digits = value.replace(/\D/g, "").length;
    return digits >= 7 && digits <= 15;
  }, "Enter a valid phone number with 7 to 15 digits."),
  email: z.string().trim().email().max(254).optional().or(z.literal("")),
}).strict().refine((value) => Boolean(value.name) === Boolean(value.phone), {
  message: "A handover lead needs both a name and a phone number.",
});

export const requestSiteVisitSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(30).refine((value) => {
    const digits = value.replace(/\D/g, "").length;
    return digits >= 7 && digits <= 15;
  }, "Enter a valid phone number with 7 to 15 digits."),
  email: z.string().trim().email().max(254).optional().or(z.literal("")),
  property_id: z.string().uuid(),
  scheduled_at: z.string().datetime({ offset: true }),
  customer_notes: z.string().trim().max(1000).optional(),
}).strict();

export type ChatRequest = z.infer<typeof chatRequestSchema>;
export type PropertySearch = z.infer<typeof propertySearchSchema>;
export type CaptureLead = z.infer<typeof captureLeadSchema>;
