import { describe, expect, it, vi } from "vitest";
import {
  BUSINESS_SCHEMA,
  createBusinessRepository,
  toBusinessListing,
  toPublicBusinessListing,
} from "./business-db";
import type { BusinessListingInput } from "../shared/member-businesses";

const input: BusinessListingInput = {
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
  whatsapp: "254700000000",
  contactConsent: true,
};

const row = {
  id: "listing-1",
  club_id: "menengai",
  user_id: "user_private",
  owner_name: "Private Member",
  owner_email: "member@example.com",
  business_name: "Menengai Studio",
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
  whatsapp: "254700000000",
  contact_consent: true,
  media: [
    {
      kind: "image",
      url: "https://store.public.blob.vercel-storage.com/business-media/user_private/photo.jpg",
      pathname: "business-media/user_private/photo.jpg",
      contentType: "image/jpeg",
      alt: "A portrait session",
    },
  ],
  status: "pending",
  review_note: "Private admin note",
  reviewed_by: "admin@example.com",
  reviewed_at: "2026-12-03T10:00:00.000Z",
  published_at: null,
  created_at: "2026-12-03T09:00:00.000Z",
  updated_at: "2026-12-03T10:00:00.000Z",
};

describe("business row mapping", () => {
  it("never includes owner identity or review details in a public row", () => {
    const result = toPublicBusinessListing(row);
    expect(result).toMatchObject({
      id: "listing-1",
      businessName: "Menengai Studio",
      category: "Creative services",
      media: [
        {
          kind: "image",
          pathname: "business-media/user_private/photo.jpg",
        },
      ],
    });
    expect(result).not.toHaveProperty("ownerId");
    expect(result).not.toHaveProperty("ownerEmail");
    expect(result).not.toHaveProperty("reviewNote");
  });

  it("maps owner-readable status and review notes", () => {
    expect(toBusinessListing(row)).toMatchObject({
      status: "pending",
      reviewNote: "Private admin note",
      submittedAt: "2026-12-03T09:00:00.000Z",
      updatedAt: "2026-12-03T10:00:00.000Z",
    });
  });

  it("adds the Kenyan country code to legacy local phone numbers", () => {
    expect(
      toBusinessListing({
        ...row,
        phone: "0705 329 860",
        whatsapp: "0718 220 049",
      }),
    ).toMatchObject({
      phone: "254705329860",
      whatsapp: "254718220049",
    });
  });
});

describe("business repository SQL", () => {
  function fakeDatabase(resultRows: Array<Record<string, unknown>> = []) {
    const calls: { sql: string; values: unknown[] }[] = [];
    const query = vi.fn(async (sql: string, values: unknown[] = []) => {
      calls.push({ sql, values });
      if (sql === BUSINESS_SCHEMA) return { rows: [] };
      return { rows: resultRows };
    });
    return { database: { query }, calls };
  }

  it("creates an idempotent table with the approved statuses", () => {
    expect(BUSINESS_SCHEMA).toContain(
      "create table if not exists club_business_listing",
    );
    expect(BUSINESS_SCHEMA).toContain(
      "status in ('pending', 'published', 'changes_requested', 'rejected')",
    );
    expect(BUSINESS_SCHEMA).toContain("contact_consent boolean not null");
    expect(BUSINESS_SCHEMA).toContain(
      "add column if not exists media jsonb not null",
    );
  });

  it("limits public reads to approved, consented listings", async () => {
    const { database, calls } = fakeDatabase();
    const repository = createBusinessRepository(database);
    await repository.listPublished("menengai");
    expect(calls[calls.length - 1]?.sql).toContain("status = 'published'");
    expect(calls[calls.length - 1]?.sql).toContain("contact_consent = true");
  });

  it("returns edits to pending and clears publication metadata", async () => {
    const { database, calls } = fakeDatabase();
    const repository = createBusinessRepository(database);
    await repository.update("menengai", "user_1", "listing-1", input);
    const sql = calls[calls.length - 1]?.sql ?? "";
    expect(sql).toContain("status = 'pending'");
    expect(sql).toContain("published_at = null");
    expect(sql).toContain("media = $15::jsonb");
    expect(sql).toContain("where club_id = $1 and user_id = $2 and id = $3");
  });

  it("maps an admin review decision back to the listing", async () => {
    const { database } = fakeDatabase([
      {
        ...row,
        status: "published",
        review_note: "",
        published_at: "2026-12-03T11:00:00.000Z",
      },
    ]);
    const repository = createBusinessRepository(database);
    const result = await repository.review(
      "menengai",
      "listing-1",
      "published",
      "",
      "admin@example.com",
    );
    expect(result).toMatchObject({
      status: "published",
      publishedAt: "2026-12-03T11:00:00.000Z",
      ownerName: "Private Member",
      ownerEmail: "member@example.com",
    });
  });

  it("uses an atomic three-listing limit when creating", async () => {
    const { database, calls } = fakeDatabase();
    const repository = createBusinessRepository(database);
    await expect(
      repository.create(
        "menengai",
        {
          id: "user_1",
          email: "member@example.com",
          displayName: "Private Member",
        },
        input,
      ),
    ).rejects.toThrow("business-listing-limit");
    expect(calls[calls.length - 1]?.sql).toContain("current_count.value < 3");
  });
});
