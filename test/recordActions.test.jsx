/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AllReservations from "../src/pages/admin-records/all-reservation";
import BillingHistory from "../src/pages/admin-records/billing-history";
import billing from "../src/data/billing-history-data.json";
import reservationUi from "../src/data/admin-content/all-reservation-ui.json";
import billingUi from "../src/data/admin-content/billing-history-ui.json";
import { createAdminRecordsResponse } from "./adminRecordsApiMock.js";

beforeEach(() => {
  vi.stubEnv("DEV", false);
  localStorage.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url) => createAdminRecordsResponse(url)),
  );
  vi.spyOn(window, "print").mockImplementation(() => {});
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  URL.createObjectURL = vi.fn(() => "blob:export");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  localStorage.clear();
});
const click = (name) => fireEvent.click(screen.getByRole("button", { name }));
const search = (value) =>
  fireEvent.change(screen.getByPlaceholderText(/Filter by/), {
    target: { value },
  });

it("filters reservations, sorts across pages, exports the filtered list and cancels a reservation", async () => {
  const navigate = vi.fn();
  render(<AllReservations onNavigate={navigate} />);
  await screen.findByRole("heading", { name: "All Reservations" });
  click(/Completed \(/);
  expect(document.querySelectorAll("tbody tr").length).toBe(5);
  const receipt = screen.getAllByRole("button", { name: /receipt/i })[0];
  fireEvent.click(receipt);
  expect(navigate).toHaveBeenCalledWith(
    expect.stringContaining("/admin/billing-history/reservation/"),
  );
  click(/All \(/);
  click(/Sort reservations/);
  fireEvent.click(screen.getByRole("option", { name: /Departure/ }));
  const firstDate = document.querySelector(
    "tbody tr td[data-label='Departure']",
  ).textContent;
  expect(firstDate).toMatch(/2025/);
  click(/Sort reservations/);
  fireEvent.click(screen.getByRole("option", { name: /Amount/ }));
  const amounts = [
    ...document.querySelectorAll("tbody tr td[data-label='Billed Amount']"),
  ].map((td) => Number(td.textContent.replace(/[^0-9.]/g, "")));
  expect(amounts).toEqual([...amounts].sort((a, b) => b - a));
  click(/Choose reservation period/);
  fireEvent.click(screen.getByRole("button", { name: "Previous year" }));
  fireEvent.click(screen.getByRole("option", { name: "October 2026" }));
  expect(
    [...document.querySelectorAll("tbody tr td[data-label='Departure']")].every(
      (td) => td.textContent.includes("Oct"),
    ),
  ).toBe(true);
  click(/Choose reservation period/);
  click("All Months");
  search("REN-8842");
  vi.useFakeTimers();
  click(/Export/);
  expect(URL.createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
  expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();
  vi.runAllTimers();
  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:export");
  vi.useRealTimers();
  click(/Cancel reservation REN-8842/);
  const modal = within(document.getElementById("cancel-confirm-modal"));
  fireEvent.click(modal.getByText(reservationUi.ui.copy.keepActive));
  expect(document.getElementById("cancel-confirm-modal")).toHaveClass("hidden");
  click(/Cancel reservation REN-8842/);
  fireEvent.click(modal.getByText(reservationUi.ui.copy.confirmCancellation));
  expect(document.querySelector("tbody")).not.toHaveTextContent("REN-8842");
  fireEvent.keyDown(document.querySelector(".all-reservation"), {
    key: "Escape",
  });
});

it.each([
  ["COMPLETED", "text-emerald-400"],
  ["CANCELLED", "text-error"],
  ["CONFIRMED", "text-amber-400"],
  ["ACTIVE", "text-primary"],
])("uses the correct preview status color for %s", async (status, color) => {
  render(<AllReservations onNavigate={vi.fn()} />);
  await screen.findByRole("heading", { name: "All Reservations" });
  fireEvent.click(
    screen.getByRole("button", { name: new RegExp(status, "i") }),
  );
  fireEvent.click(
    screen.getAllByRole("button", { name: /View reservation/i })[0],
  );
  const dialog = screen.getByRole("dialog", { name: /reservation details/i });
  const statusValue = within(dialog).getByText(status);
  expect(statusValue).toHaveClass(color);
});

it.each([
  {},
  {
    customerName: "Edited Guest",
    customerPhone: "9999999999",
    customerEmail: "edit@example.com",
    vehicleName: "Edited Triber",
    vehicleRegistration: "TN01EDIT",
    pickupAt: "2035-01-01T03:30:00Z",
    returnAt: "2035-01-02T03:30:00Z",
    governmentId: "DL-EDIT",
    pickupLocation: "Airport",
    destination: "Beach",
    terrain: "highway",
    plannedDistance: "100",
    billingScheme: "package",
    perKmRate: "15",
    packageAmount: "3000",
    totals: { grossTotal: 3000 },
    paymentMode: "cash",
    advancePaid: "500",
    securityDeposit: "1000",
  },
])(
  "previews persisted overrides and prints the current reservation (%j)",
  async (override) => {
    localStorage.setItem(
      "ren-rental-reservations",
      JSON.stringify([{ reservationId: "REN-8842", ...override }]),
    );
    render(<AllReservations onNavigate={vi.fn()} />);
    await screen.findByRole("heading", { name: "All Reservations" });
    search("REN-8842");
    click(/View reservation REN-8842/);
    expect(screen.getByText("Reservation Details")).toBeInTheDocument();
    if (override.customerName)
      expect(
        screen.getAllByText("Vikramaditya Singhania").length,
      ).toBeGreaterThan(0);
    click(reservationUi.ui.copy.printReservation);
    click(reservationUi.ui.copy.downloadReservation);
    expect(window.print).toHaveBeenCalledTimes(2);
    click(reservationUi.ui.copy.closeDetails);
    expect(screen.queryByText("Reservation Details")).not.toBeInTheDocument();
  },
);

it.each(["{", "{}"])(
  "handles invalid saved reservation storage %s",
  async (value) => {
    localStorage.setItem("ren-rental-reservations", value);
    render(<AllReservations onNavigate={vi.fn()} />);
    await screen.findByRole("heading", { name: "All Reservations" });
    expect(document.querySelectorAll("tbody tr")).toHaveLength(5);
  },
);

it("closes reservation and invoice previews with Escape", async () => {
  const first = render(<AllReservations onNavigate={vi.fn()} />);
  await screen.findByRole("heading", { name: "All Reservations" });
  search("REN-8842");
  click(/View reservation REN-8842/);
  fireEvent.keyDown(document.querySelector(".all-reservation"), {
    key: "Escape",
  });
  expect(screen.queryByText("Reservation Details")).not.toBeInTheDocument();
  first.unmount();
  render(<BillingHistory initialReservationId="REN-8842" />);
  await screen.findByRole("heading", { name: "Billing History" });
  fireEvent.keyDown(document.querySelector(".billing-history"), {
    key: "Escape",
  });
  expect(document.getElementById("invoiceModal")).toHaveClass("hidden");
});

it("ignores browser mock overrides and uses the reservation API record", async () => {
  localStorage.setItem(
    "ren-rental-reservations",
    JSON.stringify([
      {
        reservationId: "REN-8842",
        customerName: "Changed Name",
        vehicleName: "Changed Car",
      },
    ]),
  );
  render(<AllReservations onNavigate={vi.fn()} />);
  await screen.findByRole("heading", { name: "All Reservations" });
  search("REN-8842");
  click(/View reservation REN-8842/);
  expect(screen.queryByText("Changed Name")).not.toBeInTheDocument();
  expect(screen.queryByText("Changed Car")).not.toBeInTheDocument();
  expect(screen.getAllByText("Vikramaditya Singhania").length).toBeGreaterThan(
    0,
  );
  expect(
    screen.getByRole("dialog", { name: /Reservation Details/i }),
  ).toHaveTextContent("TN 01 EL 0007");
  fireEvent.keyDown(document.querySelector(".all-reservation"), { key: "Tab" });
  expect(screen.getByText("Reservation Details")).toBeInTheDocument();
});

it("opens billing history without a preselected invoice and ignores unrelated keys", async () => {
  render(<BillingHistory />);
  await screen.findByRole("heading", { name: "Billing History" });
  expect(document.getElementById("invoiceModal")).toHaveClass("hidden");
  fireEvent.keyDown(document.querySelector(".billing-history"), { key: "Tab" });
  expect(document.getElementById("invoiceModal")).toHaveClass("hidden");
});

it("filters invoices, exports and prints receipts from each action, and closes on overlay/Escape", async () => {
  render(
    <BillingHistory initialReservationId="UNKNOWN" onNavigate={vi.fn()} />,
  );
  await screen.findByRole("heading", { name: "Billing History" });
  click(/Paid \(/);
  expect(document.querySelector("tbody")).toHaveTextContent("PAID");
  click(/All \(/);
  click(/Choose billing period/);
  fireEvent.click(screen.getByRole("option", { name: "October 2026" }));
  expect(
    [
      ...document.querySelectorAll("tbody tr td[data-label='Issued Date']"),
    ].every((td) => td.textContent.includes("Oct")),
  ).toBe(true);
  click(/Choose billing period/);
  click("All Months");
  search("INV-ED-2026-1049");
  vi.useFakeTimers();
  click(/Export/);
  vi.runAllTimers();
  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:export");
  fireEvent.click(screen.getAllByTitle("Print Invoice")[0]);
  vi.runAllTimers();
  expect(window.print).toHaveBeenCalledOnce();
  fireEvent.click(document.getElementById("modalCard"));
  expect(document.getElementById("invoiceModal")).not.toHaveClass("hidden");
  fireEvent.click(document.getElementById("invoiceModal"));
  fireEvent.click(screen.getAllByTitle("Download PDF")[0]);
  vi.runAllTimers();
  fireEvent.click(
    within(document.getElementById("modalCard")).getByTitle(
      billingUi.ui.copy.printInvoice,
    ),
  );
  vi.runAllTimers();
  fireEvent.click(
    within(document.getElementById("modalCard")).getByTitle(
      billingUi.ui.copy.downloadDocument,
    ),
  );
  vi.runAllTimers();
  expect(window.print).toHaveBeenCalledTimes(4);
  fireEvent.keyDown(document.querySelector(".billing-history"), {
    key: "Escape",
  });
  expect(document.getElementById("invoiceModal")).toHaveClass("hidden");
});

it("shows recorded tax and discount in the selected invoice preview", async () => {
  const withAdjustments = structuredClone(billing);
  const invoice = withAdjustments.invoices[0];
  invoice.taxAmountInRupees = 100;
  invoice.discountAmountInRupees = 50;
  invoice.totalAmountInRupees = invoice.subtotalInRupees + 50;
  vi.stubGlobal(
    "fetch",
    vi.fn((url) =>
      Promise.resolve(
        createAdminRecordsResponse(url, { invoices: withAdjustments.invoices }),
      ),
    ),
  );
  render(
    <BillingHistory
      initialReservationId={invoice.reservationId}
      onNavigate={vi.fn()}
    />,
  );
  const modal = await screen.findByRole("dialog");
  expect(within(modal).getByText("Tax")).toBeInTheDocument();
  expect(within(modal).getByText("Discount")).toBeInTheDocument();
});

it.each([AllReservations, BillingHistory])(
  "shows the API error dialog and the empty page after dismissing it",
  async (Component) => {
    fetch.mockRejectedValue(Error("offline"));
    render(<Component />);
    const errorDialog = await waitFor(() => {
      const dialog = document.querySelector("dialog.api-error-panel");
      expect(dialog).toHaveTextContent("We couldn’t complete that request.");
      return dialog;
    });

    fireEvent.click(
      within(errorDialog).getByRole("button", {
        name: "Close error",
        hidden: true,
      }),
    );

    expect(
      await screen.findByText("No matching records found."),
    ).toBeInTheDocument();
  },
);
