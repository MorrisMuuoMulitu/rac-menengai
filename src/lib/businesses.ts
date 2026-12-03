import type {
  AdminBusinessListing,
  BusinessListing,
  BusinessListingInput,
  PublicBusinessListing,
} from "../../shared/member-businesses";

interface ListResponse<T> {
  signedIn: boolean;
  reviewer: boolean;
  listings: T[];
}

export class BusinessError extends Error {
  readonly status: number;
  readonly fields?: Record<string, string>;

  constructor(
    message: string,
    status: number,
    fields?: Record<string, string>,
  ) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

async function request<T>(
  path: string,
  init: RequestInit,
  token: string | null,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init.headers ?? {}),
      },
    });
  } catch {
    throw new BusinessError(
      "We could not reach the club’s business directory.",
      0,
    );
  }
  const body = (await response.json().catch(() => null)) as {
    error?: string;
    fields?: Record<string, string>;
  } | null;
  if (!response.ok)
    throw new BusinessError(
      body?.error ?? "That did not go through. Please try again.",
      response.status,
      body?.fields,
    );
  return body as T;
}

export function loadPublicBusinesses() {
  return request<ListResponse<PublicBusinessListing>>(
    "/api/businesses",
    { method: "GET" },
    null,
  );
}

export function loadMyBusinesses(token: string | null) {
  return request<ListResponse<BusinessListing>>(
    "/api/businesses?mine=1",
    { method: "GET" },
    token,
  );
}

export function loadBusinessReviewQueue(token: string | null) {
  return request<ListResponse<AdminBusinessListing>>(
    "/api/businesses?review=1",
    { method: "GET" },
    token,
  );
}

export function saveBusinessListing(
  token: string | null,
  id: string | null,
  input: BusinessListingInput,
) {
  return request<{ listing: BusinessListing }>(
    "/api/businesses",
    {
      method: "POST",
      body: JSON.stringify({ action: "save", id: id ?? undefined, ...input }),
    },
    token,
  );
}

export function reviewBusinessListing(
  token: string | null,
  id: string,
  status: "published" | "changes_requested" | "rejected",
  note: string,
) {
  return request<{ listing: BusinessListing }>(
    "/api/businesses",
    {
      method: "POST",
      body: JSON.stringify({ action: "review", id, status, note }),
    },
    token,
  );
}
