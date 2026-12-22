/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { AdminRecordsSummary } from "../shared/records/AdminRecordsComponents.jsx";

function formatRupees(amount) {
  return `₹${Number(amount).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(dateValue) {
  const [year, month, day] = dateValue.split("-").map(Number);
  return `${month}/${day}/${String(year).slice(-2)}`;
}

function getCategoryClass(category) {
  const normalized = category.toLowerCase();
  if (normalized.includes("interest")) return "cat-interest";
  if (normalized.includes("emi")) return "cat-emi";
  if (normalized.includes("customer")) return "cat-customer";
  if (normalized.includes("parking")) return "cat-parking";
  if (normalized.includes("cashback")) return "cat-cashback";
  if (normalized.includes("owner")) return "cat-owners";
  return "cat-default";
}

export default function FinanceLedgerPreview({
  account,
  availableBalance,
  closingBalance,
  copy,
  currentBalance,
  lastMonthClosingBalance,
  monthLabel,
  minimumBalance,
  netFlow,
  onClose,
  openingBalance,
  previousMonthLabel,
  transactions,
  totals,
}) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  const orderedTransactions = [...transactions].sort(
    (left, right) =>
      left.date.localeCompare(right.date) ||
      String(left.id).localeCompare(String(right.id), undefined, {
        numeric: true,
      }),
  );

  function handleDownload() {
    const printStyle = document.createElement("style");
    printStyle.dataset.financePrint = "true";
    printStyle.textContent = "@page { size: A4 landscape; margin: 0; }";
    document.head.appendChild(printStyle);
    const cleanup = () => {
      printStyle.remove();
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.print();
  }

  const accountCards = [
    {
      label: copy.availableBalance,
      value: formatRupees(availableBalance),
      valueClass: "text-primary",
      icon: "account_balance_wallet",
      left: copy.availableBalanceDescription,
    },
    {
      label: copy.currentBalance,
      value: formatRupees(currentBalance),
      icon: "account_balance",
      left: `${copy.currentBalanceDescription} ${formatRupees(minimumBalance)}`,
    },
    {
      label: copy.lastMonthClosingBalance,
      value: formatRupees(lastMonthClosingBalance),
      icon: "history",
      left: `${copy.carriedForwardPrefix} ${previousMonthLabel}`,
    },
    {
      label: copy.accountHolderAndBank,
      value: account.holderName,
      icon: "person",
      left: `${account.bankName} • ${account.accountLabel}`,
    },
  ];
  const monthlyCards = [
    {
      label: copy.totalCredit,
      value: `+${formatRupees(totals.Credit)}`,
      valueClass: "text-emerald-400",
      icon: "south_west",
    },
    {
      label: copy.totalDebit,
      value: `-${formatRupees(totals.Debit)}`,
      valueClass: "text-rose-400",
      icon: "north_east",
    },
    {
      label: copy.netMonthlyFlow,
      value: `${netFlow >= 0 ? "+" : "-"}${formatRupees(Math.abs(netFlow))}`,
      valueClass: netFlow >= 0 ? "text-emerald-400" : "text-rose-400",
      icon: "swap_vert",
    },
  ];
  const monthName = monthLabel.split(" ")[0];
  const currentYear = new Date().getFullYear();

  return createPortal(
    <div className="finance-preview-overlay">
      <section
        aria-label={`${copy.accountSummary} · ${monthLabel}`}
        aria-modal="true"
        className="finance-preview-dialog"
        role="dialog"
      >
        <div className="finance-preview-toolbar">
          <div className="finance-preview-toolbar-copy">
            <span className="finance-preview-toolbar-eyebrow">
              {monthLabel}
            </span>
            <h1>{copy.documentLabel} Preview</h1>
          </div>
          <div className="finance-preview-actions">
            <button
              className="finance-primary-button"
              onClick={handleDownload}
              type="button"
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                download
              </span>
              {copy.download}
            </button>
            <button
              aria-label={copy.close}
              className="finance-preview-icon-close"
              onClick={onClose}
              type="button"
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                close
              </span>
            </button>
          </div>
        </div>
        <main className="finance-preview-report admin-records-page finance-page">
          <header className="finance-preview-document-header">
            <div className="finance-preview-brand">
              <span className="material-symbols-outlined" aria-hidden="true">
                directions_car
              </span>
              <strong>{copy.brandName || "Ren Rental"}</strong>
              <span
                className="finance-preview-brand-divider"
                aria-hidden="true"
              >
                |
              </span>
              <span className="finance-preview-brand-tagline">
                {copy.brandTagline || "Premium self-drive rentals"}
              </span>
            </div>
            <div className="finance-preview-document-title">
              <span>{copy.documentLabel || "Finance Ledger"}</span>
              <strong>
                {monthName} Payments - {currentYear}
              </strong>
            </div>
          </header>

          <section
            aria-label={copy.accountSummary}
            className="finance-preview-account-summary"
          >
            <AdminRecordsSummary cards={accountCards} />
          </section>

          <section
            aria-label={copy.monthlySummary}
            className="finance-preview-monthly-summary"
          >
            <AdminRecordsSummary cards={monthlyCards} columns={3} />
          </section>

          <section
            aria-label={`${copy.transactions} · ${monthLabel}`}
            className="finance-transactions-panel mt-6"
          >
            <div className="finance-table-scroll">
              <table className="finance-table" data-print-actions="exclude">
                <colgroup>
                  <col className="finance-column-date" />
                  <col className="finance-column-type" />
                  <col className="finance-column-category" />
                  <col className="finance-column-usage" />
                  <col className="finance-column-amount" />
                </colgroup>
                <thead>
                  <tr>
                    <th scope="col">{copy.date}</th>
                    <th scope="col">{copy.type}</th>
                    <th scope="col">{copy.category}</th>
                    <th scope="col">{copy.usage}</th>
                    <th className="text-right" scope="col">
                      {copy.amount}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {orderedTransactions.length === 0 ? (
                    <tr>
                      <td className="finance-empty-state" colSpan="5">
                        {copy.empty}
                      </td>
                    </tr>
                  ) : (
                    orderedTransactions.map((transaction) => {
                      const isCredit = transaction.type === "Credit";
                      return (
                        <tr key={transaction.id}>
                          <td className="whitespace-nowrap">
                            {formatDate(transaction.date)}
                          </td>
                          <td>
                            <span
                              className={`finance-type-badge ${isCredit ? "is-credit" : "is-debit"}`}
                            >
                              <span aria-hidden="true">●</span>{" "}
                              {transaction.type.toUpperCase()}
                            </span>
                          </td>
                          <td>
                            <span
                              className={`finance-category-badge ${getCategoryClass(transaction.category)}`}
                            >
                              {transaction.category}
                            </span>
                          </td>
                          <td className="font-medium text-on-surface">
                            {transaction.usage}
                            {transaction.reference && (
                              <span className="mt-1 block text-[10px] font-normal tracking-wide text-on-surface-variant">
                                {transaction.reference}
                              </span>
                            )}
                          </td>
                          <td
                            className={`whitespace-nowrap text-right font-semibold ${isCredit ? "text-credit" : "text-debit"}`}
                          >
                            {isCredit ? "+" : "-"}
                            {formatRupees(transaction.amountRupees)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section
            aria-label={`${copy.closingTitle} ${monthLabel}`}
            className="finance-closing-card ambient-gold-glow mt-6"
          >
            <div className="finance-closing-details">
              <div className="font-label-caps text-label-caps text-on-surface-variant/70">
                {copy.closingTitle} {monthLabel}
              </div>
              <div className="mt-1 text-xs text-on-surface-variant/70">
                {copy.openingBalanceLabel} ({formatRupees(openingBalance)}) +{" "}
                {copy.totalCredit} ({formatRupees(totals.Credit)}) -{" "}
                {copy.totalDebit} ({formatRupees(totals.Debit)})
              </div>
            </div>
            <div className="finance-closing-total font-headline-md text-2xl font-semibold text-primary">
              {formatRupees(closingBalance)}
            </div>
          </section>
        </main>
      </section>
    </div>,
    document.body,
  );
}
