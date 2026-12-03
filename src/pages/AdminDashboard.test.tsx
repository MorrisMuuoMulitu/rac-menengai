// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AdminDashboardView } from "./AdminDashboard";

afterEach(cleanup);

describe("club admin dashboard", () => {
  it("exposes every admin function in one navigation", () => {
    render(
      <MemoryRouter>
        <AdminDashboardView section="applications">
          <p>Applications content</p>
        </AdminDashboardView>
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("link", { name: "Applications" }).getAttribute("href"),
    ).toBe("/membership/admin?section=applications");
    expect(
      screen.getByRole("link", { name: "Learners" }).getAttribute("href"),
    ).toBe("/membership/admin?section=learners");
    expect(
      screen.getByRole("link", { name: "Enquiries" }).getAttribute("href"),
    ).toBe("/membership/admin?section=enquiries");
    expect(
      screen.getByRole("link", { name: "Businesses" }).getAttribute("href"),
    ).toBe("/membership/admin?section=businesses");
    expect(
      screen
        .getByRole("link", { name: "Applications" })
        .getAttribute("aria-current"),
    ).toBe("page");
    expect(screen.getByText("Applications content")).toBeTruthy();
  });
});
