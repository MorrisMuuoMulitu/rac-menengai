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

export const BUSINESS_MEDIA_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "video/mp4",
  "video/webm",
  "video/quicktime",
] as const;

export type BusinessMediaType = (typeof BUSINESS_MEDIA_TYPES)[number];

export interface BusinessMediaItem {
  kind: "image" | "video";
  url: string;
  pathname: string;
  contentType: BusinessMediaType;
  alt?: string;
}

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
  media?: BusinessMediaItem[];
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
  media: BusinessMediaItem[];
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
  mediaItems: 6,
  mediaAlt: 120,
  imageBytes: 12 * 1024 * 1024,
  videoBytes: 100 * 1024 * 1024,
} as const;

const BLOB_HOST_SUFFIX = ".public.blob.vercel-storage.com";

export function businessMediaKind(
  contentType: string,
): BusinessMediaItem["kind"] | null {
  if (contentType.startsWith("image/")) return "image";
  if (contentType.startsWith("video/")) return "video";
  return null;
}

export function businessMediaMaxBytes(contentType: string): number {
  return businessMediaKind(contentType) === "video"
    ? BUSINESS_LISTING_LIMITS.videoBytes
    : BUSINESS_LISTING_LIMITS.imageBytes;
}

export function validBusinessMediaUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      (url.hostname.endsWith(BLOB_HOST_SUFFIX) ||
        url.hostname === "public.blob.vercel-storage.com")
    );
  } catch {
    return false;
  }
}

export function validBusinessMediaPath(
  pathname: string,
  userId?: string,
): boolean {
  const shaped =
    !pathname.includes("..") &&
    /^business-media\/[A-Za-z0-9_-]+\/[A-Za-z0-9._-]+$/.test(pathname);
  return (
    shaped && (!userId || pathname.startsWith(`business-media/${userId}/`))
  );
}

export function normaliseKenyanPhone(value: string): string {
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("00254")) digits = digits.slice(2);
  if (digits.length === 10 && digits.startsWith("0"))
    return `254${digits.slice(1)}`;
  if (digits.length === 9) return `254${digits}`;
  return digits;
}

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
    phone: normaliseKenyanPhone(input.phone),
    whatsapp: normaliseKenyanPhone(input.whatsapp),
    contactConsent: input.contactConsent === true,
    media: (input.media ?? [])
      .slice(0, BUSINESS_LISTING_LIMITS.mediaItems)
      .map((item) => ({
        kind: item.kind,
        url: item.url.trim(),
        pathname: item.pathname.trim(),
        contentType: item.contentType,
        ...(item.alt?.trim()
          ? { alt: item.alt.trim().slice(0, BUSINESS_LISTING_LIMITS.mediaAlt) }
          : {}),
      })),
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

  const media = normal.media ?? [];
  if (media.length > BUSINESS_LISTING_LIMITS.mediaItems)
    errors.media = `Add up to ${BUSINESS_LISTING_LIMITS.mediaItems} photos or videos.`;
  else if (
    media.some(
      (item) =>
        !BUSINESS_MEDIA_TYPES.includes(item.contentType) ||
        businessMediaKind(item.contentType) !== item.kind ||
        !validBusinessMediaUrl(item.url) ||
        !validBusinessMediaPath(item.pathname),
    )
  )
    errors.media = "One or more media items are not valid.";

  return errors;
}
