// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { BusinessListing } from "../../shared/member-businesses";
import { MemberBusinessesView } from "./MemberBusinesses";

afterEach(cleanup);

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
});
