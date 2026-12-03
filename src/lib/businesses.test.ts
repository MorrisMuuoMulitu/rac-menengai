import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { uploadBusinessMedia } from "./businesses";

const blob = vi.hoisted(() => ({ put: vi.fn() }));

vi.mock("@vercel/blob/client", () => ({ put: blob.put }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

beforeEach(() => {
  blob.put.mockReset();
});

describe("business media upload", () => {
  it("gets an owner-scoped token and uploads directly to public Blob storage", async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        upload: {
          clientToken: "vercel_blob_client_test",
          pathname:
            "business-media/user_123/3f4f19a7-4db8-4be0-a2a8-68e215710001.png",
          contentType: "image/png",
          maximumSizeInBytes: 12 * 1024 * 1024,
        },
      }),
    });
    vi.stubGlobal("fetch", fetcher);
    blob.put.mockResolvedValue({
      url: "https://store.public.blob.vercel-storage.com/business-media/user_123/3f4f19a7-4db8-4be0-a2a8-68e215710001.png",
      pathname:
        "business-media/user_123/3f4f19a7-4db8-4be0-a2a8-68e215710001.png",
    });
    vi.spyOn(crypto, "randomUUID").mockReturnValue(
      "3f4f19a7-4db8-4be0-a2a8-68e215710001",
    );

    const file = new File(["shop"], "shop.png", { type: "" });
    const progress = vi.fn();
    const uploaded = await uploadBusinessMedia(
      "clerk-token",
      "user_123",
      file,
      progress,
    );

    expect(fetcher).toHaveBeenCalledWith(
      "/api/businesses",
      expect.objectContaining({
        method: "POST",
        credentials: "same-origin",
        headers: expect.objectContaining({
          Authorization: "Bearer clerk-token",
        }),
      }),
    );
    const request = JSON.parse(fetcher.mock.calls[0][1].body);
    expect(request).toMatchObject({
      action: "media-token",
      contentType: "image/png",
      size: 4,
    });
    expect(request.pathname).toMatch(
      /^business-media\/user_123\/3f4f19a7-4db8-4be0-a2a8-68e215710001\.png$/,
    );
    expect(blob.put).toHaveBeenCalledWith(
      request.pathname,
      file,
      expect.objectContaining({
        access: "public",
        token: "vercel_blob_client_test",
        contentType: "image/png",
      }),
    );
    expect(uploaded).toMatchObject({
      kind: "image",
      contentType: "image/png",
      alt: "shop",
    });
  });

  it("rejects oversized video before requesting an upload token", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const file = new File([new Uint8Array(101 * 1024 * 1024)], "showreel.mp4", {
      type: "video/mp4",
    });

    await expect(
      uploadBusinessMedia("clerk-token", "user_123", file),
    ).rejects.toThrow("Videos must be 100 MB or smaller.");
    expect(fetcher).not.toHaveBeenCalled();
  });
});
