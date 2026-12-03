// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { AdminBusinessListing } from "../../shared/member-businesses";
import { BusinessReviewView } from "./BusinessReview";

afterEach(cleanup);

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
  publishedAt: null,
  status: "pending",
  reviewNote: null,
  submittedAt: "2026-12-03T09:00:00.000Z",
  updatedAt: "2026-12-03T09:00:00.000Z",
  ownerName: "Business Owner",
  ownerEmail: "owner@example.com",
};

describe("business review queue", () => {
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
});
