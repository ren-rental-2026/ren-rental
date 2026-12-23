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
  completeFinanceMonth: vi.fn(),
  calendarDate: "2026-12-15",
}));

vi.mock("../../../src/services/admin/finance.js", () => ({
  getFinanceLedger: finance.getFinanceLedger,
  createFinanceTransaction: finance.createFinanceTransaction,
  updateFinanceTransaction: finance.updateFinanceTransaction,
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
  finance.getFinanceLedger.mockResolvedValue(structuredClone(ledger));
  finance.createFinanceTransaction.mockReset();
  finance.updateFinanceTransaction.mockReset();
  finance.completeFinanceMonth.mockReset();
  finance.calendarDate = "2026-12-15";
});

afterEach(() => vi.restoreAllMocks());

async function renderFinance() {
  render(<Finance />);
  await screen.findByRole("heading", { name: financeUi.ui.header.title });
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

it("replays the original finance transaction after a refresh", async () => {
  const submission = {
    requestId: "stable-id",
    month: "2026-12",
    date: "2026-12-15",
    type: "Credit",
    category: "Customer",
    description: "Recovered transaction",
    amountRupees: 500,
  };
  sessionStorage.setItem(
    "ren-rental-pending:finance-transaction",
    JSON.stringify(submission),
  );
  finance.createFinanceTransaction
    .mockRejectedValueOnce(new Error("Offline"))
    .mockResolvedValueOnce({ id: "one" });
  await renderFinance();
  fireEvent.click(screen.getByRole("button", { name: "Register Payment" }));
  expect(finance.createFinanceTransaction).not.toHaveBeenCalled();
  const retry = screen.getByRole("button", {
    name: "Retry original submission",
  });
  act(() => {
    fireEvent.click(retry);
    fireEvent.click(retry);
  });
  await screen.findByRole("dialog");
  expect(finance.createFinanceTransaction).toHaveBeenCalledWith(submission);
  fireEvent.click(screen.getByRole("button", { name: "Close error" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Retry original submission" }),
  );
  await waitFor(() =>
    expect(
      sessionStorage.getItem("ren-rental-pending:finance-transaction"),
    ).toBeNull(),
  );
  expect(finance.createFinanceTransaction).toHaveBeenCalledTimes(2);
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
    sessionStorage.getItem("ren-rental-pending:finance-transaction"),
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
    screen.getByRole("dialog", { name: /December 2026/i }),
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
