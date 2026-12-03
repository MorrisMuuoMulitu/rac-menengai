// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type {
  BusinessListing,
  BusinessMediaItem,
} from "../../shared/member-businesses";
import MemberBusinessesPage, { MemberBusinessesView } from "./MemberBusinesses";

const api = vi.hoisted(() => ({
  load: vi.fn(),
  save: vi.fn(),
  account: {
    ready: true,
    available: true,
    signedIn: true,
    id: "user_business_owner",
    name: "Business Owner",
    email: "owner@example.com",
    token: async () => "isolated-test-token",
    signOut: null,
  },
}));

vi.mock("../academy/account", () => ({ useAccount: () => api.account }));
vi.mock("../lib/businesses", () => ({
  BusinessError: class BusinessError extends Error {
    status: number;
    constructor(message: string, status: number) {
      super(message);
      this.status = status;
    }
  },
  loadMyBusinesses: api.load,
  saveBusinessListing: api.save,
}));

afterEach(cleanup);
beforeEach(() => {
  api.load.mockReset();
  api.save.mockReset();
});

const published: BusinessListing = {
  id: "listing-1",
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
  media: [],
  publishedAt: "2026-12-03T11:00:00.000Z",
  status: "published",
  reviewNote: null,
  submittedAt: "2026-12-03T09:00:00.000Z",
  updatedAt: "2026-12-03T11:00:00.000Z",
};

describe("member business dashboard", () => {
  it("warns that editing a published listing returns it to review", () => {
    render(
      <MemberBusinessesView
        listings={[published]}
        busy={false}
        error=""
        onSave={vi.fn()}
      />,
    );
    expect(screen.getByText("Published")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByText(/returns to admin review/i)).toBeTruthy();
    expect(
      screen.getByRole("checkbox", {
        name: /club may publish these business contact details/i,
      }),
    ).toBeTruthy();
  });

  it("shows private admin feedback to the owner", () => {
    render(
      <MemberBusinessesView
        listings={[
          {
            ...published,
            status: "changes_requested",
            reviewNote: "Please explain the services more clearly.",
            publishedAt: null,
          },
        ]}
        busy={false}
        error=""
        onSave={vi.fn()}
      />,
    );
    expect(screen.getByText("Changes requested")).toBeTruthy();
    expect(
      screen.getByText("Please explain the services more clearly."),
    ).toBeTruthy();
  });

  it("offers camera capture and uploads photos into the listing preview", async () => {
    const uploaded: BusinessMediaItem = {
      kind: "image",
      url: "https://store.public.blob.vercel-storage.com/business-media/user_business_owner/photo.jpg",
      pathname: "business-media/user_business_owner/photo.jpg",
      contentType: "image/jpeg",
      alt: "Shop front",
    };
    const onUploadMedia = vi.fn(
      async (
        _file: File,
        onProgress: (percentage: number) => void,
      ): Promise<BusinessMediaItem> => {
        onProgress(55);
        return uploaded;
      },
    );
    render(
      <MemberBusinessesView
        listings={[]}
        busy={false}
        error=""
        onSave={vi.fn()}
        onUploadMedia={onUploadMedia}
      />,
    );

    expect(
      screen
        .getByLabelText("Capture a photo with camera")
        .getAttribute("capture"),
    ).toBe("environment");
    const file = new File(["photo"], "shop.jpg", { type: "image/jpeg" });
    fireEvent.change(
      screen.getByLabelText("Choose photos or videos from device"),
      {
        target: { files: [file] },
      },
    );

    await waitFor(() =>
      expect(onUploadMedia).toHaveBeenCalledWith(file, expect.any(Function)),
    );
    expect(await screen.findByText("Lead media")).toBeTruthy();
    expect(screen.getByAltText("Shop front")).toBeTruthy();
  });

  it("keeps the member's form open when a save fails", async () => {
    const onSave = vi.fn().mockRejectedValue(new Error("save failed"));
    render(
      <MemberBusinessesView
        listings={[published]}
        busy={false}
        error=""
        onSave={onSave}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByLabelText("Business name"), {
      target: { value: "Menengai Studio Updated" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Save and send for review" }),
    );
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(
      (screen.getByLabelText("Business name") as HTMLInputElement).value,
    ).toBe("Menengai Studio Updated");
  });

  it("confirms immediately when edited details are sent back for review", async () => {
    const onSave = vi.fn().mockResolvedValue(true);
    render(
      <MemberBusinessesView
        listings={[published]}
        busy={false}
        error=""
        onSave={onSave}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Save and send for review" }),
    );

    expect(
      await screen.findByText(/Changes submitted for review/i),
    ).toBeTruthy();
    expect(screen.getByRole("status").textContent).toMatch(/email you/i);
  });

  it("confirms a new listing is submitted for review", async () => {
    const onSave = vi.fn().mockResolvedValue(true);
    render(
      <MemberBusinessesView
        listings={[]}
        busy={false}
        error=""
        onSave={onSave}
      />,
    );
    fireEvent.change(screen.getByLabelText("Business name"), {
      target: { value: "Menengai Studio" },
    });
    fireEvent.change(screen.getByLabelText("Short tagline"), {
      target: { value: "Photography and visual storytelling in Nakuru." },
    });
    fireEvent.change(screen.getByLabelText("What the business does"), {
      target: {
        value:
          "Menengai Studio documents community projects, people and businesses with thoughtful photography and video.",
      },
    });
    fireEvent.change(screen.getByLabelText("Services offered"), {
      target: {
        value:
          "Event photography, business portraits, video production and visual storytelling.",
      },
    });
    fireEvent.change(screen.getByLabelText("Location or service area"), {
      target: { value: "Nakuru, Kenya" },
    });
    fireEvent.change(screen.getByLabelText("Public business email"), {
      target: { value: "hello@example.com" },
    });
    fireEvent.click(
      screen.getByRole("checkbox", {
        name: /club may publish these business contact details/i,
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Submit for review" }));

    expect(
      await screen.findByText(/Listing submitted\. It is now with the club/i),
    ).toBeTruthy();
  });

  it("shows a visible error when the member's listings cannot load", async () => {
    api.load.mockRejectedValue(new Error("offline"));
    render(
      <MemoryRouter>
        <MemberBusinessesPage />
      </MemoryRouter>,
    );
    expect(
      await screen.findByText("We could not load your business listings."),
    ).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "Back to the business directory" })
        .getAttribute("href"),
    ).toBe("/businesses");
    expect(screen.queryByText(/Back to the academy/i)).toBeNull();
  });
});
