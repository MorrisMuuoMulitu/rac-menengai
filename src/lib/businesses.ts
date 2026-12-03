import type {
  AdminBusinessListing,
  BusinessListing,
  BusinessListingInput,
  BusinessMediaItem,
  BusinessMediaType,
  PublicBusinessListing,
} from "../../shared/member-businesses";
import {
  BUSINESS_LISTING_LIMITS,
  BUSINESS_MEDIA_TYPES,
  businessMediaKind,
  businessMediaMaxBytes,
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
  return request<{
    listing: BusinessListing;
    notifications: { attempted: number; sent: number; failed: number };
  }>(
    "/api/businesses",
    {
      method: "POST",
      body: JSON.stringify({ action: "review", id, status, note }),
    },
    token,
  );
}

function mediaTypeForFile(file: File): BusinessMediaType | null {
  if (BUSINESS_MEDIA_TYPES.includes(file.type as BusinessMediaType))
    return file.type as BusinessMediaType;
  const inferred: Record<string, BusinessMediaType> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    avif: "image/avif",
    mp4: "video/mp4",
    webm: "video/webm",
    mov: "video/quicktime",
  };
  return inferred[file.name.split(".").pop()?.toLowerCase() ?? ""] ?? null;
}

export async function uploadBusinessMedia(
  token: string | null,
  userId: string,
  file: File,
  onProgress?: (percentage: number) => void,
): Promise<BusinessMediaItem> {
  if (!token) throw new BusinessError("Sign in again to upload media.", 401);
  const contentType = mediaTypeForFile(file);
  const kind = contentType ? businessMediaKind(contentType) : null;
  if (!contentType || !kind)
    throw new BusinessError(
      "Use a JPG, PNG, WebP, AVIF, MP4, WebM or MOV file.",
      422,
    );
  if (file.size > businessMediaMaxBytes(contentType))
    throw new BusinessError(
      `${kind === "video" ? "Videos" : "Photos"} must be ${Math.round(
        businessMediaMaxBytes(contentType) / 1024 / 1024,
      )} MB or smaller.`,
      422,
    );
  const extension =
    {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "image/avif": "avif",
      "video/mp4": "mp4",
      "video/webm": "webm",
      "video/quicktime": "mov",
    }[contentType] ?? "bin";
  const pathname = `business-media/${userId}/${crypto.randomUUID()}.${extension}`;
  const { upload } = await request<{
    upload: {
      clientToken: string;
      pathname: string;
      contentType: BusinessMediaType;
      maximumSizeInBytes: number;
    };
  }>(
    "/api/businesses",
    {
      method: "POST",
      body: JSON.stringify({
        action: "media-token",
        pathname,
        contentType,
        size: file.size,
      }),
    },
    token,
  );
  const { put } = await import("@vercel/blob/client");
  const result = await put(upload.pathname, file, {
    access: "public",
    token: upload.clientToken,
    contentType,
    multipart: file.size > 4_500_000,
    onUploadProgress: ({ percentage }) => onProgress?.(percentage),
  });
  return {
    kind,
    url: result.url,
    pathname: result.pathname,
    contentType,
    alt: file.name
      .replace(/\.[^.]+$/, "")
      .slice(0, BUSINESS_LISTING_LIMITS.mediaAlt),
  };
}
