// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { PublicBusinessListing } from "../../shared/member-businesses";
import { BusinessesView } from "./Businesses";

afterEach(cleanup);

const listings: PublicBusinessListing[] = [
  {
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
  },
  {
    id: "listing-2",
    businessName: "Afya Wellness",
    category: "Health and wellness",
    tagline: "Community wellness and physiotherapy services.",
    description:
      "Afya Wellness provides accessible physiotherapy, workplace wellness and community health education.",
    services: "Physiotherapy, wellness workshops and health education.",
    location: "Nakuru County",
    website: null,
    email: "care@afya.example",
    phone: "+254 711 000 000",
    whatsapp: null,
    media: [],
    publishedAt: "2026-12-02T11:00:00.000Z",
  },
];

describe("public business directory", () => {
  function renderView(items: PublicBusinessListing[]) {
    return render(
      <MemoryRouter>
        <BusinessesView listings={items} loading={false} error="" />
      </MemoryRouter>,
    );
  }

  it("keeps the directory empty when no listing is published", () => {
    renderView([]);
    expect(screen.getByText(/no approved businesses yet/i)).toBeTruthy();
  });

  it("filters by category and searches business copy", () => {
    renderView(listings);
    fireEvent.change(screen.getByLabelText("Filter by category"), {
      target: { value: "Health and wellness" },
    });
    expect(screen.getByText("Afya Wellness")).toBeTruthy();
    expect(screen.queryByText("Menengai Studio")).toBeNull();

    fireEvent.change(screen.getByLabelText("Filter by category"), {
      target: { value: "All categories" },
    });
    fireEvent.change(screen.getByLabelText("Search businesses"), {
      target: { value: "video" },
    });
    expect(screen.getByText("Menengai Studio")).toBeTruthy();
    expect(screen.queryByText("Afya Wellness")).toBeNull();
  });

  it("renders direct client contact actions", () => {
    renderView(listings);
    const card = screen.getByText("Menengai Studio").closest("article")!;
    expect(
      within(card)
        .getByRole("link", { name: "Visit Menengai Studio website" })
        .getAttribute("href"),
    ).toBe("https://example.com");
    expect(
      within(card)
        .getByRole("link", { name: "Email Menengai Studio" })
        .getAttribute("href"),
    ).toBe("mailto:hello@example.com");
    expect(
      within(card)
        .getByRole("link", { name: "Call Menengai Studio" })
        .getAttribute("href"),
    ).toBe("tel:+254700000000");
    expect(
      within(card)
        .getByRole("link", { name: "Message Menengai Studio on WhatsApp" })
        .getAttribute("href"),
    ).toBe("https://wa.me/254700000000");
  });

  it("shows approved photos and videos in the business card", () => {
    renderView([
      {
        ...listings[0],
        media: [
          {
            kind: "image",
            url: "https://store.public.blob.vercel-storage.com/business-media/user_1/shop.jpg",
            pathname: "business-media/user_1/shop.jpg",
            contentType: "image/jpeg",
            alt: "The studio entrance",
          },
          {
            kind: "video",
            url: "https://store.public.blob.vercel-storage.com/business-media/user_1/showreel.mp4",
            pathname: "business-media/user_1/showreel.mp4",
            contentType: "video/mp4",
          },
        ],
      },
    ]);

    expect(screen.getByAltText("The studio entrance")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Show video 2 of 2" }));
    expect(screen.getByLabelText("Menengai Studio video 2")).toBeTruthy();
    expect(screen.getByText("Video 2 of 2")).toBeTruthy();
  });

  it("opens photos in a full-screen viewer with keyboard navigation", () => {
    renderView([
      {
        ...listings[0],
        media: [
          {
            kind: "image",
            url: "https://store.public.blob.vercel-storage.com/business-media/user_1/shop.jpg",
            pathname: "business-media/user_1/shop.jpg",
            contentType: "image/jpeg",
            alt: "The studio entrance",
          },
          {
            kind: "video",
            url: "https://store.public.blob.vercel-storage.com/business-media/user_1/showreel.mp4",
            pathname: "business-media/user_1/showreel.mp4",
            contentType: "video/mp4",
          },
        ],
      },
    ]);

    fireEvent.click(
      screen.getByRole("button", {
        name: "Open The studio entrance full screen",
      }),
    );
    const dialog = screen.getByRole("dialog", {
      name: "Menengai Studio media viewer",
    });
    expect(within(dialog).getByAltText("The studio entrance")).toBeTruthy();

    fireEvent.keyDown(document, { key: "ArrowRight" });
    expect(
      within(dialog).getByLabelText("Menengai Studio video 2"),
    ).toBeTruthy();

    fireEvent.click(
      within(dialog).getByRole("button", {
        name: "Close full-screen media",
      }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeps long business copy behind an optional full listing panel", () => {
    renderView([
      {
        ...listings[0],
        description:
          "Menengai Studio documents community projects, people and businesses with thoughtful photography and video across Nakuru and neighbouring counties. The studio works with community organisations, growing businesses and event teams on practical visual storytelling, from the first planning conversation through final delivery.",
        services:
          "Event photography, business portraits, video production, visual storytelling, editing, social media content",
      },
    ]);

    expect(screen.getByText("Read full listing")).toBeTruthy();
    expect(screen.getByText("+2 more")).toBeTruthy();
    expect(
      document.querySelector(".member-directory-description"),
    ).toBeTruthy();
  });
});
