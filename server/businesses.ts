import {
  reviewerAllowlist,
  type Actor,
  type ActorResolver,
  type AuthRequest,
} from "./academy-auth.js";
import type {
  AdminBusinessListing,
  BusinessListing,
  BusinessMediaItem,
  BusinessMediaType,
} from "../shared/member-businesses.js";
import type { BusinessRepository } from "./business-db.js";
import {
  businessDecisionAdminEmail,
  businessDecisionOwnerEmail,
  businessSubmissionAdminEmail,
  businessSubmissionOwnerEmail,
  type EmailMessage,
  type EmailSender,
} from "./email.js";
import {
  BUSINESS_MEDIA_TYPES,
  businessMediaKind,
  businessMediaMaxBytes,
  validateBusinessListing,
  validBusinessMediaPath,
  type BusinessListingInput,
} from "../shared/member-businesses.js";
import { CLUB_ORIGIN, trustedSiteOrigins } from "./site-origin.js";

interface Response {
  status(code: number): Response;
  json(body: unknown): void;
  setHeader(key: string, value: string): void;
}

interface Dependencies {
  repository: BusinessRepository;
  resolveActor: ActorResolver;
  sendEmail?: EmailSender | null;
  issueMediaToken?: (input: {
    pathname: string;
    contentType: BusinessMediaType;
    maximumSizeInBytes: number;
  }) => Promise<string>;
}

const CLUB_ID = "menengai";
const DEFAULT_NOTIFICATION_RECIPIENTS = [
  "morrismulitu@gmail.com",
  "menengairc@gmail.com",
];
const REVIEW_STATUSES = new Set([
  "published",
  "changes_requested",
  "rejected",
] as const);

function notificationRecipients(
  env: Record<string, string | undefined>,
): string[] {
  const configured = [
    ...reviewerAllowlist(
      env.BUSINESS_NOTIFICATION_EMAILS ??
        env.ACADEMY_NOTIFICATION_EMAILS ??
        env.ACADEMY_REVIEWER_EMAILS,
    ),
  ];
  return configured.length ? configured : DEFAULT_NOTIFICATION_RECIPIENTS;
}

function uniqueEmails(values: Array<string | null | undefined>): string[] {
  return [
    ...new Set(
      values
        .filter((value): value is string => Boolean(value))
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean),
    ),
  ];
}

async function deliverEmails(
  sendEmail: EmailSender | null | undefined,
  messages: EmailMessage[],
) {
  if (!sendEmail)
    return { attempted: 0, sent: 0, failed: messages.length || 0 };
  const results = await Promise.allSettled(
    messages.map((message) => sendEmail(message)),
  );
  for (const result of results) {
    if (result.status === "rejected")
      console.error(
        "[businesses] email delivery failed:",
        result.reason instanceof Error
          ? result.reason.message
          : String(result.reason),
      );
    return {
      attempted: results.length,
      sent: results.filter((result) => result.status === "fulfilled").length,
      failed: results.filter((result) => result.status === "rejected").length,
    };
  }
}

function bodyInput(body: Record<string, unknown>): BusinessListingInput {
  const media: BusinessMediaItem[] = Array.isArray(body.media)
    ? body.media.map((item) => {
        const value =
          item && typeof item === "object"
            ? (item as Record<string, unknown>)
            : {};
        return {
          kind: value.kind === "video" ? "video" : "image",
          url: typeof value.url === "string" ? value.url : "",
          pathname: typeof value.pathname === "string" ? value.pathname : "",
          contentType:
            typeof value.contentType === "string"
              ? (value.contentType as BusinessMediaType)
              : ("application/octet-stream" as BusinessMediaType),
          ...(typeof value.alt === "string" ? { alt: value.alt } : {}),
        };
      })
    : [];
  return {
    businessName:
      typeof body.businessName === "string" ? body.businessName : "",
    category: typeof body.category === "string" ? body.category : "",
    tagline: typeof body.tagline === "string" ? body.tagline : "",
    description: typeof body.description === "string" ? body.description : "",
    services: typeof body.services === "string" ? body.services : "",
    location: typeof body.location === "string" ? body.location : "",
    website: typeof body.website === "string" ? body.website : "",
    email: typeof body.email === "string" ? body.email : "",
    phone: typeof body.phone === "string" ? body.phone : "",
    whatsapp: typeof body.whatsapp === "string" ? body.whatsapp : "",
    contactConsent: body.contactConsent === true,
    media,
  };
}

export function createBusinessHandler(
  env: Record<string, string | undefined>,
  dependencies: Dependencies,
) {
  const origin = env.SITE_ORIGIN ?? CLUB_ORIGIN;
  const reviewRecipients = notificationRecipients(env);

  async function notifySubmission(
    actor: Actor,
    listing: BusinessListing,
    created: boolean,
  ) {
    const business = {
      businessName: listing.businessName,
      category: listing.category,
      location: listing.location,
      ownerName: actor.displayName,
      ownerEmail: actor.email,
    };
    const messages: EmailMessage[] = [];
    if (actor.email) {
      messages.push({
        to: [actor.email],
        ...businessSubmissionOwnerEmail({
          business,
          created,
          portalUrl: `${origin}/businesses/manage`,
        }),
        idempotencyKey: `business-${created ? "created" : "updated"}-owner-${listing.id}-${listing.updatedAt}`,
      });
    }
    if (reviewRecipients.length) {
      messages.push({
        to: reviewRecipients,
        ...businessSubmissionAdminEmail({
          business,
          created,
          reviewUrl: `${origin}/membership/admin?section=businesses`,
        }),
        replyTo: actor.email ?? undefined,
        idempotencyKey: `business-${created ? "created" : "updated"}-admin-${listing.id}-${listing.updatedAt}`,
      });
    }
    return deliverEmails(dependencies.sendEmail, messages);
  }

  async function notifyDecision(actor: Actor, listing: AdminBusinessListing) {
    const business = {
      businessName: listing.businessName,
      category: listing.category,
      location: listing.location,
      ownerName: listing.ownerName,
      ownerEmail: listing.ownerEmail,
    };
    const messages: EmailMessage[] = [];
    if (listing.ownerEmail) {
      messages.push({
        to: [listing.ownerEmail],
        ...businessDecisionOwnerEmail({
          business,
          status: listing.status as
            "published" | "changes_requested" | "rejected",
          note: listing.reviewNote ?? "",
          portalUrl:
            listing.status === "published"
              ? `${origin}/businesses`
              : `${origin}/businesses/manage`,
        }),
        idempotencyKey: `business-${listing.status}-owner-${listing.id}-${listing.updatedAt}`,
      });
    }
    const adminRecipients = uniqueEmails([...reviewRecipients, actor.email]);
    if (adminRecipients.length) {
      messages.push({
        to: adminRecipients,
        ...businessDecisionAdminEmail({
          business,
          status: listing.status as
            "published" | "changes_requested" | "rejected",
          note: listing.reviewNote ?? "",
          reviewerEmail: actor.email ?? actor.userId,
        }),
        idempotencyKey: `business-${listing.status}-admin-${listing.id}-${listing.updatedAt}`,
      });
    }
    return deliverEmails(dependencies.sendEmail, messages);
  }

  return async function handler(
    request: AuthRequest,
    response: Response,
    presetActor?: Actor | null,
  ) {
    response.setHeader("Cache-Control", "private, no-store");
    response.setHeader("X-Content-Type-Options", "nosniff");
    const actor =
      presetActor === undefined
        ? await dependencies.resolveActor(request)
        : presetActor;

    if (request.method === "GET") {
      const url = new URL(
        request.url ?? "/api/businesses",
        "https://club.test",
      );
      if (url.searchParams.get("review") === "1") {
        if (!actor?.reviewer)
          return response
            .status(403)
            .json({ error: "Business listings are for club officers." });
        return response.status(200).json({
          signedIn: true,
          reviewer: true,
          listings: await dependencies.repository.listForReview(CLUB_ID),
        });
      }
      if (url.searchParams.get("mine") === "1") {
        if (!actor)
          return response
            .status(401)
            .json({ error: "Sign in to manage your business listings." });
        return response.status(200).json({
          signedIn: true,
          reviewer: actor.reviewer,
          listings: await dependencies.repository.listMine(
            CLUB_ID,
            actor.userId,
          ),
        });
      }
      return response.status(200).json({
        signedIn: Boolean(actor),
        reviewer: Boolean(actor?.reviewer),
        listings: await dependencies.repository.listPublished(CLUB_ID),
      });
    }

    if (request.method !== "POST") {
      response.setHeader("Allow", "GET, POST");
      return response.status(405).json({ error: "Method not allowed." });
    }
    if (!actor)
      return response.status(401).json({ error: "Sign in to continue." });
    const requestHeaders = request.headers;
    const originHeader = requestHeaders.origin;
    const originValue = Array.isArray(originHeader)
      ? originHeader[0]
      : originHeader;
    if (!trustedSiteOrigins(origin).has(originValue ?? ""))
      return response.status(403).json({ error: "Origin not allowed." });
    const contentType = Array.isArray(requestHeaders["content-type"])
      ? requestHeaders["content-type"][0]
      : requestHeaders["content-type"];
    if (!contentType?.startsWith("application/json"))
      return response.status(415).json({ error: "Use application/json." });
    if (
      !request.body ||
      typeof request.body !== "object" ||
      JSON.stringify(request.body).length > 20000
    )
      return response.status(400).json({ error: "Invalid listing." });

    const body = request.body as Record<string, unknown>;
    const action = typeof body.action === "string" ? body.action : "";

    if (action === "media-token") {
      if (!dependencies.issueMediaToken)
        return response.status(503).json({
          error: "Media uploads are not connected on this deployment yet.",
        });
      const pathname =
        typeof body.pathname === "string" ? body.pathname.trim() : "";
      const contentType =
        typeof body.contentType === "string"
          ? (body.contentType as BusinessMediaType)
          : null;
      const size = typeof body.size === "number" ? body.size : 0;
      if (
        !contentType ||
        !BUSINESS_MEDIA_TYPES.includes(contentType) ||
        !validBusinessMediaPath(pathname, actor.userId)
      )
        return response
          .status(422)
          .json({ error: "Choose a valid photo or video." });
      const maximumSizeInBytes = businessMediaMaxBytes(contentType);
      if (!Number.isFinite(size) || size <= 0 || size > maximumSizeInBytes)
        return response.status(422).json({
          error: `That ${businessMediaKind(contentType)} is too large.`,
        });
      const clientToken = await dependencies.issueMediaToken({
        pathname,
        contentType,
        maximumSizeInBytes,
      });
      return response.status(200).json({
        upload: { clientToken, pathname, contentType, maximumSizeInBytes },
      });
    }

    if (action === "save") {
      const input = bodyInput(body);
      const errors = validateBusinessListing(input);
      if (
        !errors.media &&
        (input.media ?? []).some(
          (item) => !validBusinessMediaPath(item.pathname, actor.userId),
        )
      )
        errors.media = "One or more media items do not belong to this account.";
      if (Object.keys(errors).length)
        return response.status(422).json({
          error: "Check the listing details.",
          fields: errors,
        });
      const id = typeof body.id === "string" ? body.id : "";
      if (id) {
        const listing = await dependencies.repository.update(
          CLUB_ID,
          actor.userId,
          id,
          input,
        );
        if (listing) await notifySubmission(actor, listing, false);
        return listing
          ? response.status(200).json({ listing })
          : response.status(404).json({ error: "Business listing not found." });
      }
      try {
        const listing = await dependencies.repository.create(
          CLUB_ID,
          {
            id: actor.userId,
            email: actor.email,
            displayName: actor.displayName,
          },
          input,
        );
        await notifySubmission(actor, listing, true);
        return response.status(200).json({ listing });
      } catch (error) {
        if (
          error instanceof Error &&
          error.message === "business-listing-limit"
        )
          return response.status(422).json({
            error: "You can publish up to three business listings.",
          });
        throw error;
      }
    }

    if (action === "review") {
      if (!actor.reviewer)
        return response
          .status(403)
          .json({ error: "Business listings are for club officers." });
      const id = typeof body.id === "string" ? body.id : "";
      const status = typeof body.status === "string" ? body.status : "";
      const note = typeof body.note === "string" ? body.note.trim() : "";
      if (
        !id ||
        !REVIEW_STATUSES.has(
          status as "published" | "changes_requested" | "rejected",
        )
      )
        return response
          .status(400)
          .json({ error: "Choose a listing and review decision." });
      if (
        (status === "changes_requested" || status === "rejected") &&
        note.length < 10
      )
        return response.status(422).json({
          error: "Explain what needs to change before returning this listing.",
        });
      const listing = await dependencies.repository.review(
        CLUB_ID,
        id,
        status as "published" | "changes_requested" | "rejected",
        note,
        actor.email ?? actor.userId,
      );
      const notifications = listing
        ? await notifyDecision(actor, listing)
        : { attempted: 0, sent: 0, failed: 0 };
      return listing
        ? response.status(200).json({ listing, notifications })
        : response.status(404).json({ error: "Business listing not found." });
    }

    return response.status(400).json({ error: "Unknown action." });
  };
}
