import { beforeEach, describe, expect, it } from "vitest";
import type { Actor, AuthRequest } from "./academy-auth.js";
import type {
  AdminBusinessListing,
  BusinessCategory,
  BusinessListing,
  BusinessListingInput,
  PublicBusinessListing,
} from "../shared/member-businesses.js";
import type { BusinessOwner, BusinessRepository } from "./business-db.js";
import { createBusinessHandler } from "./businesses.js";
import type { EmailMessage, EmailSender } from "./email.js";

const owner: Actor = {
  userId: "user_owner",
  email: "owner@example.com",
  displayName: "Business Owner",
  reviewer: false,
};
const other: Actor = {
  userId: "user_other",
  email: "other@example.com",
  displayName: "Other Member",
  reviewer: false,
};
const admin: Actor = {
  userId: "user_admin",
  email: "admin@example.com",
  displayName: "Club Admin",
  reviewer: true,
};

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

class MemoryRepository implements BusinessRepository {
  rows: Array<BusinessListing & { owner: BusinessOwner }> = [];
  private sequence = 0;

  async listPublished(): Promise<PublicBusinessListing[]> {
    return this.rows
      .filter((row) => row.status === "published")
      .map(
        ({
          reviewNote: _note,
          submittedAt: _submitted,
          updatedAt: _updated,
          status: _status,
          ...row
        }) => row,
      );
  }

  async listMine(_clubId: string, userId: string): Promise<BusinessListing[]> {
    return this.rows.filter((row) => row.owner.id === userId);
  }

  async listForReview(): Promise<AdminBusinessListing[]> {
    return this.rows.map((row) => ({
      ...row,
      ownerName: row.owner.displayName,
      ownerEmail: row.owner.email,
    }));
  }

  async create(
    _clubId: string,
    owner: BusinessOwner,
    input: BusinessListingInput,
  ): Promise<BusinessListing> {
    if (this.rows.filter((row) => row.owner.id === owner.id).length >= 3)
      throw new Error("business-listing-limit");
    const now = new Date().toISOString();
    const row: BusinessListing & { owner: BusinessOwner } = {
      id: `listing-${++this.sequence}`,
      ...input,
      category: input.category as BusinessCategory,
      status: "pending",
      reviewNote: null,
      publishedAt: null,
      submittedAt: now,
      updatedAt: now,
      owner,
    };
    this.rows.push(row);
    return row;
  }

  async update(
    _clubId: string,
    userId: string,
    id: string,
    input: BusinessListingInput,
  ): Promise<BusinessListing | null> {
    const row = this.rows.find(
      (item) => item.id === id && item.owner.id === userId,
    );
    if (!row) return null;
    Object.assign(row, input, {
      category: input.category as BusinessCategory,
      status: "pending",
      publishedAt: null,
      reviewNote: null,
      updatedAt: new Date().toISOString(),
    });
    return row;
  }

  async review(
    _clubId: string,
    id: string,
    status: "published" | "changes_requested" | "rejected",
    note: string,
    _reviewerEmail: string,
  ): Promise<AdminBusinessListing | null> {
    const row = this.rows.find((item) => item.id === id);
    if (!row) return null;
    Object.assign(row, {
      status,
      reviewNote: note || null,
      publishedAt: status === "published" ? new Date().toISOString() : null,
      updatedAt: new Date().toISOString(),
    });
    return {
      ...row,
      ownerName: row.owner.displayName,
      ownerEmail: row.owner.email,
    };
  }
}

function call(
  handler: ReturnType<typeof createBusinessHandler>,
  method: string,
  url: string,
  actor: Actor | null,
  body?: unknown,
) {
  return new Promise<{ status: number; body: unknown }>((resolve) => {
    const response = {
      code: 0,
      payload: undefined as unknown,
      status(code: number) {
        this.code = code;
        return this;
      },
      json(payload: unknown) {
        this.payload = payload;
        resolve({ status: this.code, body: payload });
      },
      setHeader() {
        return this;
      },
    };
    const request: AuthRequest = {
      method,
      url,
      body,
      headers: body ? { "content-type": "application/json" } : {},
    };
    void handler(request, response, actor);
  });
}

describe("business API", () => {
  let repository: MemoryRepository;
  let handler: ReturnType<typeof createBusinessHandler>;
  let sent: EmailMessage[];
  let sendEmail: EmailSender;

  beforeEach(() => {
    repository = new MemoryRepository();
    sent = [];
    sendEmail = async (message) => {
      sent.push(message);
      return { id: `email-${sent.length}` };
    };
    handler = createBusinessHandler(
      {
        SITE_ORIGIN: "https://rotaractmenengai.org",
        ACADEMY_NOTIFICATION_EMAILS:
          "morrismulitu@gmail.com,menengairc@gmail.com",
      },
      {
        repository,
        resolveActor: async () => null,
        sendEmail,
      },
    );
  });

  it("keeps a submitted listing private until an admin approves it", async () => {
    const saved = await call(handler, "POST", "/api/businesses", owner, {
      action: "save",
      ...input,
    });
    expect(saved.status).toBe(200);

    const publicList = await call(handler, "GET", "/api/businesses", null);
    expect(publicList.body).toMatchObject({ listings: [] });

    const mine = await call(handler, "GET", "/api/businesses?mine=1", owner);
    expect(mine.body).toMatchObject({
      listings: [{ status: "pending" }],
    });
  });

  it("refuses edits from an unrelated signed-in user", async () => {
    const saved = await call(handler, "POST", "/api/businesses", owner, {
      action: "save",
      ...input,
    });
    const listing = (saved.body as { listing: BusinessListing }).listing;
    const attempt = await call(handler, "POST", "/api/businesses", other, {
      action: "save",
      id: listing.id,
      ...input,
      businessName: "Changed by someone else",
    });
    expect(attempt.status).toBe(404);
    expect(repository.rows[0].businessName).toBe(input.businessName);
  });

  it("lets an admin publish a pending listing", async () => {
    const saved = await call(handler, "POST", "/api/businesses", owner, {
      action: "save",
      ...input,
    });
    const listing = (saved.body as { listing: BusinessListing }).listing;
    const reviewed = await call(handler, "POST", "/api/businesses", admin, {
      action: "review",
      id: listing.id,
      status: "published",
      note: "",
    });
    expect(reviewed.status).toBe(200);
    const publicList = await call(handler, "GET", "/api/businesses", null);
    expect(publicList.body).toMatchObject({
      listings: [{ id: listing.id, businessName: input.businessName }],
    });
  });

  it("requires a useful note when requesting changes", async () => {
    const saved = await call(handler, "POST", "/api/businesses", owner, {
      action: "save",
      ...input,
    });
    const listing = (saved.body as { listing: BusinessListing }).listing;
    const reviewed = await call(handler, "POST", "/api/businesses", admin, {
      action: "review",
      id: listing.id,
      status: "changes_requested",
      note: "",
    });
    expect(reviewed.status).toBe(422);
  });

  it("refuses a fourth listing for the same user", async () => {
    for (let index = 0; index < 3; index += 1) {
      expect(
        (
          await call(handler, "POST", "/api/businesses", owner, {
            action: "save",
            ...input,
            businessName: `Menengai Studio ${index + 1}`,
          })
        ).status,
      ).toBe(200);
    }
    const fourth = await call(handler, "POST", "/api/businesses", owner, {
      action: "save",
      ...input,
      businessName: "Menengai Studio 4",
    });
    expect(fourth.status).toBe(422);
  });

  it("notifies the owner and both admins when a listing is submitted", async () => {
    const saved = await call(handler, "POST", "/api/businesses", owner, {
      action: "save",
      ...input,
    });
    expect(saved.status).toBe(200);
    expect(sent).toHaveLength(2);
    expect(sent[0]).toMatchObject({
      to: ["owner@example.com"],
      subject: "Rotaract Club of Menengai: business listing received",
    });
    expect(sent[0].text).toContain("awaiting club review");
    expect(sent[1]).toMatchObject({
      to: ["morrismulitu@gmail.com", "menengairc@gmail.com"],
      replyTo: "owner@example.com",
    });
    expect(sent[1].text).toContain(
      "https://rotaractmenengai.org/membership/admin?section=businesses",
    );
    expect(sent[1].idempotencyKey).toContain("business-created-admin");
  });

  it("returns an edited listing to review and alerts the owner and admins", async () => {
    const saved = await call(handler, "POST", "/api/businesses", owner, {
      action: "save",
      ...input,
    });
    const listing = (saved.body as { listing: BusinessListing }).listing;
    sent = [];

    const edited = await call(handler, "POST", "/api/businesses", owner, {
      action: "save",
      id: listing.id,
      ...input,
      tagline: "Updated photography and visual storytelling in Nakuru.",
    });

    expect(edited.status).toBe(200);
    expect(repository.rows[0]).toMatchObject({
      status: "pending",
      tagline: "Updated photography and visual storytelling in Nakuru.",
    });
    expect(sent).toHaveLength(2);
    expect(sent[0].subject).toContain("business listing updated");
    expect(sent[1].text).toContain("Updated listing awaiting review");
  });

  it("notifies the owner and admins when a listing is approved", async () => {
    const saved = await call(handler, "POST", "/api/businesses", owner, {
      action: "save",
      ...input,
    });
    const listing = (saved.body as { listing: BusinessListing }).listing;
    sent = [];

    const reviewed = await call(handler, "POST", "/api/businesses", admin, {
      action: "review",
      id: listing.id,
      status: "published",
      note: "Approved for the public directory.",
    });

    expect(reviewed.status).toBe(200);
    expect(sent).toHaveLength(2);
    expect(sent[0]).toMatchObject({
      to: ["owner@example.com"],
      subject: "Rotaract Club of Menengai: Menengai Studio — approved",
    });
    expect(sent[0].text).toContain("now visible");
    expect(sent[1].to).toEqual([
      "morrismulitu@gmail.com",
      "menengairc@gmail.com",
      "admin@example.com",
    ]);
    expect(sent[1].text).toContain("approved and published");
  });

  it("sends the review note to the owner when changes are requested", async () => {
    const saved = await call(handler, "POST", "/api/businesses", owner, {
      action: "save",
      ...input,
    });
    const listing = (saved.body as { listing: BusinessListing }).listing;
    sent = [];

    const reviewed = await call(handler, "POST", "/api/businesses", admin, {
      action: "review",
      id: listing.id,
      status: "changes_requested",
      note: "Please add a clearer description of your main service.",
    });

    expect(reviewed.status).toBe(200);
    expect(sent).toHaveLength(2);
    expect(sent[0].text).toContain(
      "Please add a clearer description of your main service.",
    );
    expect(sent[0].subject).toContain("changes requested");
    expect(sent[1].text).toContain("returned for changes");
  });

  it("keeps a saved listing successful when email delivery fails", async () => {
    sendEmail = async () => {
      throw new Error("provider unavailable");
    };
    handler = createBusinessHandler(
      {
        ACADEMY_NOTIFICATION_EMAILS:
          "morrismulitu@gmail.com,menengairc@gmail.com",
      },
      {
        repository,
        resolveActor: async () => null,
        sendEmail,
      },
    );

    const saved = await call(handler, "POST", "/api/businesses", owner, {
      action: "save",
      ...input,
    });

    expect(saved.status).toBe(200);
    expect(repository.rows).toHaveLength(1);
  });

  it("keeps member and review reads closed to the wrong caller", async () => {
    expect(
      (await call(handler, "GET", "/api/businesses?mine=1", null)).status,
    ).toBe(401);
    expect(
      (await call(handler, "GET", "/api/businesses?review=1", owner)).status,
    ).toBe(403);
    expect(
      (
        await call(handler, "POST", "/api/businesses", owner, {
          action: "review",
          id: "listing-1",
          status: "published",
          note: "",
        })
      ).status,
    ).toBe(403);
  });
});
