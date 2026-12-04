import { Pool } from "pg";
import { attachDatabasePool } from "@vercel/functions";
import {
  normaliseKenyanPhone,
  normaliseBusinessInput,
  type AdminBusinessListing,
  type BusinessCategory,
  type BusinessListing,
  type BusinessListingInput,
  type BusinessMediaItem,
  type BusinessStatus,
  type PublicBusinessListing,
} from "../shared/member-businesses.js";

export interface BusinessOwner {
  id: string;
  email: string | null;
  displayName: string | null;
}

export interface BusinessRepository {
  listPublished(clubId: string): Promise<PublicBusinessListing[]>;
  listMine(clubId: string, userId: string): Promise<BusinessListing[]>;
  listForReview(clubId: string): Promise<AdminBusinessListing[]>;
  create(
    clubId: string,
    owner: BusinessOwner,
    input: BusinessListingInput,
  ): Promise<BusinessListing>;
  update(
    clubId: string,
    userId: string,
    id: string,
    input: BusinessListingInput,
  ): Promise<BusinessListing | null>;
  review(
    clubId: string,
    id: string,
    status: "published" | "changes_requested" | "rejected",
    note: string,
    reviewerEmail: string,
  ): Promise<AdminBusinessListing | null>;
}

interface Database {
  query(
    sql: string,
    values?: unknown[],
  ): Promise<{ rows: Array<Record<string, unknown>> }>;
}

export const BUSINESS_SCHEMA = `
create table if not exists club_business_listing (
  id uuid primary key default gen_random_uuid(),
  club_id text not null,
  user_id text not null,
  owner_name text,
  owner_email text,
  business_name text not null,
  category text not null,
  tagline text not null,
  description text not null,
  services text not null,
  location text not null,
  website text not null default '',
  email text not null default '',
  phone text not null default '',
  whatsapp text not null default '',
  contact_consent boolean not null default false,
  media jsonb not null default '[]'::jsonb,
  status text not null default 'pending'
    check (status in ('pending', 'published', 'changes_requested', 'rejected')),
  review_note text,
  reviewed_by text,
  reviewed_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists club_business_listing_public_idx
  on club_business_listing (club_id, status, published_at desc);
create index if not exists club_business_listing_owner_idx
  on club_business_listing (club_id, user_id, updated_at desc);
create index if not exists club_business_listing_review_idx
  on club_business_listing (club_id, status, updated_at desc);
alter table club_business_listing
  add column if not exists media jsonb not null default '[]'::jsonb;
`;

function asIso(value: unknown): string | null {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string") {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  }
  return null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function nullableText(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

function storedMedia(value: unknown): BusinessMediaItem[] {
  let parsed = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((item): item is BusinessMediaItem =>
    Boolean(
      item &&
      typeof item === "object" &&
      (item as BusinessMediaItem).kind &&
      typeof (item as BusinessMediaItem).url === "string" &&
      typeof (item as BusinessMediaItem).pathname === "string" &&
      typeof (item as BusinessMediaItem).contentType === "string",
    ),
  );
}

function baseListing(row: Record<string, unknown>): BusinessListing {
  return {
    id: String(row.id),
    businessName: text(row.business_name),
    category: text(row.category) as BusinessCategory,
    tagline: text(row.tagline),
    description: text(row.description),
    services: text(row.services),
    location: text(row.location),
    website: nullableText(row.website),
    email: nullableText(row.email),
    phone: nullableText(row.phone)
      ? normaliseKenyanPhone(text(row.phone))
      : null,
    whatsapp: nullableText(row.whatsapp)
      ? normaliseKenyanPhone(text(row.whatsapp))
      : null,
    media: storedMedia(row.media),
    publishedAt: asIso(row.published_at),
    status: text(row.status) as BusinessStatus,
    reviewNote: nullableText(row.review_note),
    submittedAt: asIso(row.created_at) ?? new Date(0).toISOString(),
    updatedAt: asIso(row.updated_at) ?? new Date(0).toISOString(),
  };
}

export function toPublicBusinessListing(
  row: Record<string, unknown>,
): PublicBusinessListing {
  const listing = baseListing(row);
  return {
    id: listing.id,
    businessName: listing.businessName,
    category: listing.category,
    tagline: listing.tagline,
    description: listing.description,
    services: listing.services,
    location: listing.location,
    website: listing.website,
    email: listing.email,
    phone: listing.phone,
    whatsapp: listing.whatsapp,
    media: listing.media,
    publishedAt: listing.publishedAt,
  };
}

export function toBusinessListing(
  row: Record<string, unknown>,
): BusinessListing {
  return baseListing(row);
}

function toAdminBusinessListing(
  row: Record<string, unknown>,
): AdminBusinessListing {
  return {
    ...baseListing(row),
    ownerName: nullableText(row.owner_name),
    ownerEmail: nullableText(row.owner_email),
  };
}

const inputValues = (
  clubId: string,
  userId: string,
  input: BusinessListingInput,
) => {
  const normal = normaliseBusinessInput(input);
  return [
    clubId,
    userId,
    normal.businessName,
    normal.category,
    normal.tagline,
    normal.description,
    normal.services,
    normal.location,
    normal.website,
    normal.email,
    normal.phone,
    normal.whatsapp,
    normal.contactConsent,
    JSON.stringify(normal.media ?? []),
  ];
};

export function createBusinessRepository(
  database: Database,
): BusinessRepository {
  let schemaReady: Promise<void> | null = null;

  async function ready() {
    if (!schemaReady)
      schemaReady = database.query(BUSINESS_SCHEMA).then(() => undefined);
    try {
      await schemaReady;
    } catch (error) {
      schemaReady = null;
      throw error;
    }
  }

  return {
    async listPublished(clubId) {
      await ready();
      const { rows } = await database.query(
        `select * from club_business_listing
          where club_id = $1 and status = 'published' and contact_consent = true
          order by published_at desc nulls last, updated_at desc
          limit 300`,
        [clubId],
      );
      return rows.map(toPublicBusinessListing);
    },

    async listMine(clubId, userId) {
      await ready();
      const { rows } = await database.query(
        `select * from club_business_listing
          where club_id = $1 and user_id = $2
          order by updated_at desc
          limit 3`,
        [clubId, userId],
      );
      return rows.map(toBusinessListing);
    },

    async listForReview(clubId) {
      await ready();
      const { rows } = await database.query(
        `select * from club_business_listing
          where club_id = $1
          order by
            case status when 'pending' then 0 when 'changes_requested' then 1
                        when 'rejected' then 2 else 3 end,
            updated_at desc
          limit 300`,
        [clubId],
      );
      return rows.map(toAdminBusinessListing);
    },

    async create(clubId, owner, input) {
      await ready();
      const values = inputValues(clubId, owner.id, input);
      const { rows } = await database.query(
        `with current_count as (
           select count(*)::int as value
             from club_business_listing
            where club_id = $1 and user_id = $2
         )
         insert into club_business_listing (
           club_id, user_id, owner_name, owner_email, business_name, category,
           tagline, description, services, location, website, email, phone,
           whatsapp, contact_consent, media, status, updated_at
         )
         select $1, $2, $15, $16, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12,
                $13, $14::jsonb, 'pending', now()
           from current_count
          where current_count.value < 3
         returning *`,
        [...values, owner.displayName, owner.email],
      );
      if (!rows[0]) throw new Error("business-listing-limit");
      return toBusinessListing(rows[0]);
    },

    async update(clubId, userId, id, input) {
      await ready();
      const values = inputValues(clubId, userId, input);
      const { rows } = await database.query(
        `update club_business_listing
            set business_name = $4,
                category = $5,
                tagline = $6,
                description = $7,
                services = $8,
                location = $9,
                website = $10,
                email = $11,
                phone = $12,
                whatsapp = $13,
                contact_consent = $14,
                media = $15::jsonb,
                status = 'pending',
                review_note = null,
                reviewed_by = null,
                reviewed_at = null,
                published_at = null,
                updated_at = now()
          where club_id = $1 and user_id = $2 and id = $3
        returning *`,
        [clubId, userId, id, ...values.slice(2)],
      );
      return rows[0] ? toBusinessListing(rows[0]) : null;
    },

    async review(clubId, id, status, note, reviewerEmail) {
      await ready();
      const { rows } = await database.query(
        `update club_business_listing
            set status = $3,
                review_note = $4,
                reviewed_by = $5,
                reviewed_at = now(),
                published_at = case when $3 = 'published' then now() else null end,
                updated_at = now()
          where club_id = $1 and id = $2
        returning *`,
        [clubId, id, status, note, reviewerEmail],
      );
      return rows[0] ? toAdminBusinessListing(rows[0]) : null;
    },
  };
}

export function createPostgresBusinessRepository(
  connectionString: string,
): BusinessRepository {
  const database = new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
    allowExitOnIdle: true,
  });
  try {
    attachDatabasePool(database);
  } catch {
    /* running outside Vercel; the pool remains usable */
  }
  return createBusinessRepository(database as unknown as Database);
}
