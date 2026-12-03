export const BUSINESS_CATEGORIES = [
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
] as const;

export type BusinessCategory = (typeof BUSINESS_CATEGORIES)[number];
export type BusinessStatus =
  "pending" | "published" | "changes_requested" | "rejected";

export interface BusinessListingInput {
  businessName: string;
  category: string;
  tagline: string;
  description: string;
  services: string;
  location: string;
  website: string;
  email: string;
  phone: string;
  whatsapp: string;
  contactConsent: boolean;
}

export type BusinessFieldErrors = Partial<
  Record<keyof BusinessListingInput | "contact", string>
>;

export interface PublicBusinessListing {
  id: string;
  businessName: string;
  category: BusinessCategory;
  tagline: string;
  description: string;
  services: string;
  location: string;
  website: string | null;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  publishedAt: string | null;
}

export interface BusinessListing extends PublicBusinessListing {
  status: BusinessStatus;
  reviewNote: string | null;
  submittedAt: string;
  updatedAt: string;
}

export interface AdminBusinessListing extends BusinessListing {
  ownerName: string | null;
  ownerEmail: string | null;
}

export const BUSINESS_LISTING_LIMITS = {
  businessName: 120,
  tagline: 140,
  description: 1500,
  services: 800,
  location: 120,
  contact: 300,
} as const;

export function normaliseBusinessInput(
  input: BusinessListingInput,
): BusinessListingInput {
  return {
    businessName: input.businessName.trim(),
    category: input.category.trim(),
    tagline: input.tagline.trim(),
    description: input.description.trim(),
    services: input.services.trim(),
    location: input.location.trim(),
    website: input.website.trim(),
    email: input.email.trim().toLowerCase(),
    phone: input.phone.trim(),
    whatsapp: input.whatsapp.replace(/[^\d]/g, ""),
    contactConsent: input.contactConsent === true,
  };
}

function lengthError(
  value: string,
  label: string,
  minimum: number,
  maximum: number,
) {
  const length = value.trim().length;
  if (length < minimum)
    return minimum === 1
      ? `${label} is required.`
      : `${label} must be at least ${minimum} characters.`;
  if (length > maximum)
    return `${label} must be ${maximum} characters or fewer.`;
  return null;
}

function validWebsite(value: string): boolean {
  if (!/^https?:\/\//i.test(value)) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function validEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function validPhone(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

export function validateBusinessListing(
  input: BusinessListingInput,
): BusinessFieldErrors {
  const normal = normaliseBusinessInput(input);
  const errors: BusinessFieldErrors = {};

  const name = lengthError(
    normal.businessName,
    "Business name",
    2,
    BUSINESS_LISTING_LIMITS.businessName,
  );
  if (name) errors.businessName = name;

  if (!BUSINESS_CATEGORIES.includes(normal.category as BusinessCategory))
    errors.category = "Choose a business category.";

  const tagline = lengthError(normal.tagline, "Tagline", 10, 140);
  if (tagline) errors.tagline = tagline;

  const description = lengthError(normal.description, "Description", 40, 1500);
  if (description) errors.description = description;

  const services = lengthError(normal.services, "Services", 20, 800);
  if (services) errors.services = services;

  const location = lengthError(normal.location, "Location", 2, 120);
  if (location) errors.location = location;

  if (
    normal.website &&
    (normal.website.length > BUSINESS_LISTING_LIMITS.contact ||
      !validWebsite(normal.website))
  )
    errors.website = "Enter a website beginning with http:// or https://.";

  if (
    normal.email &&
    (normal.email.length > BUSINESS_LISTING_LIMITS.contact ||
      !validEmail(normal.email))
  )
    errors.email = "Enter a valid business email address.";

  if (normal.phone && !validPhone(normal.phone))
    errors.phone = "Enter a valid business phone number.";

  if (normal.whatsapp && !validPhone(normal.whatsapp))
    errors.whatsapp = "Enter a valid WhatsApp number.";

  if (!normal.website && !normal.email && !normal.phone && !normal.whatsapp)
    errors.contact =
      "Add at least one public website, email, phone or WhatsApp contact.";

  if (!normal.contactConsent)
    errors.contactConsent =
      "Confirm that the club may publish your business contact details.";

  return errors;
}
