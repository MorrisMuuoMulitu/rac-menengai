import { describe, expect, it } from "vitest";
import {
  BUSINESS_CATEGORIES,
  BUSINESS_LISTING_LIMITS,
  normaliseBusinessInput,
  validateBusinessListing,
  type BusinessListingInput,
} from "./member-businesses";

const valid: BusinessListingInput = {
  businessName: "Menengai Studio",
  category: "Creative services",
  tagline: "Photography and visual storytelling in Nakuru.",
  description:
    "Menengai Studio documents community projects, people and businesses with thoughtful photography and video.",
  services:
    "Event photography, business portraits, video production and visual storytelling.",
  location: "Nakuru, Kenya",
  website: "https://example.com",
  email: "hello@example.com",
  phone: "+254 700 000 000",
  whatsapp: "+254 700 000 000",
  contactConsent: true,
};

describe("business listing validation", () => {
  it("accepts a complete listing with public contact", () => {
    expect(validateBusinessListing(valid)).toEqual({});
  });

  it("requires at least one public contact", () => {
    const errors = validateBusinessListing({
      ...valid,
      website: "",
      email: "",
      phone: "",
      whatsapp: "",
    });
    expect(errors.contact).toBe(
      "Add at least one public website, email, phone or WhatsApp contact.",
    );
  });

  it("requires consent before contact details can be public", () => {
    expect(
      validateBusinessListing({ ...valid, contactConsent: false })
        .contactConsent,
    ).toBe("Confirm that the club may publish your business contact details.");
  });

  it("rejects non-web website protocols", () => {
    expect(
      validateBusinessListing({ ...valid, website: "javascript:alert(1)" })
        .website,
    ).toBe("Enter a website beginning with http:// or https://.");
  });

  it("rejects malformed public email and phone values", () => {
    const errors = validateBusinessListing({
      ...valid,
      email: "not-an-email",
      phone: "12",
    });
    expect(errors.email).toBe("Enter a valid business email address.");
    expect(errors.phone).toBe("Enter a valid business phone number.");
  });

  it.each([
    ["businessName", 1, 121],
    ["tagline", 9, 141],
    ["description", 39, 1501],
    ["services", 19, 801],
    ["location", 1, 121],
    ["website", 301, 301],
    ["email", 301, 301],
    ["phone", 6, 41],
    ["whatsapp", 6, 41],
  ] as const)("enforces %s length boundaries", (field, tooShort, tooLong) => {
    const numeric = field === "phone" || field === "whatsapp";
    const shorter =
      field === "website"
        ? "http://"
        : field === "email"
          ? "a@b"
          : (numeric ? "1" : "x").repeat(tooShort);
    const longer =
      field === "website"
        ? `https://${"x".repeat(tooLong)}`
        : field === "email"
          ? `${"a".repeat(tooLong)}@example.com`
          : (numeric ? "1" : "x").repeat(tooLong);
    expect(
      validateBusinessListing({ ...valid, [field]: shorter })[field],
    ).toBeTruthy();
    expect(
      validateBusinessListing({ ...valid, [field]: longer })[field],
    ).toBeTruthy();
  });

  it("publishes only the fixed business categories", () => {
    expect(BUSINESS_CATEGORIES).toEqual([
      "Professional services",
      "Health and wellness",
      "Technology",
      "Creative services",
      "Retail",
      "Hospitality",
      "Education",
      "Home and trades",
      "Community and social enterprise",
      "Other",
    ]);
    expect(
      validateBusinessListing({ ...valid, category: "Anything" }).category,
    ).toBe("Choose a business category.");
  });

  it("exposes exact field limits to the member form", () => {
    expect(BUSINESS_LISTING_LIMITS).toEqual({
      businessName: 120,
      tagline: 140,
      description: 1500,
      services: 800,
      location: 120,
      contact: 300,
    });
  });
});

describe("business listing normalisation", () => {
  it("trims text, normalises email case and reduces WhatsApp to digits", () => {
    expect(
      normaliseBusinessInput({
        ...valid,
        businessName: "  Menengai Studio  ",
        email: "  HELLO@EXAMPLE.COM ",
        whatsapp: "+254 705 329 860",
      }),
    ).toMatchObject({
      businessName: "Menengai Studio",
      email: "hello@example.com",
      whatsapp: "254705329860",
    });
  });
});
