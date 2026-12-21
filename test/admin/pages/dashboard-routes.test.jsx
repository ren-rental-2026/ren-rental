/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import Dashboard from "../../../src/pages/admin/AdminDashboard";
import { localAdminContent } from "../../../src/data/admin/content/admin-content-bundle.js";
vi.mock("../../../src/pages/admin/reservations/Reservations", () => ({
  default: () => <p>Reservations list</p>,
}));
vi.mock("../../../src/pages/admin/billing/BillingHistory", () => ({
  default: () => <p>Billing history list</p>,
}));
vi.mock("../../../src/pages/admin/billing/BillIntake", () => ({
  default: ({ invoiceId, portalRoot }) => (
    <p>Billing {invoiceId || (portalRoot ? "ready" : "loading")}</p>
  ),
}));
vi.mock("../../../src/pages/admin/reservations/ReservationIntake", () => ({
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
  ["reservations", undefined, "Reservations list"],
  ["billing-history", undefined, "Billing history list"],
  ["bill-intake", "INV-1", "Billing INV-1"],
  ["bill-intake", undefined, "Billing ready"],
  ["reservation-intake", undefined, "Intake new"],
  ["reservation-intake", "REN-1", "Intake REN-1"],
])("loads %s (%s) and dismisses navigation", async (activePage, id, text) => {
  render(
    <Dashboard
      activePage={activePage}
      reservationId={id}
      invoiceId={activePage === "bill-intake" ? id : undefined}
      invoiceReservationId={activePage === "bill-intake" ? id : undefined}
      onNavigate={vi.fn()}
    />,
  );
  expect(
    activePage === "finance"
      ? await screen.findByRole("heading", { name: text })
      : await screen.findByText(text),
  ).toBeInTheDocument();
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
it("loads the vehicle intake from the admin shell", async () => {
  render(
    <Dashboard
      activePage="vehicle-intake"
      vehicleId="vehicle-1"
      onNavigate={vi.fn()}
    />,
  );
  await screen.findByRole("button", { name: "Open navigation" });
  expect(
    await screen.findByRole("heading", { name: "Edit Vehicle" }),
  ).toBeInTheDocument();
});
it("loads a new vehicle from the admin shell", async () => {
  render(<Dashboard activePage="vehicle-intake" onNavigate={vi.fn()} />);
  expect(
    await screen.findByRole("heading", { name: "Add New Vehicle" }),
  ).toBeInTheDocument();
});
