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
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import financeUi from "../../../src/data/admin/content/finance-content.json";
import financeData from "../../../src/data/admin/fixtures/finance-ledger.json";
import * as financeService from "../../../src/services/admin/finance.js";
import Finance from "../../../src/pages/admin/finance/Finance";

vi.mock("../../../src/services/admin/records-mode.js", () => ({
  isLocalMockAdminRecords: () => true,
}));

const originalData = structuredClone(financeData);
const financeCategories = financeUi.ui.paymentModal.categories;
const originalFinanceCategories = structuredClone(financeCategories);

function resetFinanceData() {
  Object.assign(financeData, structuredClone(originalData));
  Object.assign(financeCategories, structuredClone(originalFinanceCategories));
}

async function selectMonth(label) {
  fireEvent.click(
    screen.getByRole("button", { name: "Choose finance period" }),
  );
  const targetYear = Number(label.slice(-4));
  while (
    Number(screen.getByRole("heading", { level: 3 }).textContent) > targetYear
  ) {
    fireEvent.click(screen.getByRole("button", { name: "Previous year" }));
  }
  while (
    Number(screen.getByRole("heading", { level: 3 }).textContent) < targetYear
  ) {
    fireEvent.click(screen.getByRole("button", { name: "Next year" }));
  }
  fireEvent.click(screen.getByRole("option", { name: label }));
  await waitFor(() =>
    expect(screen.queryByRole("status")).not.toBeInTheDocument(),
  );
}

function submitPayment() {
  fireEvent.submit(document.querySelector(".finance-payment-form"));
}

function expectedDefaultPaymentDate(monthKey) {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const today = `${year}-${month}-${String(now.getDate()).padStart(2, "0")}`;
  const date = today.startsWith(`${monthKey}-`) ? today : `${monthKey}-01`;
  return `${date.slice(8, 10)}-${date.slice(5, 7)}-${date.slice(0, 4)}`;
}

async function renderFinance() {
  const view = render(<Finance />);
  await waitFor(() =>
    expect(
      screen.queryByText("Loading finance ledger…"),
    ).not.toBeInTheDocument(),
  );
  return view;
}

function invokeClickHandler(button) {
  const reactPropsKey = Object.keys(button).find((key) =>
    key.startsWith("__reactProps"),
  );
  button[reactPropsKey].onClick();
}

afterEach(resetFinanceData);

beforeEach(() => {
  vi.stubEnv("DEV", true);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "true");
});

describe("Finance page", () => {
  it("shows monthly balances and filters transactions by type and search", async () => {
    await renderFinance();

    expect(screen.getByRole("heading", { name: "Finance" })).toBeVisible();
    expect(screen.getAllByText("₹5,315.23").length).toBeGreaterThan(0);
    expect(screen.getByText("₹4,805.23")).toBeVisible();
    expect(screen.getByText("₹3,987.23")).toBeVisible();
    expect(screen.getByText("Gopi - EMI")).toBeVisible();
    expect(screen.getByText("Monthly EMI")).toBeVisible();

    await selectMonth("November 2026");

    fireEvent.click(screen.getByRole("button", { name: "Credit" }));
    expect(screen.getByText("Gopi - EMI")).toBeVisible();
    await waitFor(() =>
      expect(screen.queryByText("Monthly EMI")).not.toBeInTheDocument(),
    );

    fireEvent.change(
      screen.getByRole("textbox", {
        name: "Search by usage, category, or date...",
      }),
      { target: { value: "11/1/26" } },
    );
    expect(screen.getAllByText("Interest").length).toBeGreaterThan(0);
    await waitFor(() =>
      expect(screen.queryByText("Sathis - EMI")).not.toBeInTheDocument(),
    );

    fireEvent.change(
      screen.getByRole("textbox", {
        name: "Search by usage, category, or date...",
      }),
      { target: { value: "no matching transaction" } },
    );
    expect(
      await screen.findByText("No transactions match the current filter."),
    ).toBeVisible();
  });

  it("renders the remaining category badge styles and debit rows", async () => {
    financeData.transactions = [
      ...financeData.transactions.filter(
        ({ date }) => !date.startsWith("2026-10"),
      ),
      ...["Cashback", "Owners", "Unclassified"].map((category, index) => ({
        id: 20 + index,
        date: "2026-12-10",
        type: "Debit",
        category,
        usage: `${category} transaction`,
        amountRupees: 10,
      })),
    ];
    await renderFinance();

    expect(screen.getByText("Cashback")).toHaveClass("cat-cashback");
    expect(screen.getByText("Owners")).toHaveClass("cat-owners");
    expect(screen.getByText("Unclassified")).toHaveClass("cat-default");
    fireEvent.click(screen.getByRole("button", { name: "Debit" }));
    expect(screen.getByText("Monthly EMI")).toBeVisible();
    expect(screen.queryByText("Interest")).not.toBeInTheDocument();
  });

  it("registers a payment within the active month and updates the balance", async () => {
    await renderFinance();
    fireEvent.click(screen.getByRole("button", { name: "Register Payment" }));

    expect(
      screen.getByRole("button", { name: "Choose transaction date" }),
    ).toHaveTextContent(expectedDefaultPaymentDate(financeData.defaultMonth));
    fireEvent.click(screen.getByRole("button", { name: "Debit (Expense)" }));
    fireEvent.click(screen.getByRole("button", { name: "Payment Category" }));
    fireEvent.click(screen.getByRole("option", { name: "Monthly Parking" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Choose transaction date" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    expect(
      screen.getByRole("button", { name: "Friday, 1 January 2027" }),
    ).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
    fireEvent.click(screen.getByRole("button", { name: /15 December/ }));
    fireEvent.change(screen.getByLabelText("Usage / Description"), {
      target: { value: "  December parking  " },
    });
    fireEvent.change(screen.getByLabelText("Amount (₹)"), {
      target: { value: "125.50" },
    });
    submitPayment();
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(await screen.findByText("December parking")).toBeVisible();
    const accountSummary = screen.getByRole("region", {
      name: "Account summary",
    });
    expect(within(accountSummary).getByText("₹5,189.73")).toBeVisible();
    expect(within(accountSummary).getByText("₹4,679.73")).toBeVisible();
    expect(
      within(
        screen.getByRole("region", { name: "Monthly financial summary" }),
      ).getAllByText("-₹19,897.50").length,
    ).toBeGreaterThan(0);
  });

  it("edits a transaction and closes the form with its controls and Escape", async () => {
    await renderFinance();
    fireEvent.click(
      screen.getByRole("button", { name: "Edit transaction: Gopi - EMI" }),
    );
    expect(
      screen.getByRole("heading", { name: "Edit Transaction" }),
    ).toBeVisible();
    fireEvent.change(screen.getByLabelText("Usage / Description"), {
      target: { value: "Updated interest" },
    });
    fireEvent.change(screen.getByLabelText("Amount (₹)"), {
      target: { value: "75" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    expect(await screen.findByText("Updated interest")).toBeVisible();
    expect(screen.getByText("+₹75.00")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Register Payment" }));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Register Payment" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.mouseDown(dialog);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Enter" });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.mouseDown(dialog.parentElement);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("confirms active-month transaction deletion and reports delete errors", async () => {
    await renderFinance();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Delete transaction: Gopi - EMI",
      }),
    );
    expect(
      screen.getByRole("alertdialog", { name: "Delete this transaction?" }),
    ).toHaveTextContent("Delete Gopi - EMI?");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByText("Gopi - EMI")).toBeVisible();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Delete transaction: Gopi - EMI",
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Delete transaction" }));
    await waitFor(() =>
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
    );
    expect(screen.queryByText("Gopi - EMI")).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getAllByText("₹2,015.23").length).toBeGreaterThan(0),
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Delete transaction: Ajith - EMI",
      }),
    );
    financeData.transactions = financeData.transactions.filter(
      ({ usage }) => usage !== "Ajith - EMI",
    );
    fireEvent.click(screen.getByRole("button", { name: "Delete transaction" }));
    expect(
      await screen.findByRole("heading", {
        name: "We couldn’t complete that request.",
      }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Close error" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  });

  it("ignores repeated confirmation while a transaction deletion is pending", async () => {
    let resolveDelete;
    const deleteRequest = vi
      .spyOn(financeService, "deleteFinanceTransaction")
      .mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveDelete = resolve;
          }),
      );
    await renderFinance();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Delete transaction: Gopi - EMI",
      }),
    );
    const confirmButton = screen.getByRole("button", {
      name: "Delete transaction",
    });
    fireEvent.click(confirmButton);
    await waitFor(() => expect(confirmButton).toBeDisabled());

    invokeClickHandler(confirmButton);
    expect(deleteRequest).toHaveBeenCalledTimes(1);

    resolveDelete();
    await waitFor(() =>
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
    );
  });

  it("ignores zero and non-finite payment amounts", async () => {
    await renderFinance();
    fireEvent.click(screen.getByRole("button", { name: "Register Payment" }));
    const amountField = screen.getByLabelText("Amount (₹)");
    fireEvent.change(amountField, { target: { value: "0" } });
    submitPayment();
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    amountField.type = "text";
    fireEvent.change(amountField, { target: { value: "Infinity" } });
    amountField.type = "number";
    submitPayment();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.queryByText("Infinity")).not.toBeInTheDocument();
  });

  it("completes existing and new months, resets filters, and marks a closed month", async () => {
    await renderFinance();
    fireEvent.click(screen.getByRole("button", { name: "Debit" }));
    fireEvent.change(
      screen.getByRole("textbox", {
        name: "Search by usage, category, or date...",
      }),
      { target: { value: "parking" } },
    );
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Complete Month & Start Next",
      }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Choose finance period" }),
      ).toHaveTextContent("January 2027"),
    );
    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(
      screen.getByRole("textbox", {
        name: "Search by usage, category, or date...",
      }),
    ).toHaveValue("");

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Complete Month & Start Next",
      }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Choose finance period" }),
      ).toHaveTextContent("February 2027"),
    );
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Complete Month & Start Next",
      }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Choose finance period" }),
      ).toHaveTextContent("March 2027"),
    );

    await selectMonth("November 2026");
    const closedMonthButton = screen.getByRole("button", {
      name: "Month Completed",
    });
    expect(closedMonthButton).toBeDisabled();
    invokeClickHandler(closedMonthButton);
    expect(
      screen.getByRole("button", { name: "Choose finance period" }),
    ).toHaveTextContent("November 2026");
  });

  it("uses a prior month ledger balance and handles an empty month configuration", async () => {
    financeData.months = financeData.months.map((monthConfig) =>
      monthConfig.month === "2026-10"
        ? { ...monthConfig, openingBalanceRupees: 1000 }
        : monthConfig.month === "2026-09"
          ? { ...monthConfig, isClosed: undefined }
          : monthConfig,
    );
    financeData.transactions = [
      ...financeData.transactions,
      {
        id: 30,
        date: "2026-10-05",
        type: "Credit",
        category: "Interest",
        usage: "October interest",
        amountRupees: 100,
      },
      {
        id: 31,
        date: "2026-10-06",
        type: "Debit",
        category: "Owners",
        usage: "October expense",
        amountRupees: 25,
      },
    ];
    const { unmount } = await renderFinance();
    await selectMonth("October 2026");
    expect(screen.getByText("₹4,805.23")).toBeVisible();
    expect(screen.getByText("₹5,315.23")).toBeVisible();
    expect(
      within(
        screen.getByRole("region", {
          name: "Closing balance of October 2026",
        }),
      ).getByText("₹3,769.07"),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Month Completed" }),
    ).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: "Register Payment" }),
    ).not.toBeInTheDocument();
    await selectMonth("September 2026");
    const closedHistoricalMonthButton = screen.getByRole("button", {
      name: "Month Completed",
    });
    expect(closedHistoricalMonthButton).toBeDisabled();
    invokeClickHandler(closedHistoricalMonthButton);
    unmount();

    financeData.months = [];
    financeData.transactions = [];
    render(<Finance />);
    expect(
      await screen.findByRole("heading", {
        name: "We couldn’t complete that request.",
      }),
    ).toBeVisible();
  });

  it("handles missing category configuration without breaking the form", async () => {
    financeCategories.Debit = undefined;
    await renderFinance();
    fireEvent.click(screen.getByRole("button", { name: "Register Payment" }));
    fireEvent.click(screen.getByRole("button", { name: "Debit (Expense)" }));
    fireEvent.click(screen.getByRole("button", { name: "Payment Category" }));
    expect(
      screen.getByRole("listbox", { name: "Payment Category" }),
    ).toBeVisible();
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
    submitPayment();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Choose a payment category.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens the payment calendar within the selected month", async () => {
    financeData.defaultTransactionDate = "";
    await renderFinance();
    fireEvent.click(screen.getByRole("button", { name: "Register Payment" }));

    expect(
      screen.getByRole("button", { name: "Choose transaction date" }),
    ).toHaveTextContent(expectedDefaultPaymentDate(financeData.defaultMonth));
    fireEvent.click(
      screen.getByRole("button", { name: "Choose transaction date" }),
    );
    expect(
      screen.getByRole("heading", { name: "December 2026" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Tuesday, 1 December 2026" }),
    ).not.toBeDisabled();
  });

  it("uses the active month start when today is outside that month", async () => {
    await renderFinance();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-01-15T12:00:00.000Z"));
    try {
      fireEvent.click(screen.getByRole("button", { name: "Register Payment" }));
      expect(
        screen.getByRole("button", { name: "Choose transaction date" }),
      ).toHaveTextContent("01-12-2026");
    } finally {
      vi.useRealTimers();
    }
  });
});
