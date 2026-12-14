import { describe, expect, it } from "vitest";
import { propertySchema } from "@/lib/validation/property";

const validProperty = {
  title: "Sunlit three bedroom apartment",
  description: "A bright home.",
  listing_type: "buy",
  property_category: "residential",
  property_type: "Apartment",
  status: "available",
  price: "12500000",
  currency: "INR",
  locality: "Indiranagar",
  city: "Bengaluru",
  state: "Karnataka",
  country: "India",
  area: "1450",
  area_unit: "sq.ft.",
  bedrooms: "3",
  bathrooms: "2",
  floors: "8",
  furnishing: "semi_furnished",
  parking_spaces: "1",
  availability: "Immediate",
  featured: true,
  published: true,
};

describe("propertySchema", () => {
  it("normalizes numeric form values", () => {
    const parsed = propertySchema.safeParse(validProperty);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.price).toBe(12_500_000);
      expect(parsed.data.bedrooms).toBe(3);
      expect(parsed.data.published).toBe(true);
    }
  });

  it("accepts omitted optional measurements", () => {
    const { price: _price, area: _area, bedrooms: _bedrooms, ...rest } = validProperty;
    const parsed = propertySchema.safeParse({ ...rest, price: "", area: "", bedrooms: "" });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.price).toBeUndefined();
  });

  it("rejects publication for invalid listing details", () => {
    const parsed = propertySchema.safeParse({ ...validProperty, title: "bad", city: "" });
    expect(parsed.success).toBe(false);
  });
});
