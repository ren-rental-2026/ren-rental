/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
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
import { getAdminInvoices } from "../../../services/admin/records.js";
import { useState } from "react";
import "./BillingHistory.scss";

function invoiceCustomer(invoice) {
  return invoice.customerSnapshot;
}

const invoiceStyles = {
  VOID: {
    due: "py-3.5 px-4 text-outline text-[11px]",
    color: "bg-surface-container-high text-outline",
    textColor: "text-outline",
    dot: "bg-outline",
  },
  PAID: {
    due: "py-3.5 px-4 text-on-surface-variant text-[11px]",
    color: "bg-emerald-500/10 text-emerald-400",
    textColor: "text-emerald-400",
    dot: "bg-emerald-400",
  },
  PENDING: {
    due: "py-3.5 px-4 text-amber-400/90 text-[11px] font-medium",
    color: "bg-amber-500/10 text-amber-400",
    textColor: "text-amber-400",
    dot: "bg-amber-400",
  },
  OVERDUE: {
    due: "py-3.5 px-4 text-rose-400 font-medium text-[11px]",
    color: "bg-rose-500/10 text-rose-400",
    textColor: "text-rose-400",
    dot: "bg-rose-400",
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
    invoice.issuedAt,
    invoice.dueAt,
    invoice.totalAmountInRupees,
  ]
    .join(" ")
    .toLowerCase();
}

function RecordRow({ row, actions, onDetails, onPrint, onDownload }) {
  const customer = invoiceCustomer(row);
  const style = invoiceStyles[row.status];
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
        data-label="Issued Date"
        className="py-3.5 px-4 text-on-surface-variant text-[11px]"
      >
        {formatRecordDate(row.issuedAt)}
      </td>
      <td data-label="Due Date" className={style.due}>
        {formatRecordDate(row.dueAt)}
      </td>
      <td
        data-label="Net Total"
        className="py-3.5 px-4 text-right font-body-md font-medium text-on-surface text-[12px]"
      >
        {formatRecordCurrency(row.totalAmountInRupees, row.currency)}
      </td>
      <td data-label="Payment Status" className="py-3.5 px-4 text-center">
        <AdminRecordStatus
          status={row.status}
          color={style.color}
          dot={style.dot}
        />
      </td>
      <td data-label="Actions" className="py-3.5 px-4 text-right pr-6">
        <AdminRecordActions
          actions={actions}
          recordId={row.invoiceId}
          handlers={{
            details: onDetails,
            print: onPrint,
            download: onDownload,
          }}
        />
      </td>
    </tr>
  );
}
export default function BillingHistory({ onNavigate }) {
  const { content, error, retry } = useAdminRecordsData(getAdminInvoices);
  const [dismissedError, setDismissedError] = useState(null);

  if (!content && !error && !dismissedError) return null;

  return (
    <>
      <BillingHistoryContent invoices={content ?? []} onNavigate={onNavigate} />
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
function BillingHistoryContent({ invoices, onNavigate }) {
  const adminContent = useAdminContent();
  const { billingHistory: ui } = adminContent.screens;
  const { copy, header, search: searchConfig, table } = ui;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [month, setMonth] = useState("ALL");
  const monthOptions = getMonthOptions(
    invoices.map((invoice) => invoice.issuedAt),
  );
  const unfilteredRows = invoices.filter(
    (row) =>
      invoiceSearchText(row).includes(search.toLowerCase()) &&
      (month === "ALL" || getMonthKey(row.issuedAt) === month),
  );
  const visibleRows = unfilteredRows.filter(
    (row) => status === "ALL" || row.status === status,
  );
  const tabs = ui.tabs.map((tab) => ({
    ...tab,
    count:
      tab.value === "ALL"
        ? unfilteredRows.length
        : unfilteredRows.filter((row) => row.status === tab.value).length,
  }));
  const pagination = useAdminRecordsPagination(
    visibleRows,
    table.pageSizeOptions,
    table.defaultPageSize,
  );
  const activeInvoices = invoices.filter(
    (invoice) => invoice.status !== "VOID",
  );
  const totalInvoiced = activeInvoices.reduce(
    (sum, invoice) => sum + invoice.totalAmountInRupees,
    0,
  );
  const paidTotal = activeInvoices.reduce(
    (sum, invoice) => sum + invoice.paidAmountInRupees,
    0,
  );
  const appliedPaidTotal = Math.min(paidTotal, totalInvoiced);
  const pendingInvoices = activeInvoices.filter(
    (invoice) => invoice.status === "PENDING",
  );
  const overdueInvoices = activeInvoices.filter(
    (invoice) => invoice.status === "OVERDUE",
  );
  const customerCount = new Set(
    activeInvoices.map((invoice) => invoice.customerId).filter(Boolean),
  ).size;
  const summaryCards = ui.cards.map((card, index) => {
    if (index === 0) {
      return {
        ...card,
        value: totalInvoiced.toLocaleString("en-IN"),
        left: card.left.replace(
          /^\s*[\d,]+/,
          activeInvoices.length.toLocaleString("en-IN"),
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
    if (index === 2 || index === 3) {
      const rows = index === 2 ? pendingInvoices : overdueInvoices;
      const balance = rows.reduce(
        (sum, invoice) =>
          sum +
          Math.max(0, invoice.totalAmountInRupees - invoice.paidAmountInRupees),
        0,
      );
      return {
        ...card,
        value: balance.toLocaleString("en-IN"),
        left: card.left.replace(
          /^\s*[\d,]+/,
          rows.length.toLocaleString("en-IN"),
        ),
      };
    }
    return card;
  });
  function printInvoice(id) {
    onNavigate(getInvoicePath(id), { printOnOpen: true });
  }

  function openInvoice(id) {
    onNavigate(getInvoicePath(id));
  }
  function exportLedger() {
    const csv = [
      "Invoice Number,Status,Reservation Number,Issued At,Due At,Total Amount",
      ...visibleRows.map((row) =>
        [
          row.invoiceId,
          row.status,
          row.reservationId,
          row.issuedAt,
          row.dueAt,
          row.totalAmountInRupees,
        ]
          .map((value) => '"' + String(value).replaceAll('"', '""') + '"')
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
              onClick: exportLedger,
            },
            {
              id: "create-bill",
              icon: header.createIcon,
              label: header.createLabel,
              variant: "primary",
              onClick: () => onNavigate(ADMIN_PATHS.newInvoice),
            },
          ]}
        />
        <AdminRecordsSummary cards={summaryCards} />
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
              onPrint={printInvoice}
              onDownload={printInvoice}
              actions={ui.actions}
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
    </section>
  );
}
