/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import financeUi from "../../../src/data/admin/content/finance-content.json";
import Finance from "../../../src/pages/admin/finance/Finance.jsx";

const finance = vi.hoisted(() => ({
  getFinanceLedger: vi.fn(),
  createFinanceTransaction: vi.fn(),
  updateFinanceTransaction: vi.fn(),
  deleteFinanceTransaction: vi.fn(),
  completeFinanceMonth: vi.fn(),
  calendarDate: "2026-12-15",
  pages: 1,
}));

vi.mock("../../../src/services/admin/records-mode.js", () => ({
  isLocalMockAdminRecords: () => true,
}));
vi.mock("../../../src/services/admin/finance.js", () => ({
  getFinanceLedger: finance.getFinanceLedger,
  getFinanceLedgerPage: async (_query, signal) => ({
    ...(await finance.getFinanceLedger(_query.month, signal)),
    pagination:
      _query.pageSize === 20 && finance.pages
        ? { totalPages: finance.pages }
        : { totalPages: 1 },
  }),
  createFinanceTransaction: finance.createFinanceTransaction,
  updateFinanceTransaction: finance.updateFinanceTransaction,
  deleteFinanceTransaction: finance.deleteFinanceTransaction,
  completeFinanceMonth: finance.completeFinanceMonth,
}));

vi.mock(
  "../../../src/components/CalendarDatePicker/CalendarDatePicker.jsx",
  () => ({
    default: ({ date, id, onDateChange, formatDate }) => (
      <button
        aria-label="Choose transaction date"
        id={id}
        onClick={() => onDateChange(finance.calendarDate)}
        type="button"
      >
        {formatDate ? formatDate(date, "Choose date") : date || "Choose date"}
      </button>
    ),
  }),
);

const ledger = {
  account: {
    holderName: "Staff User",
    bankName: "IOB",
    accountLabel: "Primary Fleet",
    minimumBalanceRupees: 510,
  },
  activeMonth: "2026-12",
  selectedMonth: "2026-12",
  months: [{ month: "2026-12", openingBalanceRupees: 5000, isClosed: false }],
  isMonthClosed: false,
  canCompleteMonth: true,
  currentBalanceRupees: 5200,
  availableBalanceRupees: 4690,
  lastMonthClosingBalanceRupees: 5000,
  summary: {
    totalCreditRupees: 300,
    totalDebitRupees: 100,
    netFlowRupees: 200,
    closingBalanceRupees: 5200,
  },
  transactions: [
    {
      id: "txn-1",
      date: "2026-12-10",
      type: "Credit",
      category: "Customer",
      usage: "Rental payment",
      reference: "PAY-11122026-11122026-01",
      amountRupees: 300,
    },
  ],
};

beforeEach(() => {
  sessionStorage.clear();
  finance.getFinanceLedger.mockResolvedValue(structuredClone(ledger));
  finance.createFinanceTransaction.mockReset();
  finance.updateFinanceTransaction.mockReset();
  finance.deleteFinanceTransaction.mockReset();
  finance.completeFinanceMonth.mockReset();
  finance.calendarDate = "2026-12-15";
  finance.pages = 1;
});

afterEach(() => {
  sessionStorage.clear();
  vi.restoreAllMocks();
});

async function renderFinance() {
  render(<Finance />);
  await waitFor(() =>
    expect(
      screen.queryByText("Loading finance ledger…"),
    ).not.toBeInTheDocument(),
  );
}

function completeForm() {
  fireEvent.change(screen.getByLabelText("Usage / Description"), {
    target: { value: "Payment test" },
  });
  fireEvent.change(screen.getByLabelText("Amount (₹)"), {
    target: { value: "50" },
  });
  fireEvent.submit(document.querySelector(".finance-payment-form"));
}

it("rejects a transaction date outside the selected month", async () => {
  finance.calendarDate = "2026-11-30";
  await renderFinance();
  fireEvent.click(screen.getByRole("button", { name: "Register Payment" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Choose transaction date" }),
  );
  completeForm();
  expect(screen.getByRole("alert")).toHaveTextContent(
    financeUi.ui.paymentModal.dateValidation,
  );
  expect(finance.createFinanceTransaction).not.toHaveBeenCalled();
});

it("keeps the form open and shows the API message when saving fails", async () => {
  finance.createFinanceTransaction
    .mockRejectedValueOnce(new Error("API write failed"))
    .mockRejectedValueOnce(new Error(""));
  await renderFinance();
  fireEvent.click(screen.getByRole("button", { name: "Register Payment" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Choose transaction date" }),
  );
  completeForm();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "API write failed",
  );
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  completeForm();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Could not save this transaction.",
  );
});

it("ignores repeat finance form submissions while the request is pending", async () => {
  let resolve;
  finance.createFinanceTransaction.mockImplementation(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  await renderFinance();
  fireEvent.click(screen.getByRole("button", { name: "Register Payment" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Choose transaction date" }),
  );
  completeForm();
  fireEvent.submit(document.querySelector(".finance-payment-form"));
  expect(finance.createFinanceTransaction).toHaveBeenCalledOnce();
  resolve({ id: "one" });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

it("requires review of a submission after a refresh", async () => {
  sessionStorage.setItem(
    "ren-rental-recovery:local:finance-transaction",
    JSON.stringify({
      requestId: "stable-id",
      expiresAt: Date.now() + 60000,
    }),
  );
  await renderFinance();
  fireEvent.click(screen.getByRole("button", { name: "Register Payment" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Check original submission" }),
  );
  expect(screen.getByRole("status")).toHaveTextContent(/signed-in staff/i);
  expect(finance.createFinanceTransaction).not.toHaveBeenCalled();
  vi.spyOn(window, "confirm").mockReturnValue(true);
  fireEvent.click(
    screen.getByRole("button", { name: "Clear after reviewing records" }),
  );
  expect(
    sessionStorage.getItem("ren-rental-recovery:local:finance-transaction"),
  ).toBeNull();
});

it("shows the generic finance save error and keeps retry data", async () => {
  finance.createFinanceTransaction.mockRejectedValueOnce(new Error(""));
  await renderFinance();
  fireEvent.click(screen.getByRole("button", { name: "Register Payment" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Choose transaction date" }),
  );
  completeForm();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Could not save this transaction.",
  );
  expect(
    sessionStorage.getItem("ren-rental-recovery:local:finance-transaction"),
  ).not.toBeNull();
});

it("falls back to an empty request key when the browser does not provide one", async () => {
  vi.spyOn(globalThis.crypto, "randomUUID").mockReturnValue(null);
  finance.createFinanceTransaction.mockResolvedValue({ id: "created" });
  await renderFinance();
  fireEvent.click(screen.getByRole("button", { name: "Register Payment" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Choose transaction date" }),
  );
  completeForm();
  await waitFor(() =>
    expect(finance.createFinanceTransaction).toHaveBeenCalled(),
  );
  expect(finance.createFinanceTransaction).toHaveBeenCalledWith(
    expect.objectContaining({ requestId: null }),
  );
});

it("shows a retryable error when completing the active month fails", async () => {
  finance.completeFinanceMonth.mockRejectedValue(
    new Error("Month close failed"),
  );
  await renderFinance();
  fireEvent.click(
    screen.getByRole("button", { name: "Complete Month & Start Next" }),
  );
  await waitFor(() =>
    expect(finance.completeFinanceMonth).toHaveBeenCalledWith("2026-12"),
  );
  expect(
    await screen.findByRole("dialog", {
      name: /We couldn’t complete that request/i,
    }),
  ).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", { name: "Close error", hidden: true }),
  );
  expect(
    screen.queryByRole("dialog", {
      name: /We couldn’t complete that request/i,
    }),
  ).not.toBeInTheDocument();
});

it("opens a statement preview and formats an empty edited transaction date", async () => {
  finance.getFinanceLedger.mockResolvedValue({
    ...structuredClone(ledger),
    transactions: [{ ...ledger.transactions[0], date: "" }],
  });
  await renderFinance();
  fireEvent.click(
    screen.getByRole("button", { name: "Edit transaction: Rental payment" }),
  );
  expect(
    screen.getByRole("button", { name: "Choose transaction date" }),
  ).toHaveTextContent("Choose date");
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  fireEvent.click(
    screen.getByRole("button", {
      name: financeUi.ui.filters.downloadPreviewLabel,
    }),
  );
  expect(
    await screen.findByRole("dialog", { name: /December 2026/i }),
  ).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: financeUi.ui.preview.close }),
  );
  expect(
    screen.queryByRole("dialog", { name: /December 2026/i }),
  ).not.toBeInTheDocument();
});

it("ignores an aborted initial ledger request and skips its loading cleanup", async () => {
  let finishRequest;
  finance.getFinanceLedger.mockImplementation(
    (_month, signal) =>
      new Promise((resolve) => {
        finishRequest = () => resolve(structuredClone(ledger));
        signal.addEventListener("abort", () => {}, { once: true });
      }),
  );
  const view = render(<Finance />);
  await waitFor(() => expect(finishRequest).toBeTypeOf("function"));
  view.unmount();
  finishRequest();
});

it("ignores abort errors from the ledger loader", async () => {
  const error = new Error("Request cancelled");
  error.name = "AbortError";
  finance.getFinanceLedger.mockRejectedValue(error);
  render(<Finance />);
  await waitFor(() =>
    expect(document.querySelector(".loading-screen")).not.toBeInTheDocument(),
  );
  expect(
    screen.queryByRole("dialog", {
      name: /We couldn’t complete that request/i,
    }),
  ).not.toBeInTheDocument();
});

it("rejects unsafe finance descriptions, impossible dates and excessive amounts", async () => {
  await renderFinance();
  fireEvent.click(screen.getByRole("button", { name: "Register Payment" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Choose transaction date" }),
  );
  fireEvent.change(screen.getByLabelText("Amount (₹)"), {
    target: { value: "50" },
  });
  fireEvent.change(screen.getByLabelText("Usage / Description"), {
    target: { value: "<script>" },
  });
  fireEvent.submit(document.querySelector(".finance-payment-form"));
  expect(screen.getByRole("alert")).toHaveTextContent("HTML");
  finance.calendarDate = "2026-12-32";
  fireEvent.click(
    screen.getByRole("button", { name: "Choose transaction date" }),
  );
  completeForm();
  expect(screen.getByRole("alert")).toHaveTextContent(
    financeUi.ui.paymentModal.dateValidation,
  );
  finance.calendarDate = "2026-12-15";
  fireEvent.click(
    screen.getByRole("button", { name: "Choose transaction date" }),
  );
  fireEvent.change(screen.getByLabelText("Amount (₹)"), {
    target: { value: "20000001" },
  });
  fireEvent.submit(document.querySelector(".finance-payment-form"));
  expect(screen.getByRole("alert")).toHaveTextContent("positive amount");
  expect(finance.createFinanceTransaction).not.toHaveBeenCalled();
});

it("loads transaction pages and clamps a page when records disappear", async () => {
  finance.pages = 3;
  await renderFinance();
  fireEvent.click(screen.getByRole("button", { name: "Next page" }));
  await screen.findByText("Page 2 / 3");
  fireEvent.click(screen.getByRole("button", { name: "Previous page" }));
  await screen.findByText("Page 1 / 3");
  fireEvent.click(screen.getByRole("button", { name: "Next page" }));
  await screen.findByText("Page 2 / 3");
  finance.pages = 1;
  fireEvent.click(screen.getByRole("button", { name: "Next page" }));
  await screen.findByText("Page 1 / 1");
});

it("shows a preview error and allows retry", async () => {
  await renderFinance();
  finance.getFinanceLedger.mockRejectedValueOnce(new Error("Preview failed"));
  fireEvent.click(
    screen.getByRole("button", {
      name: financeUi.ui.filters.downloadPreviewLabel,
    }),
  );
  expect(
    await screen.findByRole("dialog", {
      name: /We couldn’t complete that request/i,
    }),
  ).toBeVisible();
});

it("keeps a failed submission available for retry within the session", async () => {
  finance.createFinanceTransaction
    .mockRejectedValueOnce(new Error("Offline"))
    .mockResolvedValueOnce({ id: "saved" });
  await renderFinance();
  fireEvent.click(screen.getByRole("button", { name: "Register Payment" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Choose transaction date" }),
  );
  completeForm();
  expect(await screen.findByRole("alert")).toHaveTextContent("Offline");
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Retry original submission" }),
  );
  await waitFor(() =>
    expect(finance.createFinanceTransaction).toHaveBeenCalledTimes(2),
  );
  await waitFor(() =>
    expect(
      screen.queryByRole("button", { name: "Retry original submission" }),
    ).toBeNull(),
  );
  expect(finance.createFinanceTransaction.mock.calls[0][0]).toEqual(
    finance.createFinanceTransaction.mock.calls[1][0],
  );
});

it("shows the blocking error for a failed initial load", async () => {
  finance.getFinanceLedger.mockRejectedValueOnce(new Error("Unavailable"));
  render(<Finance />);
  expect(
    await screen.findByRole("heading", {
      name: "We couldn’t complete that request.",
    }),
  ).toBeVisible();
});

it("handles a failed recovery and allows a later retry", async () => {
  finance.createFinanceTransaction.mockRejectedValue(new Error("Offline"));
  await renderFinance();
  fireEvent.click(screen.getByRole("button", { name: "Register Payment" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Choose transaction date" }),
  );
  completeForm();
  await screen.findByRole("alert");
  fireEvent.click(
    screen.getByRole("button", { name: "Retry original submission" }),
  );
  await waitFor(() =>
    expect(finance.createFinanceTransaction).toHaveBeenCalledTimes(2),
  );
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Retry original submission" }),
  );
  expect(
    await screen.findByRole("dialog", {
      name: /We couldn’t complete that request/i,
    }),
  ).toBeVisible();
});

it("closes the transaction confirmation with Escape", async () => {
  await renderFinance();
  fireEvent.click(
    screen.getByRole("button", { name: "Delete transaction: Rental payment" }),
  );
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("alertdialog")).toBeNull();
});

function clickHandlerDirectly(button) {
  const key = Object.keys(button).find((name) =>
    name.startsWith("__reactProps"),
  );
  button[key].onClick();
}

it("keeps the payment form open while its request is saving", async () => {
  let finish;
  finance.createFinanceTransaction.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  await renderFinance();
  fireEvent.click(screen.getByRole("button", { name: "Register Payment" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Choose transaction date" }),
  );
  completeForm();
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.getByRole("dialog")).toBeVisible();
  await act(async () => finish({ id: "saved" }));
});

it("prevents duplicate preview requests while preparing", async () => {
  let finish;
  finance.getFinanceLedger
    .mockImplementationOnce(() => Promise.resolve(structuredClone(ledger)))
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
  await renderFinance();
  const button = screen.getByRole("button", {
    name: financeUi.ui.filters.downloadPreviewLabel,
  });
  fireEvent.click(button);
  clickHandlerDirectly(button);
  expect(finance.getFinanceLedger).toHaveBeenCalledTimes(2);
  await act(async () => finish({ ...structuredClone(ledger), months: [] }));
  expect(
    await screen.findByRole("dialog", { name: /December 2026/i }),
  ).toBeVisible();
});

it("does not render a ledger without an account", async () => {
  finance.getFinanceLedger.mockResolvedValue({
    ...structuredClone(ledger),
    account: null,
  });
  const view = render(<Finance />);
  await waitFor(() => expect(finance.getFinanceLedger).toHaveBeenCalled());
  await waitFor(() =>
    expect(screen.queryByText("Loading finance ledger…")).toBeNull(),
  );
  expect(view.container).toBeEmptyDOMElement();
});

it("keeps deletion confirmation open while deletion is in progress", async () => {
  let finish;
  const { deleteFinanceTransaction } =
    await import("../../../src/services/admin/finance.js");
  deleteFinanceTransaction.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  await renderFinance();
  fireEvent.click(
    screen.getByRole("button", { name: "Delete transaction: Rental payment" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Delete transaction" }));
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.getByRole("alertdialog")).toBeVisible();
  await act(async () => finish());
});

it("does not start a second recovery while the first is pending", async () => {
  let finish;
  finance.createFinanceTransaction
    .mockRejectedValueOnce(new Error("Offline"))
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
  await renderFinance();
  fireEvent.click(screen.getByRole("button", { name: "Register Payment" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Choose transaction date" }),
  );
  completeForm();
  await screen.findByRole("alert");
  const retry = screen.getByRole("button", {
    name: "Retry original submission",
  });
  act(() => {
    clickHandlerDirectly(retry);
    clickHandlerDirectly(retry);
  });
  expect(finance.createFinanceTransaction).toHaveBeenCalledTimes(2);
  await act(async () => finish({ id: "saved" }));
});

it("ignores a rejected request after unmount", async () => {
  let reject;
  finance.getFinanceLedger.mockImplementation(
    () =>
      new Promise((_resolve, fail) => {
        reject = fail;
      }),
  );
  const view = render(<Finance />);
  await waitFor(() => expect(reject).toBeTypeOf("function"));
  view.unmount();
  await act(async () => reject(new Error("Aborted")));
});
