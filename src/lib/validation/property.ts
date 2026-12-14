import { z } from "zod";

const optionalNumber = (min: number, max: number) => z.preprocess(
  (value) => value === "" || value === null || value === undefined ? undefined : Number(value),
  z.number().min(min).max(max).optional(),
);

export const propertySchema = z.object({
  title: z.string().trim().min(5, "Enter a property title").max(140),
  description: z.string().trim().max(10000).optional().default(""),
  property_code: z.string().trim().max(40).optional(),
  listing_type: z.enum(["buy", "rent", "lease"]),
  property_category: z.enum(["residential", "commercial"]),
  property_type: z.string().trim().min(2).max(60),
  status: z.enum(["draft", "available", "under_negotiation", "booked", "sold", "rented", "unavailable", "archived"]),
  price: optionalNumber(0, 9_999_999_999),
  currency: z.string().length(3).default("INR"),
  locality: z.string().trim().max(120).optional(),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().max(100).optional(),
  country: z.string().trim().max(100).default("India"),
  latitude: optionalNumber(-90, 90),
  longitude: optionalNumber(-180, 180),
  area: optionalNumber(0, 10_000_000),
  area_unit: z.string().max(20).default("sq.ft."),
  bedrooms: optionalNumber(0, 100),
  bathrooms: optionalNumber(0, 100),
  floors: optionalNumber(0, 300),
  furnishing: z.enum(["unfurnished", "semi_furnished", "fully_furnished", "not_applicable"]).default("not_applicable"),
  parking_spaces: optionalNumber(0, 100),
  availability: z.string().max(100).optional(),
  featured: z.boolean().default(false),
  published: z.boolean().default(false),
  assigned_to: z.union([z.string().uuid(), z.literal("")]).optional(),
});

export type PropertyInput = z.infer<typeof propertySchema>;
