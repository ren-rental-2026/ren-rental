/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import FinanceLedgerPreview from "../../../src/pages/admin/finance/FinanceLedgerPreview";
import financeUi from "../../../src/data/admin/content/finance-content.json";

const copy = {
  ...financeUi.ui.preview,
  ...financeUi.ui.preview.table,
  closingTitle: "Closing Balance for",
  openingBalanceLabel: "Last Month Closing",
  totalCredit: "Total Credit",
  totalDebit: "Total Debit",
  availableBalance: "Available Balance",
  availableBalanceDescription: "Funds after minimum balance",
  currentBalance: "Current Balance",
  currentBalanceDescription: "Minimum balance",
  lastMonthClosingBalance: "Last Month Closing Balance",
  accountHolderAndBank: "Account Holder & Bank",
  carriedForwardPrefix: "Carried forward from",
  netMonthlyFlow: "Net Monthly Flow",
};

const baseProps = {
  account: {
    holderName: "Staff User",
    bankName: "IOB",
    accountLabel: "Primary Fleet",
  },
  availableBalance: 4805.23,
  closingBalance: 5315.23,
  copy,
  currentBalance: 5315.23,
  lastMonthClosingBalance: 3987.23,
  monthLabel: "December 2026",
  minimumBalance: 510,
  netFlow: 1328,
  onClose: vi.fn(),
  openingBalance: 3987.23,
  previousMonthLabel: "November 2026",
  totals: { Credit: 21100, Debit: 19772 },
};

afterEach(() => {
  vi.restoreAllMocks();
  document.body.style.overflow = "";
});

it("renders the finance statement, categories, ordered values and print lifecycle", () => {
  const onClose = vi.fn();
  const print = vi.spyOn(window, "print").mockImplementation(() => {});
  render(
    <FinanceLedgerPreview
      {...baseProps}
      onClose={onClose}
      transactions={[
        {
          id: 10,
          date: "2026-12-04",
          type: "Credit",
          category: "Owners",
          usage: "Owner transfer",
          amountRupees: 1,
        },
        {
          id: 2,
          date: "2026-12-04",
          type: "Credit",
          category: "Interest",
          usage: "Interest credit",
          amountRupees: 2,
          reference: "PAY-REF",
        },
        ...[
          "EMI Amount",
          "Customer Rent",
          "Monthly Parking",
          "Cashback",
          "Misc",
        ].map((category, index) => ({
          id: 20 + index,
          date: `2026-12-${String(index + 5).padStart(2, "0")}`,
          type: index === 1 ? "Debit" : "Credit",
          category,
          usage: category,
          amountRupees: index + 3,
        })),
      ]}
    />,
  );

  const dialog = screen.getByRole("dialog", {
    name: "Account balances and details · December 2026",
  });
  expect(document.body.style.overflow).toBe("hidden");
  expect(
    within(dialog).getByText(`December Payments - ${new Date().getFullYear()}`),
  ).toBeVisible();
  const rows = within(dialog).getAllByRole("row");
  expect(rows[1]).toHaveTextContent("Interest credit");
  expect(rows[1]).toHaveTextContent("PAY-REF");
  expect(rows.at(-1)).toHaveTextContent("Misc");
  expect(within(dialog).getAllByText("Interest")[0]).toHaveClass(
    "finance-category-badge",
    "cat-interest",
  );
  expect(within(dialog).getAllByText("EMI Amount")[0]).toHaveClass(
    "finance-category-badge",
    "cat-emi",
  );
  expect(within(dialog).getAllByText("Customer Rent")[0]).toHaveClass(
    "finance-category-badge",
    "cat-customer",
  );
  expect(within(dialog).getAllByText("Monthly Parking")[0]).toHaveClass(
    "finance-category-badge",
    "cat-parking",
  );
  expect(within(dialog).getAllByText("Cashback")[0]).toHaveClass(
    "finance-category-badge",
    "cat-cashback",
  );
  expect(within(dialog).getAllByText("Owners")[0]).toHaveClass(
    "finance-category-badge",
    "cat-owners",
  );
  expect(within(dialog).getAllByText("Misc")[0]).toHaveClass(
    "finance-category-badge",
    "cat-default",
  );

  fireEvent.click(
    within(dialog).getByRole("button", { name: "Download statement" }),
  );
  expect(print).toHaveBeenCalledOnce();
  expect(
    document.head.querySelector("style[data-finance-print]"),
  ).toHaveTextContent("A4 landscape");
  window.dispatchEvent(new Event("afterprint"));
  expect(document.head.querySelector("style[data-finance-print]")).toBeNull();
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Close preview" }),
  );
  expect(onClose).toHaveBeenCalledOnce();
});

it("shows the empty ledger state and closes from Escape", () => {
  const onClose = vi.fn();
  render(
    <FinanceLedgerPreview {...baseProps} onClose={onClose} transactions={[]} />,
  );
  expect(screen.getByText(copy.empty)).toBeVisible();
  fireEvent.keyDown(document, { key: "Escape" });
  expect(onClose).toHaveBeenCalledOnce();
});

it("uses fallback branding, styles negative flow and ignores unrelated keys", () => {
  const onClose = vi.fn();
  render(
    <FinanceLedgerPreview
      {...baseProps}
      copy={{ ...copy, brandName: "", brandTagline: "", documentLabel: "" }}
      netFlow={-12}
      onClose={onClose}
      transactions={[
        {
          id: 1,
          date: "2026-12-01",
          type: "Debit",
          category: "Other",
          usage: "Outflow",
          amountRupees: 12,
        },
      ]}
    />,
  );
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByText("Ren Rental")).toBeVisible();
  expect(within(dialog).getByText("Premium self-drive rentals")).toBeVisible();
  expect(within(dialog).getAllByText("Finance Ledger").length).toBeGreaterThan(
    0,
  );
  expect(
    within(
      within(dialog).getByRole("region", { name: copy.monthlySummary }),
    ).getByText("-₹12.00"),
  ).toHaveClass("text-rose-400");
  fireEvent.keyDown(document, { key: "Tab" });
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.keyDown(document, { key: "Escape" });
  expect(onClose).toHaveBeenCalledOnce();
});
