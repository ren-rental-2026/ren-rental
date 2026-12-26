/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAdminContent } from "../shared/admin-content-context.js";
import CalendarDatePicker from "../../../components/CalendarDatePicker/CalendarDatePicker.jsx";
import {
  AdminRecordsFilters,
  AdminRecordsSummary,
} from "../shared/records/AdminRecordsComponents.jsx";
import AdminHeader from "../layout/AdminHeader.jsx";
import AdminRecordsMonthPicker from "../shared/records/AdminRecordsMonthPicker.jsx";
import { DropdownField } from "../shared/AdminFormComponents.jsx";
import FinanceLedgerPreview from "./FinanceLedgerPreview.jsx";
import AdminContentLoading from "../shared/AdminContentLoading.jsx";
import ApiErrorScreen from "../../../components/ApiErrorScreen/ApiErrorScreen.jsx";
import {
  completeFinanceMonth,
  createFinanceTransaction,
  deleteFinanceTransaction,
  getFinanceLedger,
  getFinanceLedgerPage,
  updateFinanceTransaction,
} from "../../../services/admin/finance.js";
import "./Finance.scss";
import { useDialogFocus } from "../shared/use-dialog-focus.js";
import { useAdminPermission } from "../shared/admin-content-context.js";
import { textError, isCalendarDate } from "../../../utils/input-validation.js";
import usePendingSubmission from "../shared/use-pending-submission.js";
import PendingSubmission from "../shared/PendingSubmission.jsx";
import {
  defaultPaymentDate,
  formatDate,
  formatMonth,
  formatPaymentDate,
  formatRupees,
  getCategoryClass,
  monthEnd,
  monthStart,
  shiftMonth,
} from "./finance-utils.js";

const EMPTY_FINANCE_LIST = Object.freeze([]);

function PaymentModal({
  copy,
  isEditing,
  payment,
  setPayment,
  selectedMonth,
  error,
  isSaving,
  onClose,
  onSubmit,
}) {
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const categories = copy.paymentModal.categories;

  const dialogRef = useDialogFocus(true, () => {
    if (!isSaving) onClose();
  });

  const typeCategories = categories[payment.type] ?? [];
  const categoryOptions = typeCategories.map((category) => ({
    label: category,
    value: category,
  }));

  return (
    <div
      className="finance-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-labelledby="finance-modal-title"
        aria-modal="true"
        className="finance-payment-modal ambient-gold-shadow"
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
      >
        <div className="finance-modal-accent" aria-hidden="true" />
        <form className="finance-payment-form" onSubmit={onSubmit}>
          <header className="finance-modal-header">
            <div>
              <p className="finance-modal-eyebrow">
                Finance Ledger // {isEditing ? "Edit Entry" : "New Entry"}
              </p>
              <h2
                className="font-headline-md text-headline-md font-semibold text-on-surface"
                id="finance-modal-title"
              >
                {isEditing
                  ? copy.paymentModal.editTitle
                  : copy.paymentModal.registerTitle}
              </h2>
            </div>
            <button
              aria-label="Close payment form"
              className="finance-modal-close"
              onClick={onClose}
              type="button"
            >
              <span aria-hidden="true">×</span>
            </button>
          </header>
          <fieldset className="finance-payment-type-fieldset">
            <legend
              className="finance-form-label"
              id="finance-payment-type-label"
            >
              {copy.paymentModal.paymentType}
            </legend>
            <div
              aria-labelledby="finance-payment-type-label"
              className="finance-payment-type-toggle"
              role="group"
            >
              {[
                {
                  value: "Credit",
                  label: "Credit (Income)",
                  icon: "south_west",
                },
                {
                  value: "Debit",
                  label: "Debit (Expense)",
                  icon: "north_east",
                },
              ].map(({ value, label, icon }) => (
                <button
                  aria-pressed={payment.type === value}
                  className={`finance-payment-type-option${
                    payment.type === value
                      ? ` is-selected is-${value.toLowerCase()}`
                      : ` is-${value.toLowerCase()}`
                  }`}
                  key={value}
                  onClick={() =>
                    setPayment((current) => ({
                      ...current,
                      type: value,
                      category: categories[value]?.[0] ?? "",
                    }))
                  }
                  type="button"
                >
                  <span
                    className="finance-payment-type-dot"
                    aria-hidden="true"
                  />
                  <span
                    className="material-symbols-outlined"
                    aria-hidden="true"
                  >
                    {icon}
                  </span>
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="finance-modal-two-column">
            <div className="finance-payment-category">
              <DropdownField
                label={copy.paymentModal.paymentCategory}
                onChange={(category) =>
                  setPayment((current) => ({ ...current, category }))
                }
                options={categoryOptions}
                placeholder={copy.paymentModal.paymentCategory}
                value={payment.category}
              />
            </div>
            <div className="finance-payment-date">
              <label
                className="finance-form-label"
                htmlFor="finance-payment-date"
              >
                {copy.paymentModal.date}
              </label>
              <CalendarDatePicker
                date={payment.date}
                id="finance-payment-date"
                isOpen={isDatePickerOpen}
                label="transaction"
                formatDate={formatPaymentDate}
                calendarIcon="calendar_today"
                labels={{
                  chooseDatePrefix: "Choose",
                  chooseDateSuffix: "date",
                  dialogSuffix: "calendar",
                  placeholder: "Select date",
                }}
                maxDate={monthEnd(selectedMonth)}
                minDate={monthStart(selectedMonth)}
                onDateChange={(date) =>
                  setPayment((current) => ({ ...current, date }))
                }
                onOpenChange={setIsDatePickerOpen}
              />
            </div>
          </div>
          <div className="finance-amount-field">
            <label
              className="finance-form-label"
              htmlFor="finance-payment-usage"
            >
              {copy.paymentModal.usage}
            </label>
            <input
              autoComplete="off"
              className="finance-form-control"
              id="finance-payment-usage"
              maxLength={120}
              onChange={(event) =>
                setPayment((current) => ({
                  ...current,
                  usage: event.target.value,
                }))
              }
              placeholder={copy.paymentModal.usagePlaceholder}
              required
              type="text"
              value={payment.usage}
            />
          </div>
          <div className="finance-amount-field">
            <label
              className="finance-form-label"
              htmlFor="finance-payment-amount"
            >
              {copy.paymentModal.amount}
            </label>
            <div className="finance-amount-control">
              <span
                aria-hidden="true"
                className={`finance-amount-currency is-${payment.type.toLowerCase()}`}
              >
                ₹
              </span>
              <input
                className="finance-amount-input"
                id="finance-payment-amount"
                min="0.01"
                onChange={(event) =>
                  setPayment((current) => ({
                    ...current,
                    amount: event.target.value,
                  }))
                }
                placeholder={copy.paymentModal.amountPlaceholder}
                required
                step="0.01"
                type="number"
                value={payment.amount}
              />
              <div className="finance-amount-badges">
                <span
                  className={`finance-transaction-badge is-${payment.type.toLowerCase()}`}
                >
                  {payment.type === "Credit" ? "+ CREDIT" : "- DEBIT"}
                </span>
                <span className="finance-currency-badge">INR</span>
              </div>
            </div>
          </div>
          {error && (
            <p className="finance-form-error" role="alert">
              {error}
            </p>
          )}
          <footer className="finance-modal-actions">
            <p className="finance-balance-note">
              <span className="material-symbols-outlined" aria-hidden="true">
                sync
              </span>
              Auto-updates monthly balance
            </p>
            <div className="finance-modal-action-buttons">
              <button
                className="finance-cancel-button"
                onClick={onClose}
                type="button"
              >
                {copy.paymentModal.cancel}
              </button>
              <button
                className="finance-primary-button"
                disabled={isSaving}
                type="submit"
              >
                {isEditing
                  ? copy.paymentModal.saveChanges
                  : copy.header.primaryActionLabel}
              </button>
            </div>
          </footer>
        </form>
      </section>
    </div>
  );
}

export default function Finance() {
  const copy = useAdminContent().screens.finance;
  const canWrite = useAdminPermission("finance:write");
  const categories = copy.paymentModal.categories;
  const [ledger, setLedger] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState(null);
  const [ledgerError, setLedgerError] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [activeFilter, setActiveFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [previewReport, setPreviewReport] = useState(null);
  const [isPreparingReport, setIsPreparingReport] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deletingTransaction, setDeletingTransaction] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const deleteDialogRef = useDialogFocus(Boolean(deletingTransaction), () => {
    if (!isDeleting) setDeletingTransaction(null);
  });
  const transactionSubmission = usePendingSubmission("finance-transaction");
  const loadedLedgerRef = useRef(null);
  const [formError, setFormError] = useState("");
  const [payment, setPayment] = useState({
    type: "Credit",
    category: categories.Credit[0],
    date: "",
    usage: "",
    amount: "",
  });
  const loadLedger = useCallback(
    async (month, signal, requestRefreshKey, page, type, search) => {
      setLedgerError(null);
      try {
        const data = await getFinanceLedgerPage(
          { month, page, pageSize: 20, type, search },
          signal,
        );
        if (signal?.aborted) return;
        loadedLedgerRef.current = {
          month: data.selectedMonth,
          refreshKey: requestRefreshKey,
          page,
          type,
          search,
        };
        if (page > Math.max(1, data.pagination.totalPages)) {
          setPage(Math.max(1, data.pagination.totalPages));
          return;
        }
        setLedger(data);
        if (!month) setSelectedMonth(data.selectedMonth);
      } catch (error) {
        if (!signal?.aborted) setLedgerError(error);
      } finally {
        if (!signal?.aborted) setIsLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (
      selectedMonth &&
      loadedLedgerRef.current?.month === selectedMonth &&
      loadedLedgerRef.current?.refreshKey === refreshKey &&
      loadedLedgerRef.current?.page === page &&
      loadedLedgerRef.current?.type === activeFilter &&
      loadedLedgerRef.current?.search === searchQuery
    ) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(
      () =>
        loadLedger(
          selectedMonth,
          controller.signal,
          refreshKey,
          page,
          activeFilter,
          searchQuery,
        ),
      150,
    );
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [loadLedger, refreshKey, selectedMonth, page, activeFilter, searchQuery]);

  const account = ledger?.account;
  const transactions = ledger?.transactions ?? EMPTY_FINANCE_LIST;
  const months = ledger?.months ?? EMPTY_FINANCE_LIST;
  const pageCount = Math.max(1, ledger?.pagination?.totalPages ?? 1);
  const totals = {
    Credit: ledger?.summary.totalCreditRupees ?? 0,
    Debit: ledger?.summary.totalDebitRupees ?? 0,
  };
  const netFlow = ledger?.summary.netFlowRupees ?? 0;
  const openingBalance =
    months.find(({ month }) => month === selectedMonth)?.openingBalanceRupees ??
    0;
  const selectedMonthClosingBalance = ledger?.summary.closingBalanceRupees ?? 0;
  const currentBalance = ledger?.currentBalanceRupees ?? 0;
  const availableBalance = ledger?.availableBalanceRupees ?? 0;
  const lastMonthClosingBalance = ledger?.lastMonthClosingBalanceRupees ?? 0;
  const monthOptions = useMemo(
    () =>
      [...months].sort((left, right) => left.month.localeCompare(right.month)),
    [months],
  );
  const monthPickerOptions = useMemo(
    () =>
      monthOptions.map(({ month }) => ({
        value: month,
        label: formatMonth(month),
      })),
    [monthOptions],
  );
  const filteredTransactions = transactions;

  async function openPreview() {
    if (isPreparingReport || !selectedMonth) return;
    setIsPreparingReport(true);
    try {
      const report = await getFinanceLedger(selectedMonth);
      setPreviewReport(report);
      setIsPreviewOpen(true);
    } catch (error) {
      setLedgerError(error);
    } finally {
      setIsPreparingReport(false);
    }
  }

  function openRegisterModal() {
    if (transactionSubmission.pending) {
      return;
    }
    setEditingId(null);
    setFormError("");
    setPayment({
      type: "Credit",
      category: categories.Credit[0],
      date: defaultPaymentDate(selectedMonth),
      usage: "",
      amount: "",
    });
    setIsModalOpen(true);
  }

  function openEditModal(transaction) {
    setEditingId(transaction.id);
    setFormError("");
    setPayment({
      type: transaction.type,
      category: transaction.category,
      date: transaction.date,
      usage: transaction.usage,
      amount: String(transaction.amountRupees),
    });
    setIsModalOpen(true);
  }

  function closeModal() {
    setIsModalOpen(false);
    setFormError("");
  }

  const closePreview = useCallback(() => setIsPreviewOpen(false), []);

  function refreshLedger() {
    setIsLoading(true);
    setRefreshKey((key) => key + 1);
  }

  async function savePayment(event) {
    event.preventDefault();
    if (isSaving) return;
    if (editingId === null && transactionSubmission.pending) {
      await recoverTransaction();
      return;
    }
    const amountRupees = Number(payment.amount);
    if (!payment.category) {
      setFormError("Choose a payment category.");
      return;
    }
    if (!payment.date.startsWith(`${selectedMonth}-`)) {
      setFormError(copy.paymentModal.dateValidation);
      return;
    }
    const validation =
      textError(payment.category, "Category", 60, 1) ||
      textError(payment.usage, "Description", 120, 1);
    if (validation) {
      setFormError(validation);
      return;
    }
    if (!isCalendarDate(payment.date)) {
      setFormError(copy.paymentModal.dateValidation);
      return;
    }
    if (
      !Number.isFinite(amountRupees) ||
      amountRupees < 0.01 ||
      amountRupees > 20_000_000 ||
      Math.abs(amountRupees * 100 - Math.round(amountRupees * 100)) >= 1e-6
    ) {
      setFormError("Enter a positive amount with up to two decimal places.");
      return;
    }

    const payload = {
      ...(editingId === null
        ? {
            month: selectedMonth,
            requestId: crypto.randomUUID(),
          }
        : {}),
      date: payment.date,
      type: payment.type,
      category: payment.category,
      description: payment.usage.trim(),
      amountRupees,
    };
    setIsSaving(true);
    try {
      if (editingId === null)
        await transactionSubmission.run(payload, createFinanceTransaction);
      else await updateFinanceTransaction(editingId, payload);
      closeModal();
      refreshLedger();
    } catch (error) {
      setFormError(error.message || "Could not save this transaction.");
    } finally {
      setIsSaving(false);
    }
  }

  async function recoverTransaction() {
    if (transactionSubmission.busy.current) return;
    setIsSaving(true);
    try {
      await transactionSubmission.run(
        transactionSubmission.original,
        createFinanceTransaction,
      );
      closeModal();
      refreshLedger();
    } catch (error) {
      if (isModalOpen)
        setFormError(error.message || "Could not save this transaction.");
      else setLedgerError(error);
    } finally {
      setIsSaving(false);
    }
  }

  async function completeMonth() {
    if (!ledger?.canCompleteMonth || isSaving) return;
    setIsSaving(true);
    try {
      const result = await completeFinanceMonth(selectedMonth);
      setIsLoading(true);
      setPage(1);
      setSelectedMonth(result.nextMonth);
      setActiveFilter("All");
      setSearchQuery("");
    } catch (error) {
      setLedgerError(error);
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteTransaction() {
    if (!deletingTransaction || !ledger?.canCompleteMonth || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteFinanceTransaction(deletingTransaction.id);
      setDeletingTransaction(null);
      refreshLedger();
    } catch (error) {
      setLedgerError(error);
    } finally {
      setIsDeleting(false);
    }
  }

  const isMonthClosed = ledger?.isMonthClosed ?? true;
  const previousMonth = selectedMonth
    ? shiftMonth(selectedMonth)
    : selectedMonth;

  if (ledgerError && !ledger)
    return (
      <ApiErrorScreen blocking error={ledgerError} onRetry={refreshLedger} />
    );
  if (isLoading)
    return (
      <section className="admin-records-page finance-page">
        <AdminHeader
          breadcrumbTrail="finance"
          header={{
            title: copy.header.title,
            description: copy.header.description,
          }}
          actions={[]}
          showBadge={false}
          showExport={false}
        />
        <AdminContentLoading label="Loading finance ledger…" />
      </section>
    );
  if (!ledger || !account) return null;

  return (
    <section className="admin-records-page finance-page">
      <div className="flex flex-col w-full pb-16">
        <AdminHeader
          breadcrumbTrail="finance"
          header={{
            title: copy.header.title,
            description: copy.header.description,
            createLabel: copy.header.primaryActionLabel,
            createIcon: "add",
          }}
          actions={
            isMonthClosed || !canWrite
              ? []
              : [
                  {
                    id: "register-payment",
                    icon: "add",
                    label: copy.header.primaryActionLabel,
                    variant: "primary",
                    onClick: openRegisterModal,
                  },
                ]
          }
          showBadge={false}
          showExport={false}
        />

        {canWrite && (
          <PendingSubmission
            label="Finance transaction"
            recovery={transactionSubmission}
            busy={isSaving}
            onRetry={recoverTransaction}
          />
        )}
        {ledgerError && (
          <ApiErrorScreen
            error={ledgerError}
            onClose={() => setLedgerError(null)}
            onRetry={refreshLedger}
          />
        )}

        <section aria-label="Account summary">
          <AdminRecordsSummary
            cards={[
              {
                label: copy.accountSummary.availableBalance,
                value: formatRupees(availableBalance),
                valueClass: "text-primary",
                icon: "account_balance_wallet",
                left: `${copy.accountSummary.availableBalanceDescription}: ${formatRupees(currentBalance)} − ${formatRupees(account.minimumBalanceRupees)} = ${formatRupees(availableBalance)}`,
              },
              {
                label: copy.accountSummary.currentBalance,
                value: formatRupees(currentBalance),
                icon: "account_balance",
                left: `${copy.accountSummary.currentBalanceDescription} ${formatRupees(account.minimumBalanceRupees)}`,
              },
              {
                label: copy.accountSummary.lastMonthClosingBalance,
                value: formatRupees(lastMonthClosingBalance),
                icon: "history",
                left: `${copy.accountSummary.carriedForwardPrefix} ${formatMonth(previousMonth)}`,
              },
              {
                label: copy.accountSummary.accountHolderAndBank,
                value: account.holderName,
                icon: "person",
                left: `${account.bankName} • ${account.accountLabel}`,
              },
            ]}
          />
        </section>

        <section aria-label="Monthly financial summary">
          <AdminRecordsSummary
            columns={3}
            cards={[
              {
                label: copy.monthlySummary.totalCredit,
                value: `+${formatRupees(totals.Credit)}`,
                valueClass: "text-emerald-400",
                icon: "south_west",
              },
              {
                label: copy.monthlySummary.totalDebit,
                value: `-${formatRupees(totals.Debit)}`,
                valueClass: "text-rose-400",
                icon: "north_east",
              },
              {
                label: copy.monthlySummary.netMonthlyFlow,
                value: `${netFlow >= 0 ? "+" : "-"}${formatRupees(Math.abs(netFlow))}`,
                valueClass: netFlow >= 0 ? "text-emerald-400" : "text-rose-400",
                icon: "swap_vert",
              },
            ]}
          />
        </section>

        <AdminRecordsFilters
          search={{
            id: "finance-transaction-search",
            placeholder: copy.filters.searchPlaceholder,
          }}
          query={searchQuery}
          setSearch={(value) => {
            setPage(1);
            setSearchQuery(value);
          }}
          tabs={[
            { value: "All", label: copy.filters.all },
            { value: "Credit", label: copy.filters.credit },
            { value: "Debit", label: copy.filters.debit },
          ]}
          status={activeFilter}
          setStatus={(value) => {
            setPage(1);
            setActiveFilter(value);
          }}
          wrapTabs
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="finance-live-note">
              <span className="material-symbols-outlined" aria-hidden="true">
                info
              </span>
              {copy.filters.liveBalanceNotice}
            </span>
            <AdminRecordsMonthPicker
              key={selectedMonth.slice(0, 4)}
              allowAll={false}
              options={monthPickerOptions}
              title="finance period"
              value={selectedMonth}
              onChange={(month) => {
                setIsLoading(true);
                setPage(1);
                setSelectedMonth(month);
              }}
            />
            <button
              className="finance-download-button"
              onClick={openPreview}
              disabled={isPreparingReport}
              type="button"
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                download
              </span>
              {copy.filters.downloadPreviewLabel}
            </button>
          </div>
        </AdminRecordsFilters>

        <section
          aria-label="Monthly transactions"
          className="finance-transactions-panel mt-4"
        >
          <div className="finance-table-scroll">
            <table className="finance-table">
              <thead>
                <tr>
                  <th scope="col">{copy.table.date}</th>
                  <th scope="col">{copy.table.type}</th>
                  <th scope="col">{copy.table.category}</th>
                  <th scope="col">{copy.table.usage}</th>
                  <th className="text-right" scope="col">
                    {copy.table.amount}
                  </th>
                  <th className="text-right" scope="col">
                    {copy.table.action}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredTransactions.length === 0 ? (
                  <tr>
                    <td className="finance-empty-state" colSpan="6">
                      {copy.table.empty}
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map((transaction) => {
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
                        <td className="text-right">
                          {canWrite &&
                            ledger.canCompleteMonth &&
                            !isMonthClosed && (
                              <div className="inline-flex items-center justify-end gap-1">
                                <button
                                  aria-label={`${copy.table.editTransaction}: ${transaction.usage}`}
                                  className="finance-edit-button"
                                  onClick={() => openEditModal(transaction)}
                                  title={copy.table.editTransaction}
                                  type="button"
                                >
                                  <span
                                    className="material-symbols-outlined text-[18px]"
                                    aria-hidden="true"
                                  >
                                    edit
                                  </span>
                                </button>
                                <button
                                  aria-label={`${copy.table.deleteTransaction}: ${transaction.usage}`}
                                  className="finance-delete-button"
                                  onClick={() =>
                                    setDeletingTransaction(transaction)
                                  }
                                  title={copy.table.deleteTransaction}
                                  type="button"
                                >
                                  <span
                                    className="material-symbols-outlined text-[18px]"
                                    aria-hidden="true"
                                  >
                                    delete
                                  </span>
                                </button>
                              </div>
                            )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <nav
            aria-label="Finance transaction pages"
            className="admin-records-pagination"
          >
            <div className="admin-records-page-navigation">
              <button
                type="button"
                className="admin-records-page-navigation-button"
                aria-label="Previous page"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                ‹
              </button>
              <span aria-live="polite">
                Page {page} / {pageCount}
              </span>
              <button
                type="button"
                className="admin-records-page-navigation-button"
                aria-label="Next page"
                disabled={page >= pageCount}
                onClick={() => setPage(page + 1)}
              >
                ›
              </button>
            </div>
          </nav>
        </section>

        <section
          aria-label={`Closing balance of ${formatMonth(selectedMonth)}`}
          className="finance-closing-card ambient-gold-glow mt-6"
        >
          <div>
            <div className="font-label-caps text-label-caps text-on-surface-variant/70">
              {copy.closing.titlePrefix} {formatMonth(selectedMonth)}
            </div>
            <div className="mt-1 font-headline-md text-2xl font-semibold text-primary">
              {formatRupees(selectedMonthClosingBalance)}
            </div>
            <div className="mt-1 text-xs text-on-surface-variant/70">
              {copy.closing.lastMonthClosingPrefix} (
              {formatRupees(openingBalance)}) + {copy.closing.creditsLabel} (
              {formatRupees(totals.Credit)}) - {copy.closing.debitsLabel} (
              {formatRupees(totals.Debit)})
            </div>
          </div>
          <button
            className="finance-primary-button whitespace-nowrap"
            disabled={!canWrite || !ledger.canCompleteMonth || isSaving}
            onClick={completeMonth}
            type="button"
          >
            <span
              className="material-symbols-outlined text-[18px]"
              aria-hidden="true"
            >
              check_circle
            </span>
            <span>
              {isMonthClosed
                ? copy.closing.monthCompleted
                : copy.closing.completeMonth}
            </span>
          </button>
        </section>

        {isModalOpen && (
          <PaymentModal
            copy={copy}
            error={formError}
            isEditing={editingId !== null}
            onClose={closeModal}
            onSubmit={savePayment}
            payment={payment}
            selectedMonth={selectedMonth}
            setPayment={setPayment}
            isSaving={isSaving}
          />
        )}
        {deletingTransaction && (
          <div className="finance-modal-backdrop">
            <section
              aria-labelledby="finance-delete-title"
              aria-modal="true"
              className="finance-payment-modal finance-delete-dialog"
              ref={deleteDialogRef}
              tabIndex={-1}
              role="alertdialog"
            >
              <div className="finance-modal-accent" />
              <div className="finance-delete-content">
                <p className="finance-modal-eyebrow">
                  {copy.table.deleteTransaction}
                </p>
                <h2 id="finance-delete-title">
                  {copy.table.deleteConfirmationTitle}
                </h2>
                <p className="finance-delete-description">
                  {copy.table.deleteConfirmationMessage.replace(
                    "{usage}",
                    deletingTransaction.usage,
                  )}
                </p>
                <div className="finance-delete-actions">
                  <button
                    className="finance-secondary-button"
                    disabled={isDeleting}
                    onClick={() => setDeletingTransaction(null)}
                    type="button"
                  >
                    {copy.table.cancelDelete}
                  </button>
                  <button
                    className="finance-primary-button finance-delete-confirm"
                    disabled={isDeleting}
                    onClick={deleteTransaction}
                    type="button"
                  >
                    {isDeleting
                      ? copy.table.deletingTransaction
                      : copy.table.confirmDeleteTransaction}
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}
        {isPreviewOpen && previewReport && (
          <FinanceLedgerPreview
            account={account}
            availableBalance={availableBalance}
            closingBalance={previewReport.summary.closingBalanceRupees}
            copy={{
              ...copy.preview,
              ...copy.preview.table,
              availableBalance: copy.accountSummary.availableBalance,
              availableBalanceDescription:
                copy.accountSummary.availableBalanceDescription,
              currentBalance: copy.accountSummary.currentBalance,
              currentBalanceDescription:
                copy.accountSummary.currentBalanceDescription,
              lastMonthClosingBalance:
                copy.accountSummary.lastMonthClosingBalance,
              accountHolderAndBank: copy.accountSummary.accountHolderAndBank,
              carriedForwardPrefix: copy.accountSummary.carriedForwardPrefix,
              totalCredit: copy.monthlySummary.totalCredit,
              totalDebit: copy.monthlySummary.totalDebit,
              netMonthlyFlow: copy.monthlySummary.netMonthlyFlow,
              closingTitle: copy.closing.titlePrefix,
              openingBalanceLabel: copy.closing.lastMonthClosingPrefix,
            }}
            currentBalance={previewReport.currentBalanceRupees}
            lastMonthClosingBalance={
              previewReport.lastMonthClosingBalanceRupees
            }
            minimumBalance={previewReport.account.minimumBalanceRupees}
            monthLabel={formatMonth(previewReport.selectedMonth)}
            netFlow={previewReport.summary.netFlowRupees}
            onClose={closePreview}
            openingBalance={
              previewReport.months.find(
                ({ month }) => month === previewReport.selectedMonth,
              )?.openingBalanceRupees ?? 0
            }
            previousMonthLabel={formatMonth(
              shiftMonth(previewReport.selectedMonth),
            )}
            transactions={previewReport.transactions}
            totals={{
              Credit: previewReport.summary.totalCreditRupees,
              Debit: previewReport.summary.totalDebitRupees,
            }}
          />
        )}
      </div>
    </section>
  );
}
