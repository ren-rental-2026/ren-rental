import { csvCell, textError } from "../../../utils/input-validation.js";
/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import AdminContentLoading from "../shared/AdminContentLoading.jsx";
import ApiErrorScreen from "../../../components/ApiErrorScreen/ApiErrorScreen.jsx";
import {
  AdminRecordActions,
  AdminRecordsFilters,
  AdminRecordStatus,
  AdminRecordsSummary,
  AdminRecordsTable,
} from "../shared/records/AdminRecordsComponents.jsx";
import AdminHeader from "../layout/AdminHeader.jsx";
import useAdminRecordsData, {
  useAdminRecordsPagination,
} from "../shared/records/use-admin-records-data.js";
import {
  formatRecordCurrency,
  formatRecordDate,
  getMonthKey,
  getMonthOptions,
} from "../shared/records/admin-records-utils.js";
import AdminRecordsMonthPicker from "../shared/records/AdminRecordsMonthPicker.jsx";
import { useAdminContent } from "../shared/admin-content-context.js";
import { ADMIN_PATHS, getInvoicePath } from "../admin-routes.js";
import {
  getAdminInvoices,
  voidAdminInvoice,
} from "../../../services/admin/records.js";
import { useRef, useState } from "react";
import "./BillingHistory.scss";
import { isLocalMockAdminRecords } from "../../../services/admin/records-mode.js";
import { exportHistory } from "../../../services/admin/records.js";
import { useHistoryPage } from "../shared/records/use-history-page.js";

function invoiceCustomer(invoice) {
  return invoice.customerSnapshot;
}

const invoiceStyles = {
  VOID: {
    color: "bg-surface-container-high text-outline",
    textColor: "text-outline",
    dot: "bg-outline",
  },
  PAID: {
    color: "bg-emerald-500/10 text-emerald-400",
    textColor: "text-emerald-400",
    dot: "bg-emerald-400",
  },
  PENDING: {
    color: "bg-amber-500/10 text-amber-400",
    textColor: "text-amber-400",
    dot: "bg-amber-400",
  },
};
function invoiceSearchText(invoice) {
  const customer = invoiceCustomer(invoice);
  return [
    invoice.invoiceId,
    invoice.status,
    customer?.fullName,
    customer?.phoneNumber,
    invoice.reservationId,
    invoice.createdAt,
    invoice.totalAmountInRupees,
  ]
    .join(" ")
    .toLowerCase();
}

function RecordRow({ row, actions, onDetails, onVoid }) {
  const customer = invoiceCustomer(row);
  const style = invoiceStyles[row.status];
  const canVoid =
    row.status === "PENDING" &&
    !row.payments?.length &&
    !row.paidAmountInRupees;
  return (
    <tr
      className="hover:bg-surface-container-low/40 transition-colors duration-150 group"
      data-search={invoiceSearchText(row)}
      data-status={row.status}
    >
      <td
        data-label="Invoice Ref"
        className="py-3.5 px-4 font-body-md text-[11px] text-primary tracking-wide"
      >
        {row.invoiceId}
      </td>
      <td data-label="Client Identity" className="py-3.5 px-4">
        <div className="flex flex-col">
          <span className="font-medium text-on-surface tracking-tight">
            {customer.fullName}
          </span>
          <span className="font-body-md text-[10px] text-outline">
            {customer.phoneNumber}
          </span>
        </div>
      </td>
      <td data-label="Reservation Ref" className="py-3.5 px-4">
        <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-surface-container text-on-surface-variant font-body-md text-[10px]">
          <span className="material-symbols-outlined text-[11px] text-outline">
            directions_car
          </span>
          {row.reservationId}
        </div>
      </td>
      <td
        data-label="Created Date"
        className="py-3.5 px-4 text-on-surface-variant text-[11px]"
      >
        {formatRecordDate(row.createdAt)}
      </td>
      <td
        data-label="Net Total"
        className="py-3.5 px-4 text-right font-body-md font-medium text-on-surface text-[12px]"
      >
        {formatRecordCurrency(row.totalAmountInRupees, row.currency)}
      </td>
      <td data-label="Invoice Status" className="py-3.5 px-4 text-center">
        <AdminRecordStatus
          status={row.status === "VOID" ? "Voided" : row.status}
          color={style.color}
          dot={style.dot}
        />
      </td>
      <td data-label="Actions" className="py-3.5 px-4 text-right pr-6">
        <AdminRecordActions
          recordId={row.invoiceId}
          handlers={{
            details: onDetails,
            void: onVoid,
          }}
          actions={actions.map((action) =>
            action.id === "void" && !canVoid ? null : action,
          )}
        />
      </td>
    </tr>
  );
}
export default function BillingHistory({ onNavigate }) {
  const local = isLocalMockAdminRecords();
  const { content, error, retry } = useAdminRecordsData(
    local ? getAdminInvoices : noLocalInvoices,
  );
  const [dismissedError, setDismissedError] = useState(null);

  if (local && !content && !error && !dismissedError)
    return <AdminContentLoading label="Loading billing history…" showHeader />;

  return (
    <>
      <BillingHistoryContent
        invoices={content ?? []}
        onNavigate={onNavigate}
        retry={retry}
      />
      {error && dismissedError !== error && (
        <ApiErrorScreen
          error={error}
          onClose={() => setDismissedError(error)}
          onRetry={retry}
        />
      )}
    </>
  );
}
const noLocalInvoices = () => null;

function BillingHistoryContent({ invoices: mockInvoices, onNavigate, retry }) {
  const adminContent = useAdminContent();
  const permissions = adminContent.contextPreferences?.permissions;
  const canWrite = !permissions || permissions.includes("billing:write");
  const { billingHistory: ui } = adminContent.screens;
  const { copy, header, search: searchConfig, table } = ui;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [month, setMonth] = useState("ALL");
  const [invoiceToVoid, setInvoiceToVoid] = useState(null);
  const [voidReason, setVoidReason] = useState("");
  const [voidError, setVoidError] = useState("");
  const [isVoiding, setIsVoiding] = useState(false);
  const [notice, setNotice] = useState("");
  const local = isLocalMockAdminRecords();
  const filters = { search, month, status };
  const server = useHistoryPage("invoices", filters, table, !local);
  const invoices = local ? mockInvoices : (server.content?.data ?? []);
  const history = server.content?.history;
  const stats = history?.stats;
  const monthOptions = getMonthOptions(
    history
      ? history.months.map((value) => value + "-15T12:00:00Z")
      : invoices.map((invoice) => invoice.createdAt),
  );
  const unfilteredRows = invoices.filter(
    (row) =>
      invoiceSearchText(row).includes(search.toLowerCase()) &&
      (month === "ALL" || getMonthKey(row.createdAt) === month),
  );
  const activeRows = unfilteredRows.filter((row) => row.status !== "VOID");
  const visibleRows =
    status === "VOID"
      ? unfilteredRows.filter((row) => row.status === "VOID")
      : activeRows.filter((row) => status === "ALL" || row.status === status);
  const tabs = ui.tabs.map((tab) => ({
    ...tab,
    count: history
      ? tab.value === "ALL"
        ? (history.counts.PAID ?? 0) + (history.counts.PENDING ?? 0)
        : (history.counts[tab.value] ?? 0)
      : tab.value === "ALL"
        ? activeRows.length
        : unfilteredRows.filter((row) => row.status === tab.value).length,
  }));
  const localPagination = useAdminRecordsPagination(
    visibleRows,
    table.pageSizeOptions,
    table.defaultPageSize,
  );
  const pagination = local ? localPagination : server.pagination;
  const activeInvoices = invoices.filter(
    (invoice) => invoice.status !== "VOID",
  );
  const invoiceCount = stats?.invoiceCount ?? activeInvoices.length;
  const totalInvoiced =
    stats?.totalInvoiced ??
    activeInvoices.reduce(
      (sum, invoice) => sum + invoice.totalAmountInRupees,
      0,
    );
  const paidTotal =
    stats?.paidTotal ??
    activeInvoices.reduce(
      (sum, invoice) => sum + invoice.paidAmountInRupees,
      0,
    );
  const appliedPaidTotal = Math.min(paidTotal, totalInvoiced);
  const pendingInvoices = activeInvoices.filter(
    (invoice) => invoice.status === "PENDING",
  );
  const customerCount =
    stats?.customerCount ??
    new Set(activeInvoices.map((invoice) => invoice.customerId).filter(Boolean))
      .size;
  const summaryCards = ui.cards.map((card, index) => {
    if (index === 0) {
      return {
        ...card,
        value: totalInvoiced.toLocaleString("en-IN"),
        left: card.left.replace(
          /^\s*[\d,]+/,
          invoiceCount.toLocaleString("en-IN"),
        ),
        right: card.right.replace(
          /^\s*[\d,]+/,
          customerCount.toLocaleString("en-IN"),
        ),
      };
    }
    if (index === 1) {
      return {
        ...card,
        value: appliedPaidTotal.toLocaleString("en-IN"),
        left: card.left.replace(
          /^\s*[\d,.]+/,
          `${totalInvoiced ? ((appliedPaidTotal / totalInvoiced) * 100).toFixed(1) : "0.0"}`,
        ),
      };
    }
    if (index === 2) {
      const balance =
        stats?.balance ??
        pendingInvoices.reduce(
          (sum, invoice) =>
            sum +
            Math.max(
              0,
              invoice.totalAmountInRupees - invoice.paidAmountInRupees,
            ),
          0,
        );
      return {
        ...card,
        value: balance.toLocaleString("en-IN"),
        left: card.left.replace(
          /^\s*[\d,]+/,
          (stats?.pendingCount ?? pendingInvoices.length).toLocaleString(
            "en-IN",
          ),
        ),
      };
    }
    if (index === 3) {
      const averageInvoiceValue = invoiceCount
        ? Math.round(totalInvoiced / invoiceCount)
        : 0;
      return {
        ...card,
        value: averageInvoiceValue.toLocaleString("en-IN"),
        left: invoiceCount
          ? `₹${totalInvoiced.toLocaleString("en-IN")} total ÷ ${invoiceCount.toLocaleString("en-IN")} invoices`
          : "No active invoices",
      };
    }
    return card;
  });
  function openInvoice(id) {
    onNavigate(getInvoicePath(id));
  }
  function openVoidDialog(invoiceId) {
    const invoice = invoices.find((row) => row.invoiceId === invoiceId);
    setInvoiceToVoid(invoice);
    setVoidReason("");
    setVoidError("");
  }
  async function confirmVoidInvoice() {
    const reason = voidReason.trim();
    if (!reason || reason.length > 300) {
      setVoidError(copy.voidReasonValidation);
      return;
    }
    const validation = textError(reason, "Void reason", 300, 1);
    if (validation) {
      setVoidError(validation);
      return;
    }
    setIsVoiding(true);
    setVoidError("");
    try {
      await voidAdminInvoice(invoiceToVoid, reason);
      setInvoiceToVoid(null);
      setVoidReason("");
      setNotice(copy.voidSuccess);
      if (local) retry?.();
      else server.retry();
    } catch (error) {
      setVoidError(error.message || copy.voidFailure);
    } finally {
      setIsVoiding(false);
    }
  }
  const [exporting, setExporting] = useState(false);
  const exportLock = useRef(false);
  async function exportLedger() {
    if (exportLock.current) return;
    exportLock.current = true;
    setExporting(true);
    let rows;
    try {
      rows = local ? visibleRows : await exportHistory("invoices", filters);
    } catch (error) {
      setNotice(
        error.name === "TimeoutError"
          ? "Export timed out. Narrow the filters and try again."
          : error.code === "EXPORT_LIMIT_EXCEEDED"
            ? "Exports are limited to 5,000 records. Narrow the filters and try again."
            : "Could not export invoices. Please try again.",
      );
      return;
    } finally {
      exportLock.current = false;
      setExporting(false);
    }
    const csv = [
      "Invoice Number,Status,Reservation Number,Created At,Total Amount",
      ...rows.map((row) =>
        [
          row.invoiceId,
          row.status,
          row.reservationId,
          row.createdAt,
          row.totalAmountInRupees,
        ]
          .map(csvCell)
          .join(","),
      ),
    ].join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = ui.exportName;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <section className="admin-records-page billing-history">
      <div className="flex flex-col w-full pb-16">
        <AdminHeader
          breadcrumbTrail="billingHistory"
          header={header}
          actions={[
            {
              id: "export-billing-history",
              icon: "file_download",
              label: header.exportLabel,
              variant: "secondary",
              disabled: exporting,
              onClick: exportLedger,
            },
            ...(canWrite
              ? [
                  {
                    id: "create-bill",
                    icon: header.createIcon,
                    label: header.createLabel,
                    variant: "primary",
                    onClick: () => onNavigate(ADMIN_PATHS.newInvoice),
                  },
                ]
              : []),
          ]}
        />
        {server.error && (
          <ApiErrorScreen error={server.error} onRetry={server.retry} />
        )}
        {!local && !server.content && !server.error && (
          <AdminContentLoading label="Loading billing history…" />
        )}
        <AdminRecordsSummary cards={summaryCards} columns={4} />
        <AdminRecordsFilters
          search={searchConfig}
          query={search}
          setSearch={(value) => {
            setSearch(value);
            pagination.setPage(1);
          }}
          tabs={tabs}
          status={status}
          setStatus={(value) => {
            setStatus(value);
            pagination.setPage(1);
          }}
        >
          {/* Right: Month-based billing period */}
          <div className="flex items-center gap-3">
            <AdminRecordsMonthPicker
              key={monthOptions.map(({ value }) => value).join(",")}
              options={monthOptions}
              title="billing period"
              value={month}
              onChange={(value) => {
                setMonth(value);
                pagination.setPage(1);
              }}
            />
          </div>
        </AdminRecordsFilters>
        <AdminRecordsTable
          table={table}
          visibleRows={pagination.pageRows}
          pagination={pagination}
          renderRow={(row) => (
            <RecordRow
              key={row.invoiceId}
              row={row}
              onDetails={openInvoice}
              onVoid={openVoidDialog}
              actions={
                canWrite
                  ? ui.actions
                  : ui.actions.filter(({ id }) => id !== "void")
              }
            />
          )}
        />
        {/* Notification Toast Container */}
        <div
          className="fixed bottom-6 right-6 z-50 transform translate-y-16 opacity-0 transition-all duration-300 pointer-events-none"
          id="toastNotification"
        >
          <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-surface-container-high text-on-surface border border-outline-variant/20 shadow-2xl">
            <span
              className="material-symbols-outlined text-primary text-[18px]"
              id="toastIcon"
            >
              check_circle
            </span>
            <span className="text-xs font-body-md" id="toastMessage">
              {copy.ledgerStatementSuccessfullyExported}
            </span>
          </div>
        </div>
      </div>
      {notice && (
        <div
          className="fixed bottom-6 right-6 z-50 rounded-lg border border-emerald-500/30 bg-emerald-950 px-4 py-3 text-sm text-emerald-200 shadow-xl"
          role="status"
        >
          {notice}
        </div>
      )}
      {invoiceToVoid && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget && !isVoiding)
              setInvoiceToVoid(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !isVoiding) setInvoiceToVoid(null);
          }}
        >
          <section
            aria-labelledby="void-invoice-title"
            aria-modal="true"
            className="w-full max-w-lg rounded-[10px] border border-outline-variant/30 bg-surface-container-low p-6 shadow-2xl"
            role="alertdialog"
          >
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-400">
              {copy.voidEyebrow}
            </p>
            <h2
              id="void-invoice-title"
              className="text-xl font-semibold text-on-surface"
            >
              {copy.voidTitle}
            </h2>
            <p className="mt-3 text-sm leading-6 text-on-surface-variant">
              {copy.voidMessage.replace("{invoiceId}", invoiceToVoid.invoiceId)}
            </p>
            <label
              className="mt-5 block text-xs font-semibold text-on-surface"
              htmlFor="void-invoice-reason"
            >
              {copy.voidReasonLabel}
            </label>
            <textarea
              autoFocus
              className="mt-2 min-h-24 w-full resize-y rounded-md border border-outline-variant/40 bg-surface-container px-3 py-2 text-sm text-on-surface outline-none focus:border-amber-400"
              id="void-invoice-reason"
              maxLength={300}
              onChange={(event) => setVoidReason(event.target.value)}
              placeholder={copy.voidReasonPlaceholder}
              value={voidReason}
            />
            <p className="mt-1 text-right text-[10px] text-outline">
              {voidReason.length}/300
            </p>
            {voidError && (
              <p className="mt-2 text-sm text-error" role="alert">
                {voidError}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button
                className="rounded-md border border-outline-variant/40 px-4 py-2 text-sm text-on-surface-variant hover:bg-surface-container disabled:opacity-60"
                disabled={isVoiding}
                onClick={() => setInvoiceToVoid(null)}
                type="button"
              >
                {copy.voidCancel}
              </button>
              <button
                className="rounded-md bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500 disabled:cursor-wait disabled:opacity-60"
                disabled={isVoiding}
                onClick={confirmVoidInvoice}
                type="button"
              >
                {isVoiding ? copy.voidSubmitting : copy.voidConfirm}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
