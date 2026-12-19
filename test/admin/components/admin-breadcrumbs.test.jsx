/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import AdminBreadcrumbs from "../../../src/pages/admin/layout/AdminBreadcrumbs.jsx";
import { AdminContentContext } from "../../../src/pages/admin/shared/admin-content-context.js";
import { localAdminContent } from "../../../src/data/admin/content/admin-content-bundle.js";

it("uses distinct reservation and billing history breadcrumbs", () => {
  render(
    <AdminContentContext.Provider value={localAdminContent.content}>
      <AdminBreadcrumbs trail="reservationHistory" />
      <AdminBreadcrumbs trail="billingHistory" />
    </AdminContentContext.Provider>,
  );
  const trails = screen.getAllByRole("navigation");
  expect(trails[0]).toHaveTextContent("Admin/Reservations/Reservation History");
  expect(trails[1]).toHaveTextContent("Admin/Billing/Billing History");
});

it("renders a single current breadcrumb without a separator", () => {
  const content = {
    navigation: {
      breadcrumbLabel: "Admin breadcrumb",
      breadcrumbTrails: { one: ["finance"] },
      labels: {},
    },
    navigationItems: [{ id: "finance", label: "Finance" }],
  };
  render(
    <AdminContentContext.Provider value={content}>
      <AdminBreadcrumbs trail="one" />
    </AdminContentContext.Provider>,
  );
  const breadcrumb = screen.getByRole("navigation", {
    name: "Admin breadcrumb",
  });
  expect(breadcrumb).toHaveTextContent("Finance");
  expect(breadcrumb.querySelector("[aria-hidden='true']")).toBeNull();
});

it("renders no items for an unknown breadcrumb trail", () => {
  const content = {
    navigation: {
      breadcrumbLabel: "Admin breadcrumb",
      breadcrumbTrails: {},
      labels: {},
    },
    navigationItems: [],
  };
  render(
    <AdminContentContext.Provider value={content}>
      <AdminBreadcrumbs trail="missing" />
    </AdminContentContext.Provider>,
  );
  expect(
    screen.getByRole("navigation", { name: "Admin breadcrumb" }),
  ).toBeEmptyDOMElement();
});

it("uses the default dashboard trail when it is missing", () => {
  const content = {
    navigation: {
      breadcrumbLabel: "Admin breadcrumb",
      breadcrumbTrails: {},
      labels: { admin: "Admin", dashboard: "Dashboard" },
    },
    navigationItems: [],
  };
  render(
    <AdminContentContext.Provider value={content}>
      <AdminBreadcrumbs trail="dashboard" />
    </AdminContentContext.Provider>,
  );
  expect(screen.getByRole("navigation")).toHaveTextContent("Admin/Dashboard");
});
