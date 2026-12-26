/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { expect, it } from "vitest";
import {
  ADMIN_PATHS,
  canonicalizeAdminPath,
  getInvoiceReference,
  getAdminRoute,
} from "../../../src/pages/admin/admin-routes.js";

it.each([
  ["INV-1", "INV-1"],
  [{ reference: "INV-2", invoiceId: "INV-ignored", id: "id-ignored" }, "INV-2"],
  [{ invoiceId: "INV-3", id: "id-ignored" }, "INV-3"],
  [{ id: "INV-4" }, "INV-4"],
  [null, ""],
  [undefined, ""],
  [[], ""],
  [{}, ""],
])("extracts invoice reference from %o", (invoice, expected) => {
  expect(getInvoiceReference(invoice)).toBe(expected);
});

it.each([
  ["/admin/reservations/edit/REN-1", "/admin/reservations/REN-1/edit"],
  [
    "/admin/billing-history/reservation/REN-1",
    "/admin/invoices/reservation/REN-1",
  ],
  ["/admin/all-reservations", ADMIN_PATHS.reservations],
  ["/admin/billing-history", ADMIN_PATHS.invoices],
  ["/admin/billing", ADMIN_PATHS.newInvoice],
  ["/admin/setting", ADMIN_PATHS.settings],
  ["/admin/unknown", "/admin/unknown"],
])("canonicalizes %s", (path, expected) => {
  expect(canonicalizeAdminPath(path)).toBe(expected);
});

it.each([
  [
    "/admin/reservations/REN-1/edit",
    { page: "reservation-intake", reservationId: "REN-1" },
  ],
  [
    "/admin/invoices/reservation/REN-1",
    { page: "bill-intake", invoiceReservationId: "REN-1" },
  ],
  ["/admin/invoices/INV-1", { page: "bill-intake", invoiceId: "INV-1" }],
  [
    "/admin/reservations/REN-1",
    { page: "reservations", reservationPreviewId: "REN-1" },
  ],
  ["/admin/invoices/", { invalid: true }],
  ["/admin/invoices/new", { invalid: true }],
  ["/admin/invoices/nested/id", { invalid: true }],
  ["/admin/reservations/", { invalid: true }],
  ["/admin/reservations/new", { invalid: true }],
  ["/admin/reservations/REN-1/edit/extra", { invalid: true }],
])("resolves route %s", (path, expected) => {
  expect(getAdminRoute(path, {})).toEqual(expected);
});

it("uses the route map for a regular admin page", () => {
  expect(
    getAdminRoute(ADMIN_PATHS.finance, { [ADMIN_PATHS.finance]: "finance" }),
  ).toEqual({ page: "finance" });
});

it("rejects malformed identifiers and handles non-admin routes", () => {
  expect(getAdminRoute("/admin/reservations/REN%201/edit", {})).toEqual({
    invalid: true,
  });
  expect(getAdminRoute("/admin/invoices/%ZZ", {})).toEqual({ invalid: true });
  expect(getAdminRoute("/", {})).toEqual({});
});

it("builds encoded vehicle and invoice paths and resolves vehicle editing", async () => {
  const { getVehicleEditPath, getInvoicePath } =
    await import("../../../src/pages/admin/admin-routes.js");
  expect(getVehicleEditPath("TN-123")).toBe("/admin/vehicles/TN-123/edit");
  expect(getInvoicePath("INV-1")).toBe("/admin/invoices/INV-1");
  expect(getAdminRoute(getVehicleEditPath("TN-123"), {})).toEqual({
    page: "vehicle-intake",
    vehicleId: "TN-123",
  });
});

it("propagates unexpected route parsing errors", () => {
  expect(() => getAdminRoute(null, {})).toThrow(TypeError);
});
