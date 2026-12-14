import { z } from "zod";

export const privacyRequestSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  request_type: z.enum(["access", "export", "correction", "deletion"]),
  details: z.string().trim().max(3000).optional().default(""),
  consent: z.literal("true"),
  website: z.string().max(200).optional().default(""),
});
