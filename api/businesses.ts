declare const process: { env: Record<string, string | undefined> };

import { createActorResolver } from "../server/academy-auth.js";
import { generateClientTokenFromReadWriteToken } from "@vercel/blob/client";
import {
  createPostgresBusinessRepository,
  type BusinessRepository,
} from "../server/business-db.js";
import { createBusinessHandler } from "../server/businesses.js";
import { createResendEmailSender } from "../server/email.js";

let repository: BusinessRepository | null = null;
let handler: ReturnType<typeof createBusinessHandler> | null = null;
let blocked: string | null = null;

function build() {
  if (blocked) return null;
  if (handler) return handler;
  const connectionString =
    process.env.DATABASE_URL ?? process.env.DATABASE_URL_UNPOOLED;
  if (!connectionString) {
    blocked = "The member business directory is not connected yet.";
    return null;
  }
  if (!repository)
    repository = createPostgresBusinessRepository(connectionString);
  handler = createBusinessHandler(process.env, {
    repository,
    resolveActor: createActorResolver(process.env),
    sendEmail: createResendEmailSender(process.env),
    issueMediaToken: process.env.BLOB_READ_WRITE_TOKEN
      ? (input) =>
          generateClientTokenFromReadWriteToken({
            token: process.env.BLOB_READ_WRITE_TOKEN!,
            ...input,
            allowedContentTypes: [input.contentType],
            addRandomSuffix: true,
            allowOverwrite: false,
            cacheControlMaxAge: 31_536_000,
          })
      : undefined,
  });
  return handler;
}

export default async function businesses(req: unknown, res: unknown) {
  const handler = build();
  const response = res as {
    status(code: number): { json(body: unknown): void };
    setHeader(key: string, value: string): void;
  };
  if (!handler) {
    response.setHeader("Cache-Control", "private, no-store");
    return response
      .status(503)
      .json({ error: blocked, signedIn: false, reviewer: false });
  }
  return handler(
    req as Parameters<typeof handler>[0],
    res as Parameters<typeof handler>[1],
  );
}
