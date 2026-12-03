export const CLERK_PUBLISHABLE_KEY = String(
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY ?? "",
).trim();

export const PRODUCTION_KEY_ON_LOCAL =
  CLERK_PUBLISHABLE_KEY.startsWith("pk_live_") &&
  typeof window !== "undefined" &&
  ["localhost", "127.0.0.1", "::1"].includes(window.location.hostname);

export const CLERK_AVAILABLE_HERE =
  Boolean(CLERK_PUBLISHABLE_KEY) && !PRODUCTION_KEY_ON_LOCAL;
