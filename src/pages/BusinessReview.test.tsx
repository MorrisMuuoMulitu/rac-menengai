// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { AdminBusinessListing } from "../../shared/member-businesses";
import BusinessReviewPage, { BusinessReviewView } from "./BusinessReview";

const api = vi.hoisted(() => ({
  load: vi.fn(),
  review: vi.fn(),
  account: {
    ready: true,
    available: true,
    signedIn: true,
    id: "user_club_admin",
    name: "Club Admin",
    email: "admin@example.com",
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
  loadBusinessReviewQueue: api.load,
  reviewBusinessListing: api.review,
}));

afterEach(cleanup);
beforeEach(() => {
  api.load.mockReset();
  api.review.mockReset();
});

const listing: AdminBusinessListing = {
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
  media: [
    {
      kind: "image",
      url: "https://store.public.blob.vercel-storage.com/business-media/user_club_admin/shop.jpg",
      pathname: "business-media/user_club_admin/shop.jpg",
      contentType: "image/jpeg",
      alt: "Review media preview",
    },
  ],
  publishedAt: null,
  status: "pending",
  reviewNote: null,
  submittedAt: "2026-12-03T09:00:00.000Z",
  updatedAt: "2026-12-03T09:00:00.000Z",
  ownerName: "Business Owner",
  ownerEmail: "owner@example.com",
};

describe("business review queue", () => {
  it("shows the submitted media before a decision", () => {
    render(
      <BusinessReviewView
        listings={[listing]}
        busyId=""
        error=""
        onReview={vi.fn()}
      />,
    );
    expect(screen.getByAltText("Review media preview")).toBeTruthy();
  });

  it("requires an explanation before requesting changes", () => {
    const review = vi.fn();
    render(
      <BusinessReviewView
        listings={[listing]}
        busyId=""
        error=""
        onReview={review}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Request changes" }));
    expect(screen.getByRole("alert").textContent).toMatch(/explain/i);
    expect(review).not.toHaveBeenCalled();
  });

  it("approves a listing without a note", () => {
    const review = vi.fn();
    render(
      <BusinessReviewView
        listings={[listing]}
        busyId=""
        error=""
        onReview={review}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(review).toHaveBeenCalledWith("listing-1", "published", "");
  });

  it("rejects with the admin explanation", () => {
    const review = vi.fn();
    render(
      <BusinessReviewView
        listings={[listing]}
        busyId=""
        error=""
        onReview={review}
      />,
    );
    fireEvent.change(screen.getByLabelText("Review note"), {
      target: { value: "Please use the official business contact address." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Reject" }));
    expect(review).toHaveBeenCalledWith(
      "listing-1",
      "rejected",
      "Please use the official business contact address.",
    );
  });

  it("confirms an approval and the owner/admin email notification", async () => {
    api.load.mockResolvedValue({ listings: [listing], reviewer: true });
    api.review.mockResolvedValue({
      listing: { ...listing, status: "published" },
      notifications: { attempted: 2, sent: 2, failed: 0 },
    });
    render(
      <MemoryRouter>
        <BusinessReviewPage />
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Approve" }));

    expect(
      await screen.findByText(/Menengai Studio was approved and published/i),
    ).toBeTruthy();
    expect(screen.getByRole("status").textContent).toMatch(
      /Owner and admin notification emails sent/i,
    );
  });

  it("shows a visible error when the review queue cannot load", async () => {
    api.load.mockRejectedValue(new Error("offline"));
    render(
      <MemoryRouter>
        <BusinessReviewPage />
      </MemoryRouter>,
    );
    expect(
      await screen.findByText("We could not load the business review queue."),
    ).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "Back to the academy" })
        .getAttribute("href"),
    ).toBe("/membership/academy");
  });
});
