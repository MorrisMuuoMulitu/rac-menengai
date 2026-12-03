import type { Actor, ActorResolver, AuthRequest } from "./academy-auth.js";
import type { BusinessRepository } from "./business-db.js";
import {
  validateBusinessListing,
  type BusinessListingInput,
} from "../shared/member-businesses.js";

interface Response {
  status(code: number): Response;
  json(body: unknown): void;
  setHeader(key: string, value: string): void;
}

interface Dependencies {
  repository: BusinessRepository;
  resolveActor: ActorResolver;
}

const CLUB_ID = "menengai";
const REVIEW_STATUSES = new Set([
  "published",
  "changes_requested",
  "rejected",
] as const);

function bodyInput(body: Record<string, unknown>): BusinessListingInput {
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
  };
}

export function createBusinessHandler(
  _env: Record<string, string | undefined>,
  dependencies: Dependencies,
) {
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

    if (action === "save") {
      const input = bodyInput(body);
      const errors = validateBusinessListing(input);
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
      return listing
        ? response.status(200).json({ listing })
        : response.status(404).json({ error: "Business listing not found." });
    }

    return response.status(400).json({ error: "Unknown action." });
  };
}
