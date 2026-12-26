import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import BillingHistory from "../../../src/pages/admin/billing/BillingHistory.jsx";

vi.mock("../../../src/services/admin/records-mode.js", () => ({
  isLocalMockAdminRecords: () => true,
}));
afterEach(() => vi.restoreAllMocks());

it("filters, navigates and exports local billing records", async () => {
  const navigate = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  URL.createObjectURL = vi.fn(() => "blob:invoice");
  URL.revokeObjectURL = vi.fn();
  render(<BillingHistory onNavigate={navigate} />);
  await screen.findByText("INV-ED-2026-1049");
  fireEvent.click(screen.getByRole("button", { name: /Paid \(/ }));
  expect(document.querySelector("tbody")).toHaveTextContent("PAID");
  fireEvent.click(screen.getByRole("button", { name: /All \(/ }));
  fireEvent.change(screen.getByPlaceholderText(/Filter by/), {
    target: { value: "INV-ED-2026-1049" },
  });
  fireEvent.click(screen.getByTitle("View Invoice"));
  expect(navigate).toHaveBeenCalledWith("/admin/invoices/INV-ED-2026-1049");
  fireEvent.click(screen.getByRole("button", { name: /Export/ }));
  expect(URL.createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
});

it("validates and voids an unpaid invoice", async () => {
  render(<BillingHistory onNavigate={vi.fn()} />);
  await screen.findByText("INV-ED-2026-1049");
  fireEvent.click(screen.getByRole("button", { name: /Pending \(/ }));
  await waitFor(() =>
    expect(screen.getAllByTitle("Void Invoice").length).toBeGreaterThan(0),
  );
  fireEvent.click(screen.getAllByTitle("Void Invoice")[0]);
  const dialog = screen.getByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Void invoice" }));
  expect(within(dialog).getByRole("alert")).toBeVisible();
  fireEvent.change(within(dialog).getByLabelText("Reason for voiding"), {
    target: { value: "Incorrect invoice amount" },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Void invoice" }));
  await screen.findByText("Invoice voided and removed from active billing.");
  fireEvent.click(screen.getByRole("button", { name: /Voided \(/ }));
  expect(screen.getByRole("button", { name: /Voided \(/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
