/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import Dashboard from "../../../src/pages/admin/admin-dashboard";
import { localAdminContent } from "../../../src/data/admin-content/admin-content-bundle.js";
vi.mock("../../../src/pages/admin-records/all-reservation", () => ({
  default: () => <p>Reservations list</p>,
}));
vi.mock("../../../src/pages/admin-records/billing-history", () => ({
  default: ({ initialReservationId }) => (
    <p>Receipt {initialReservationId || "list"}</p>
  ),
}));
vi.mock("../../../src/pages/billing/billing", () => ({
  default: ({ portalRoot }) => (
    <p>Billing {portalRoot ? "ready" : "loading"}</p>
  ),
}));
vi.mock("../../../src/pages/reservations/reservations", () => ({
  default: ({ reservationId }) => <p>Intake {reservationId || "new"}</p>,
}));
beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(Response.json({ data: localAdminContent })),
  );
});
it.each([
  ["finance", undefined, "Finance"],
  ["all-reservations", undefined, "Reservations list"],
  ["billing-history", undefined, "Receipt list"],
  ["billing-history", "REN-1", "Receipt REN-1"],
  ["billing", undefined, "Billing ready"],
  ["reservations", undefined, "Intake new"],
  ["reservations", "REN-1", "Intake REN-1"],
])("loads %s (%s) and dismisses navigation", async (activePage, id, text) => {
  render(
    <Dashboard
      activePage={activePage}
      reservationId={id}
      invoiceReservationId={id}
      onNavigate={vi.fn()}
    />,
  );
  expect(await screen.findByText(text)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
  fireEvent.keyDown(document.querySelector(".billing-page"), { key: "Tab" });
  expect(
    screen.getAllByRole("button", { name: "Close navigation" }),
  ).toHaveLength(2);
  fireEvent.keyDown(document.querySelector(".billing-page"), { key: "Escape" });
  expect(
    screen.getByRole("button", { name: "Open navigation" }),
  ).toBeInTheDocument();
});
