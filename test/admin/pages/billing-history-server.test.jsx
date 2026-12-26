import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import BillingHistory from "../../../src/pages/admin/billing/BillingHistory.jsx";

const service = vi.hoisted(() => ({
  local: false,
  page: vi.fn(),
  export: vi.fn(),
  void: vi.fn(),
  list: vi.fn(),
}));
vi.mock("../../../src/services/admin/records-mode.js", () => ({
  isLocalMockAdminRecords: () => service.local,
}));
vi.mock("../../../src/services/admin/records.js", () => ({
  getHistoryPage: service.page,
  exportHistory: service.export,
  voidAdminInvoice: service.void,
  getAdminInvoices: service.list,
}));
const row = {
  apiId: "db-1",
  invoiceId: "INV-1",
  reservationId: "REN-1",
  customerId: "C1",
  customerSnapshot: { fullName: "Asha", phoneNumber: "1234567890" },
  createdAt: "2026-12-01T12:00:00Z",
  status: "PENDING",
  currency: "INR",
  totalAmountInRupees: 100,
  paidAmountInRupees: 0,
};
const response = {
  data: [row],
  pagination: { total: 1, page: 1, pageSize: 5, totalPages: 1 },
  history: {
    months: ["2026-12"],
    counts: { PENDING: 1 },
    stats: {
      invoiceCount: 1,
      totalInvoiced: 100,
      paidTotal: 0,
      balance: 100,
      pendingCount: 1,
      customerCount: 1,
    },
  },
};
beforeEach(() => {
  service.local = false;
  service.page.mockReset().mockResolvedValue(response);
  service.export.mockReset().mockResolvedValue([row]);
  service.void.mockReset();
  service.list.mockReset().mockResolvedValue([row]);
});
afterEach(() => vi.restoreAllMocks());

it.each([
  [
    Object.assign(new Error("timeout"), { name: "TimeoutError" }),
    /Export timed out/,
  ],
  [
    Object.assign(new Error("limit"), { code: "EXPORT_LIMIT_EXCEEDED" }),
    /Exports are limited/,
  ],
])("reports a specific export failure", async (error, message) => {
  service.export.mockRejectedValue(error);
  render(<BillingHistory />);
  await screen.findByText("INV-1");
  fireEvent.click(screen.getByRole("button", { name: /Export/ }));
  expect(await screen.findByText(message)).toBeInTheDocument();
});

it("starts only one export for simultaneous clicks", async () => {
  let finish;
  service.export.mockImplementation(
    () =>
      new Promise((_, reject) => {
        finish = reject;
      }),
  );
  render(<BillingHistory />);
  await screen.findByText("INV-1");
  const button = screen.getByRole("button", { name: /Export/ });
  act(() => {
    button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  expect(service.export).toHaveBeenCalledTimes(1);
  await act(async () => finish(new Error("Export cancelled")));
});

it("loads server history, filters and exports", async () => {
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  URL.createObjectURL = vi.fn(() => "blob:server");
  URL.revokeObjectURL = vi.fn();
  render(<BillingHistory onNavigate={vi.fn()} />);
  await screen.findByText("INV-1");
  fireEvent.click(screen.getByRole("button", { name: /Pending \(/ }));
  await waitFor(() =>
    expect(service.page).toHaveBeenCalledWith(
      "invoices",
      expect.objectContaining({ status: "PENDING" }),
      expect.anything(),
      expect.anything(),
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: /Export/ }));
  await waitFor(() => expect(service.export).toHaveBeenCalled());
  service.export.mockRejectedValueOnce(new Error("Offline"));
  fireEvent.click(screen.getByRole("button", { name: /Export/ }));
  expect(await screen.findByRole("status")).toHaveTextContent(
    "Could not export invoices",
  );
});

it("handles server void validation, errors and retry", async () => {
  service.void
    .mockRejectedValueOnce(new Error("Void failed"))
    .mockResolvedValueOnce({});
  render(<BillingHistory onNavigate={vi.fn()} />);
  await screen.findByText("INV-1");
  fireEvent.click(screen.getByTitle("Void Invoice"));
  const dialog = screen.getByRole("alertdialog");
  fireEvent.change(within(dialog).getByLabelText("Reason for voiding"), {
    target: { value: "<script>" },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Void invoice" }));
  expect(within(dialog).getByRole("alert")).toHaveTextContent(/HTML/i);
  fireEvent.change(within(dialog).getByLabelText("Reason for voiding"), {
    target: { value: "Incorrect amount" },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Void invoice" }));
  expect(await within(dialog).findByRole("alert")).toHaveTextContent(
    "Void failed",
  );
  fireEvent.click(within(dialog).getByRole("button", { name: "Void invoice" }));
  expect(
    await screen.findByText("Invoice voided and removed from active billing."),
  ).toBeVisible();
});

it("shows a server error and retries", async () => {
  service.page.mockRejectedValueOnce(new Error("Offline"));
  render(<BillingHistory onNavigate={vi.fn()} />);
  await screen.findByRole("heading", {
    name: "We couldn’t complete that request.",
  });
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByText("INV-1");
});
import { AdminContentContext } from "../../../src/pages/admin/shared/admin-content-context.js";
import { localAdminContent } from "../../../src/data/admin/content/admin-content-bundle.js";

it("changes billing period, creates invoices and dismisses confirmation", async () => {
  const navigate = vi.fn();
  render(<BillingHistory onNavigate={navigate} />);
  await screen.findByText("INV-1");
  fireEvent.click(screen.getByRole("button", { name: /Create Invoice/ }));
  expect(navigate).toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole("button", { name: /Choose billing period/ }),
  );
  fireEvent.click(
    screen.getByRole("button", { name: /Choose billing period/ }),
  );
  fireEvent.click(screen.getByTitle("Void Invoice"));
  let dialog = screen.getByRole("alertdialog");
  fireEvent.keyDown(dialog.parentElement, { key: "Escape" });
  expect(screen.queryByRole("alertdialog")).toBeNull();
  fireEvent.click(screen.getByTitle("Void Invoice"));
  dialog = screen.getByRole("alertdialog");
  fireEvent.click(dialog.parentElement);
  expect(screen.queryByRole("alertdialog")).toBeNull();
  fireEvent.click(screen.getByTitle("Void Invoice"));
  fireEvent.click(screen.getByRole("button", { name: "Keep invoice" }));
});

it("handles read-only access and empty invoice statistics", async () => {
  const content = structuredClone(localAdminContent.content);
  content.contextPreferences = {
    ...content.contextPreferences,
    permissions: ["billing:read"],
  };
  service.page.mockResolvedValue({
    data: [],
    pagination: { total: 0, page: 1, pageSize: 5, totalPages: 1 },
    history: {
      months: [],
      counts: {},
      stats: {
        invoiceCount: 0,
        totalInvoiced: 0,
        paidTotal: 0,
        balance: 0,
        pendingCount: 0,
        customerCount: 0,
      },
    },
  });
  render(
    <AdminContentContext.Provider value={content}>
      <BillingHistory onNavigate={vi.fn()} />
    </AdminContentContext.Provider>,
  );
  await waitFor(() => expect(service.page).toHaveBeenCalled());
  expect(screen.queryByRole("button", { name: /Create Invoice/ })).toBeNull();
});
it("handles missing optional summary values and empty action configuration", async () => {
  const content = structuredClone(localAdminContent.content);
  content.screens.billingHistory.cards.push({
    ...content.screens.billingHistory.cards[0],
  });
  content.contextPreferences = {
    ...content.contextPreferences,
    permissions: ["billing:read"],
  };
  const unpaid = {
    ...row,
    payments: [{ amountRupees: 10 }],
    paidAmountInRupees: 10,
  };
  service.page.mockResolvedValue({
    ...response,
    data: [unpaid],
    history: { months: [], counts: {}, stats: {} },
  });
  render(
    <AdminContentContext.Provider value={content}>
      <BillingHistory onNavigate={vi.fn()} />
    </AdminContentContext.Provider>,
  );
  await screen.findByText("INV-1");
  expect(screen.queryByTitle("Void Invoice")).toBeNull();
});

it("changes the selected billing month", async () => {
  render(<BillingHistory onNavigate={vi.fn()} />);
  await screen.findByText("INV-1");
  fireEvent.click(
    screen.getByRole("button", { name: /Choose billing period/ }),
  );
  fireEvent.click(screen.getByRole("option", { name: /December 2026/ }));
  await waitFor(() =>
    expect(service.page).toHaveBeenCalledWith(
      "invoices",
      expect.objectContaining({ month: "2026-12" }),
      expect.anything(),
      expect.anything(),
    ),
  );
});

it("handles an empty void error message and non-escape key", async () => {
  service.void.mockRejectedValueOnce(new Error(""));
  render(<BillingHistory onNavigate={vi.fn()} />);
  await screen.findByText("INV-1");
  fireEvent.click(screen.getByTitle("Void Invoice"));
  const dialog = screen.getByRole("alertdialog");
  fireEvent.keyDown(dialog.parentElement, { key: "Enter" });
  fireEvent.change(within(dialog).getByLabelText("Reason for voiding"), {
    target: { value: "Incorrect amount" },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Void invoice" }));
  expect(await within(dialog).findByRole("alert")).toBeVisible();
});
it("shows the local loading header until the invoice list resolves", async () => {
  service.local = true;
  let finish;
  service.list.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  render(<BillingHistory onNavigate={vi.fn()} />);
  expect(screen.getByRole("status")).toHaveTextContent(
    "Loading billing history",
  );
  await waitFor(() => expect(finish).toBeTypeOf("function"));
  const { act } = await import("@testing-library/react");
  await act(async () => finish([row]));
  await screen.findByText("INV-1");
});

it("releases the exported file URL", async () => {
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  URL.createObjectURL = vi.fn(() => "blob:release");
  URL.revokeObjectURL = vi.fn();
  render(<BillingHistory onNavigate={vi.fn()} />);
  await screen.findByText("INV-1");
  fireEvent.click(screen.getByRole("button", { name: /Export/ }));
  await waitFor(
    () => expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:release"),
    { timeout: 2000 },
  );
});
it("dismisses a local invoice loading error", async () => {
  service.local = true;
  service.list.mockRejectedValueOnce(new Error("Local failure"));
  render(<BillingHistory onNavigate={vi.fn()} />);
  await screen.findByRole("heading", {
    name: "We couldn’t complete that request.",
  });
  fireEvent.click(screen.getByRole("button", { name: "Close error" }));
  expect(screen.queryByRole("button", { name: "Close error" })).toBeNull();
});
