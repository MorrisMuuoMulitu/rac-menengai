import { describe, it, expect } from "vitest";
import { PUBLIC_EVENTS, PUBLIC_ACCOUNTS } from "../content";
import {
  DISTRICT,
  LEADERS,
  MEMBERSHIP,
  PARTNERS,
  contactConfig,
} from "../data";
describe("public content boundaries", () => {
  it("requires approval for event publication", () => {
    expect(
      PUBLIC_EVENTS.every(
        (e) => e.approval && e.publicationStatus === "published",
      ),
    ).toBe(true);
  });
  it("hides unresolved social destinations", () => {
    expect(PUBLIC_ACCOUNTS.map((a) => a.platform)).toEqual([
      "Instagram",
      "Facebook",
    ]);
  });
  it("uses 18+ eligibility and avoids an unconfirmed induction mandate", () => {
    expect(MEMBERSHIP.whoCanJoin).toContain("18 and over");
  });
  it("publishes the club's confirmed direct contact details", () => {
    expect(contactConfig.email).toBe("menengairc@gmail.com");
    expect(contactConfig.phones).toEqual([
      "+254 718 220049",
      "+254 710 733421",
    ]);
    expect(contactConfig.whatsapp).toBe("+254 705 329 860");
  });
  it("publishes My Rotary and the confirmed service directors", () => {
    expect(DISTRICT.links).toContainEqual({
      label: "My Rotary member portal",
      href: "https://my.rotary.org/",
    });
    expect(LEADERS).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: "Eliah Kinyanjui",
          portfolio: "Professional Leadership & Development",
          photo: "/images/leadership/eliah-kinyanjui",
          group: "service",
        }),
        expect.objectContaining({
          name: "Hannah Maina",
          portfolio: "Diversity, Equity & Inclusion (DEI)",
          photo: "/images/leadership/hannah-maina",
          group: "service",
        }),
        expect.objectContaining({
          name: "Morris Mulitu",
          portfolio: "Membership",
          photo: "/images/leadership/morris-mulitu",
          whatsapp: "+254705329860",
          group: "service",
        }),
      ]),
    );
  });
  it("publishes Joab Okello as an honorary member with his supplied profile", () => {
    expect(LEADERS).toContainEqual(
      expect.objectContaining({
        name: "Joab Okello",
        portfolio: "Honorary Member (Country Chair D9215)",
        kind: "honorary",
        slug: "joab-okello",
        photo: "/images/leadership/joab-okello",
        photoAlt: "Joab Okello - Honorary Member, Rotaract Club of Menengai",
        highlights: [
          "Founder & CEO, Inua Development SACCO",
          "Co-Founder, Ubunifu Learning Hub & Sports Academy",
          "Vice-Chairperson, KNCCI Nakuru Chapter",
          "Pioneer Country Chair (Kenya), Rotary International District 9215",
        ],
      }),
    );
  });
  it("publishes the medical outreach as completed with its supplied measures", () => {
    const medicalCamp = PUBLIC_EVENTS.find(
      (event) => event.slug === "medical-camp-2026",
    );
    expect(medicalCamp?.status).toBe("completed");
    expect(medicalCamp?.partners).toHaveLength(18);
    expect(
      medicalCamp?.impact?.map(({ value, label }) => [value, label]),
    ).toEqual([
      ["320", "People served"],
      ["15", "Blood donations"],
      ["18", "Cervical cancer screenings"],
      ["18", "Partner organisations"],
      ["70+", "Volunteers"],
    ]);
    expect(medicalCamp?.video?.src).toBe(
      "/videos/President-Wajiku-Medical-Camp.mp4",
    );
    expect(medicalCamp?.images).toHaveLength(12);
    expect(medicalCamp?.image).toBe(
      "/images/events/medical-camp-2026/medical-camp-2026-consultation-table.webp",
    );
    expect(medicalCamp?.report?.href).toBe(
      "/reports/rac-menengai-free-medical-outreach-partners-report-2026.pdf",
    );
    for (const name of medicalCamp?.partners ?? []) {
      expect(
        PARTNERS.find((partner) => partner.name === name),
        `${name} is missing from the site-wide partner list`,
      ).toBeTruthy();
    }
  });
  it("publishes the District 9215 Foundation Dinner with its supplied photographs", () => {
    const dinner = PUBLIC_EVENTS.find(
      (event) => event.slug === "district-9215-foundation-dinner-2026",
    );
    expect(dinner?.status).toBe("completed");
    expect(dinner?.date).toBe("2026-11-21");
    expect(dinner?.location).toBe("Trademark Hotel, Nairobi, Kenya");
    expect(dinner?.images).toHaveLength(9);
    expect(dinner?.giving?.amount).toBe("$100");
    expect(dinner?.giving?.recognition).toBe("Sustaining Member");
    expect(dinner?.giving?.pledgeUrl).toBe("https://trfpledge.rotary9215.org/");
    expect(dinner?.giving?.pledgeNote).toContain("30 seconds");
    expect(dinner?.giving?.donateNote).toContain("My Rotary");
    expect(dinner?.giving?.challenge).toBe(
      "Every pledge and donation helps Menengai create lasting impact through The Rotary Foundation.",
    );
    expect(dinner?.giving?.donateUrl).toBe("https://my.rotary.org/en/donate");
    expect(dinner?.giving?.poster.src).toBe(
      "/images/events/district-9215-foundation-dinner-2026/foundation-dinner-2026-trf-sustaining-member.webp",
    );
    expect(dinner?.story?.join(" ")).toContain(
      "pinned by the District Governor for being a sustainable member",
    );
    expect(dinner?.sourceUrl).toBe(
      "https://rotary9215.org/page/trf-dinner-2026",
    );
  });
});
