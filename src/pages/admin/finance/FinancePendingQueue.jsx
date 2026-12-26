import { useDialogFocus } from "../shared/use-dialog-focus.js";
import { useAdminPermission } from "../shared/admin-content-context.js";
import PendingSubmission from "../shared/PendingSubmission.jsx";
import { textError, isCalendarDate } from "../../../utils/input-validation.js";
import usePendingSubmission from "../shared/use-pending-submission.js";
import AdminContentLoading from "../shared/AdminContentLoading.jsx";
/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useEffect, useMemo, useState } from "react";
import CalendarDatePicker from "../../../components/CalendarDatePicker/CalendarDatePicker.jsx";
import {
  AdminRecordsFilters,
  AdminRecordsSummary,
  AdminRecordsTable,
} from "../shared/records/AdminRecordsComponents.jsx";
import AdminHeader from "../layout/AdminHeader.jsx";
import AdminRecordsMonthPicker from "../shared/records/AdminRecordsMonthPicker.jsx";
import { formatRecordDate } from "../shared/records/admin-records-utils.js";
import {
  createPendingMoneyEntry,
  deletePendingMoneyEntry,
  listPendingMoneyEntries,
  markPendingMoneyEntryPaid,
  updatePendingMoneyEntry,
} from "../../../services/admin/pending-money.js";
import "./Finance.scss";
import { usePageContent } from "../shared/admin-page-content.js";
import pendingContent from "../../../data/admin/content/pending-money-content.json";

const FILTER_TABS = [
  { value: "ALL", label: "All" },
  { value: "CUSTOMER", label: "Customers" },
  { value: "OWNER", label: "Owners" },
  { value: "PENDING", label: "Pending" },
  { value: "PAID", label: "Paid" },
];

const TABLE = {
  id: "pending-dues-table",
  columns: [
    "Name",
    "Type",
    "Pending Since",
    "Comments / Details",
    "Amount",
    "Status",
    "Actions",
  ],
};

function formatRupees(amount) {
  return `₹${Number(amount).toLocaleString("en-IN")}`;
}

function newEntryDate() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function EntryModal({ entry, saving, onClose, onSave }) {
  const [name, setName] = useState(entry?.name ?? "");
  const [partyType, setPartyType] = useState(entry?.partyType ?? "Customer");
  const [pendingSince, setPendingSince] = useState(
    entry?.pendingSince ?? newEntryDate(),
  );
  const [details, setDetails] = useState(entry?.details ?? "");
  const [amount, setAmount] = useState(entry?.amount ?? "");
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [validationError, setValidationError] = useState("");
  const dialogRef = useDialogFocus(true, () => {
    if (!saving) onClose();
  });

  return (
    <div
      className="finance-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-labelledby="pending-dues-modal-title"
        aria-modal="true"
        className="finance-payment-modal pending-dues-modal"
        role="dialog"
        ref={dialogRef}
        tabIndex={-1}
      >
        <div className="finance-modal-accent" aria-hidden="true" />
        <form
          className="pending-dues-entry-form"
          onSubmit={(event) => {
            event.preventDefault();
            const issue =
              textError(name, "Name", 120, 1) ||
              textError(details, "Details", 240, 1);
            if (issue) {
              setValidationError(issue);
              return;
            }
            if (
              !Number.isInteger(Number(amount)) ||
              Number(amount) <= 0 ||
              Number(amount) > 2_000_000_000 ||
              !isCalendarDate(pendingSince)
            ) {
              setValidationError(
                "Enter a valid date and positive whole rupee amount.",
              );
              return;
            }
            setValidationError("");
            onSave({
              name: name.trim(),
              partyType,
              pendingSince,
              details: details.trim(),
              amount: Number(amount),
            });
          }}
        >
          <header className="finance-modal-header admin-modal-heading pending-dues-modal-heading">
            <div className="admin-modal-heading__content">
              <p className="admin-modal-heading__eyebrow">
                Financial / Pending Queue
              </p>
              <h2
                className="admin-modal-heading__title"
                id="pending-dues-modal-title"
              >
                {entry ? "Edit Pending Entry" : "Add Pending Entry"}
              </h2>
              <p className="admin-modal-heading__description">
                {entry
                  ? "Update the details of this pending amount."
                  : "Record an amount due from a customer or owner."}
              </p>
            </div>
            <button
              aria-label="Close pending entry form"
              className="finance-modal-close admin-modal-close"
              onClick={onClose}
              type="button"
            >
              <span aria-hidden="true" className="material-symbols-outlined">
                close
              </span>
            </button>
          </header>

          <div className="pending-dues-form-grid">
            <label className="finance-form-label" htmlFor="pending-dues-name">
              Name
              <input
                autoComplete="off"
                className="finance-form-control mt-2"
                id="pending-dues-name"
                maxLength={120}
                onChange={(event) => setName(event.target.value)}
                placeholder="Enter customer or owner name"
                required
                value={name}
              />
            </label>
            <fieldset className="pending-dues-type-field">
              <legend className="finance-form-label">Type</legend>
              <div
                aria-label="Entry type"
                className="pending-dues-type-selector"
                role="group"
              >
                {["Customer", "Owner"].map((type) => (
                  <button
                    aria-pressed={partyType === type}
                    className={`pending-dues-type-option${partyType === type ? " is-selected" : ""}`}
                    key={type}
                    onClick={() => setPartyType(type)}
                    type="button"
                  >
                    {type}
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="finance-form-label" htmlFor="pending-dues-amount">
              Amount (₹)
              <input
                className="finance-form-control mt-2"
                id="pending-dues-amount"
                min="1"
                onChange={(event) => setAmount(event.target.value)}
                required
                step="1"
                type="number"
                value={amount}
              />
            </label>
            <div className="pending-dues-date-field">
              <span className="finance-form-label">Pending Since</span>
              <CalendarDatePicker
                date={pendingSince}
                formatDate={formatRecordDate}
                id="pending-dues-date"
                isOpen={datePickerOpen}
                label="pending since"
                onDateChange={setPendingSince}
                onOpenChange={setDatePickerOpen}
                labels={{
                  chooseDatePrefix: "Choose",
                  chooseDateSuffix: "date",
                  dialogSuffix: "calendar",
                  placeholder: "Select date",
                }}
              />
            </div>
          </div>

          <label className="finance-form-label" htmlFor="pending-dues-details">
            Comments / Details
            <input
              autoComplete="off"
              className="finance-form-control mt-2"
              id="pending-dues-details"
              maxLength={240}
              onChange={(event) => setDetails(event.target.value)}
              placeholder="Describe why this amount is due"
              required
              value={details}
            />
          </label>

          <footer className="finance-modal-action-buttons pending-dues-modal-actions">
            <button
              className="finance-cancel-button"
              onClick={onClose}
              type="button"
            >
              Cancel
            </button>
            <button
              className="finance-primary-button"
              disabled={saving}
              type="submit"
            >
              {entry ? "Save Changes" : "Save Entry"}
            </button>
          </footer>
          {validationError && <p role="alert">{validationError}</p>}
        </form>
      </section>
    </div>
  );
}

export default function FinancePendingQueue() {
  const pageContent = usePageContent();
  const copy = pageContent.screens?.pendingMoney ?? pendingContent.content;
  const table = { ...TABLE, columns: copy.columns };
  const [result, setResult] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState("ALL");
  const [selectedMonth, setSelectedMonth] = useState("ALL");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [deletingEntry, setDeletingEntry] = useState(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const filters = {
      month: selectedMonth === "ALL" ? undefined : selectedMonth,
      partyType: ["CUSTOMER", "OWNER"].includes(activeFilter)
        ? activeFilter
        : undefined,
      status: ["PENDING", "PAID"].includes(activeFilter)
        ? activeFilter
        : undefined,
      search: searchQuery.trim() || undefined,
    };
    listPendingMoneyEntries(filters, controller.signal)
      .then((data) => {
        setResult(data);
        setLoadError("");
        setIsLoading(false);
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setLoadError(error.message || "Could not load pending entries.");
          setIsLoading(false);
        }
      });
    return () => controller.abort();
  }, [selectedMonth, activeFilter, searchQuery, reloadKey]);

  const data = result?.data ?? [];
  const summary = result?.summary ?? {
    pendingAmount: 0,
    pendingCount: 0,
    customerAmount: 0,
    customerCount: 0,
    ownerAmount: 0,
    ownerCount: 0,
    paidAmount: 0,
    paidCount: 0,
  };
  const monthOptions = useMemo(
    () => [
      { value: "ALL", label: "All Months" },
      ...(result?.months ?? []).map((month) => ({
        value: month,
        label: new Date(`${month}-01T00:00:00`).toLocaleDateString("en-IN", {
          month: "long",
          year: "numeric",
        }),
      })),
    ],
    [result?.months],
  );
  const counts = result?.counts ?? {};
  const tabs = FILTER_TABS.map((tab) => ({
    ...tab,
    label: copy.tabs[FILTER_TABS.indexOf(tab)],
    count:
      counts[
        {
          ALL: "all",
          CUSTOMER: "customer",
          OWNER: "owner",
          PENDING: "pending",
          PAID: "paid",
        }[tab.value]
      ] ?? 0,
  }));
  const yearLabel =
    selectedMonth === "ALL" ? "All periods" : selectedMonth.slice(0, 4);
  const summaryCards = [
    {
      label: `${copy.cards[0]} (${yearLabel})`,
      value: summary.pendingAmount.toLocaleString("en-IN"),
      currency: "₹",
      icon: "payments",
      tone: "amber",
      right: `${summary.pendingCount} Pending`,
    },
    {
      label: copy.cards[1],
      value: summary.customerAmount.toLocaleString("en-IN"),
      currency: "₹",
      icon: "person",
      tone: "primary",
      right: `${summary.customerCount} Entries`,
    },
    {
      label: copy.cards[2],
      value: summary.ownerAmount.toLocaleString("en-IN"),
      currency: "₹",
      icon: "directions_car",
      tone: "emerald",
      right: `${summary.ownerCount} Entries`,
    },
    {
      label: copy.cards[3],
      value: summary.paidAmount.toLocaleString("en-IN"),
      currency: "₹",
      icon: "task_alt",
      tone: "emerald",
      right: `${summary.paidCount} Entries`,
    },
  ];
  const pageCount = Math.max(1, Math.ceil(data.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageStart = (currentPage - 1) * pageSize;
  const pagination = {
    pageSizeOptions: [5, 10, 15, 20],
    pageSize,
    setPageSize(value) {
      setPageSize(Number(value));
      setPage(1);
    },
    currentPage,
    pageCount,
    setPage,
    pageRows: data.slice(pageStart, pageStart + pageSize),
    rangeStart: data.length ? pageStart + 1 : 0,
    rangeEnd: Math.min(pageStart + pageSize, data.length),
    total: data.length,
  };

  async function markAsPaid(entryId) {
    setSaving(true);
    setNotice("");
    try {
      await markPendingMoneyEntryPaid(entryId);
      setNotice("Entry marked as paid.");
      setReloadKey((value) => value + 1);
    } catch (error) {
      setLoadError(error.message || "Could not update this entry.");
    } finally {
      setSaving(false);
    }
  }

  const submission = usePendingSubmission("pending-money-create");
  const canWrite = useAdminPermission("finance:write");
  const deleteDialogRef = useDialogFocus(Boolean(deletingEntry), () => {
    if (!saving) setDeletingEntry(null);
  });

  async function saveEntry(entry, retry = false) {
    setSaving(true);
    setLoadError("");
    try {
      if (editingEntry && !retry)
        await updatePendingMoneyEntry(editingEntry.id, entry);
      else {
        await submission.run(
          retry
            ? submission.original
            : { requestId: crypto.randomUUID(), entry },
          (original) =>
            createPendingMoneyEntry(original.entry, original.requestId),
        );
      }
      setSelectedMonth("ALL");
      setActiveFilter("ALL");
      setSearchQuery("");
      setPage(1);
      setIsAddOpen(false);
      setEditingEntry(null);
      setNotice(
        editingEntry ? "Pending entry updated." : "Pending entry saved.",
      );
      setReloadKey((value) => value + 1);
    } catch (error) {
      setIsAddOpen(false);
      setLoadError(error.message || "Could not save this entry.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteEntry() {
    setSaving(true);
    setLoadError("");
    setNotice("");
    try {
      await deletePendingMoneyEntry(deletingEntry.id);
      setDeletingEntry(null);
      setNotice("Pending entry deleted.");
      setReloadKey((value) => value + 1);
    } catch (error) {
      setLoadError(error.message || "Could not delete this entry.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="admin-records-page finance-page pending-dues-page">
      <div className="flex w-full flex-col gap-4 pb-16">
        <AdminHeader
          breadcrumbTrail="financePending"
          header={copy.header}
          actions={
            canWrite
              ? [
                  {
                    id: "add-pending-entry",
                    icon: "add",
                    label: copy.header.createLabel,
                    variant: "primary",
                    onClick: () => {
                      if (!submission.pending) setIsAddOpen(true);
                    },
                  },
                ]
              : []
          }
          showBadge={false}
          showExport={false}
        />

        {canWrite && (
          <PendingSubmission
            label="Pending entry"
            recovery={submission}
            busy={saving}
            onRetry={() => {
              setIsAddOpen(false);
              setEditingEntry(null);
              void saveEntry(submission.original?.entry, true);
            }}
          />
        )}
        {loadError && (
          <p className="pending-dues-preview-note" role="alert">
            {loadError}
          </p>
        )}
        {notice && (
          <p className="pending-dues-preview-note" role="status">
            {notice}
          </p>
        )}
        {isLoading && <AdminContentLoading label="Loading pending entries…" />}

        <AdminRecordsSummary cards={summaryCards} columns={4} />

        <AdminRecordsFilters
          search={{
            id: "pending-dues-search",
            placeholder: copy.searchPlaceholder,
          }}
          query={searchQuery}
          setSearch={(value) => {
            setSearchQuery(value);
            setPage(1);
          }}
          tabs={tabs}
          status={activeFilter}
          setStatus={(value) => {
            setActiveFilter(value);
            setPage(1);
          }}
          wrapTabs
        >
          <AdminRecordsMonthPicker
            options={monthOptions}
            title="pending due period"
            value={selectedMonth}
            onChange={(value) => {
              setSelectedMonth(value);
              setPage(1);
            }}
          />
        </AdminRecordsFilters>

        <AdminRecordsTable
          table={table}
          visibleRows={data}
          pagination={pagination}
          renderRow={(entry) => (
            <tr key={entry.id}>
              <td data-label="Name" className="px-4 py-3.5 font-medium">
                {entry.name}
              </td>
              <td data-label="Type" className="px-4 py-3.5">
                <span
                  className={`pending-dues-party is-${entry.partyType.toLowerCase()}`}
                >
                  {entry.partyType}
                </span>
              </td>
              <td
                data-label="Pending Since"
                className="px-4 py-3.5 whitespace-nowrap text-on-surface-variant"
              >
                {formatRecordDate(entry.pendingSince)}
              </td>
              <td
                data-label="Comments / Details"
                className="px-4 py-3.5 text-on-surface-variant"
              >
                {entry.details}
              </td>
              <td
                data-label="Amount"
                className="px-4 py-3.5 text-right font-semibold whitespace-nowrap"
              >
                {formatRupees(entry.amount)}
              </td>
              <td data-label="Status" className="px-4 py-3.5 text-center">
                <span
                  className={`pending-dues-status is-${entry.status.toLowerCase()}`}
                >
                  <span aria-hidden="true" />
                  {entry.status}
                </span>
              </td>
              <td data-label="Actions" className="px-4 py-3.5 text-right pr-6">
                {entry.status === "Pending" && canWrite ? (
                  <div className="pending-dues-actions">
                    <button
                      className="pending-dues-icon-button"
                      disabled={!canWrite || saving}
                      aria-label={`Edit ${entry.name}`}
                      title="Edit entry"
                      onClick={() => setEditingEntry(entry)}
                      type="button"
                    >
                      <span
                        className="material-symbols-outlined"
                        aria-hidden="true"
                      >
                        edit
                      </span>
                    </button>
                    <button
                      className="pending-dues-icon-button pending-dues-delete"
                      disabled={!canWrite || saving}
                      aria-label={`Delete ${entry.name}`}
                      title="Delete entry"
                      onClick={() => setDeletingEntry(entry)}
                      type="button"
                    >
                      <span
                        className="material-symbols-outlined"
                        aria-hidden="true"
                      >
                        delete
                      </span>
                    </button>
                    <button
                      className="pending-dues-icon-button pending-dues-paid-icon"
                      disabled={!canWrite || saving}
                      onClick={() => markAsPaid(entry.id)}
                      aria-label={`Mark as paid ${entry.name}`}
                      title="Mark as Paid"
                      type="button"
                    >
                      <span
                        className="material-symbols-outlined"
                        aria-hidden="true"
                      >
                        check_circle
                      </span>
                    </button>
                  </div>
                ) : entry.status === "Paid" ? (
                  <span className="pending-dues-paid-label">✓ Paid</span>
                ) : null}
              </td>
            </tr>
          )}
        />
      </div>
      {(isAddOpen || editingEntry) && (
        <EntryModal
          entry={editingEntry}
          saving={saving}
          onClose={() => {
            setIsAddOpen(false);
            setEditingEntry(null);
          }}
          onSave={saveEntry}
        />
      )}
      {deletingEntry && (
        <div className="finance-modal-backdrop">
          <section
            className="finance-payment-modal pending-dues-modal"
            role="alertdialog"
            ref={deleteDialogRef}
            tabIndex={-1}
            aria-modal="true"
            aria-labelledby="delete-pending-title"
          >
            <header className="finance-modal-header admin-modal-heading">
              <h2
                id="delete-pending-title"
                className="admin-modal-heading__title"
              >
                Delete Pending Entry?
              </h2>
            </header>
            <p>
              Remove the pending entry for {deletingEntry.name}? This action
              will be recorded in the audit history.
            </p>
            <footer className="finance-modal-action-buttons">
              <button
                className="finance-cancel-button"
                disabled={saving}
                onClick={() => setDeletingEntry(null)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="finance-primary-button"
                disabled={saving}
                onClick={deleteEntry}
                type="button"
              >
                Delete Entry
              </button>
            </footer>
          </section>
        </div>
      )}
    </section>
  );
}
