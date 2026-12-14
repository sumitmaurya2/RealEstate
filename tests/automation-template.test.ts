import { describe, expect, it } from "vitest";
import { resolveWhatsAppBodyParameters } from "@/lib/automation/template-values";

describe("WhatsApp template parameter resolution", () => {
  const variables = {
    name: "Asha",
    business_name: "ElvoraGo Realty",
    property_title: "Park View Apartment",
    scheduled_at: "2 Dec 2026, 11:00 am",
  };

  it("preserves the approved placeholder order", () => {
    expect(resolveWhatsAppBodyParameters(["name", "property_title", "scheduled_at"], variables)).toEqual([
      "Asha",
      "Park View Apartment",
      "2 Dec 2026, 11:00 am",
    ]);
  });

  it("uses the name placeholder when the parameter list is not an array", () => {
    expect(resolveWhatsAppBodyParameters(null, variables)).toEqual(["Asha"]);
  });

  it("bounds the provider parameter list and leaves unknown placeholders empty", () => {
    expect(resolveWhatsAppBodyParameters(["name", "unknown", ...Array(12).fill("business_name")], variables)).toEqual([
      "Asha",
      "",
      ...Array(8).fill("ElvoraGo Realty"),
    ]);
  });
});
