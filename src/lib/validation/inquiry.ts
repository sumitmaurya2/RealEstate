import { z } from "zod";

export const inquirySchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(7).max(25).refine((value) => { const digits = value.replace(/\D/g, "").length; return digits >= 7 && digits <= 15; }, "Enter a valid phone number with 7 to 15 digits"),
  email: z.union([z.string().trim().email().max(254), z.literal("")]).optional(),
  message: z.string().trim().max(2000).optional().default(""),
  property_id: z.string().uuid().optional().or(z.literal("")),
  preferred_visit_at: z.string().datetime().optional().or(z.literal("")),
  consent: z.literal("on", { error: "Consent is required to submit an enquiry" }),
  website: z.string().max(200).optional(),
});
