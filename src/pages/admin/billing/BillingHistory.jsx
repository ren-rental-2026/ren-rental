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
import { ADMIN_PATHS } from "../admin-routes.js";
import { getAdminInvoices } from "../../../services/admin/records.js";
import { paymentMethodLabel } from "../shared/payment-method-label.js";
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
export default function BillingHistory({
  initialInvoiceId,
  initialReservationId,
  onNavigate,
}) {
  const { content, error, retry } = useAdminRecordsData(getAdminInvoices);
  const [dismissedError, setDismissedError] = useState(null);

  if (!content && !error && !dismissedError) return null;

  return (
    <>
      <BillingHistoryContent
        invoices={content ?? []}
        initialInvoiceId={initialInvoiceId}
        initialReservationId={initialReservationId}
        onNavigate={onNavigate}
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
function BillingHistoryContent({
  invoices,
  initialInvoiceId,
  initialReservationId,
  onNavigate,
}) {
  const {
    reservation: { paymentModes },
    billingHistory: ui,
  } = useAdminContent().screens;
  const { copy, header, search: searchConfig, table } = ui;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [month, setMonth] = useState("ALL");
  const [selected, setSelected] = useState(() => {
    if (initialInvoiceId) {
      return (
        invoices.find((item) => item.invoiceId === initialInvoiceId)
          ?.invoiceId || initialInvoiceId
      );
    }
    if (!initialReservationId) return null;
    return (
      invoices.find((item) => item.reservationId === initialReservationId)
        ?.invoiceId || null
    );
  });

  function closeInvoicePreview() {
    setSelected(null);
    if (initialInvoiceId || initialReservationId) {
      onNavigate(ADMIN_PATHS.invoices);
    }
  }

  const data = invoices.find((invoice) => invoice.invoiceId === selected);
  const linkedReservation = data?.reservationSnapshot;
  const linkedVehicle = data?.vehicleSnapshot;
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
    setSelected(id);
    window.setTimeout(() => window.print(), 100);
  }

  function openInvoice(id) {
    setSelected(id);
    onNavigate(`${ADMIN_PATHS.invoices}/${encodeURIComponent(id)}`);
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
    <section
      className="admin-records-page billing-history"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          closeInvoicePreview();
        }
      }}
    >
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
        {/* Interactive Tax Invoice Modal */}
        <div
          className={
            "fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md transition-opacity duration-300 p-4 overflow-y-auto overscroll-contain" +
            (!selected ? " hidden" : "")
          }
          id="invoiceModal"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeInvoicePreview();
          }}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="modal-scroll-content relative w-full max-w-2xl bg-surface-container-lowest rounded-xl shadow-2xl p-6 sm:p-8 transform scale-95 transition-transform duration-300 max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain"
            id="modalCard"
          >
            {/* Top Modal Header Tools */}
            <div className="flex items-center justify-between border-b border-outline-variant/20 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded bg-primary/10 flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[18px]">
                    verified
                  </span>
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-on-surface uppercase tracking-wider font-label-caps">
                    {copy.fiscalReceiptTaxInvoice}
                  </h2>
                  <span
                    className="text-[10px] text-outline font-body-md"
                    id="modalInvoiceId"
                  >
                    {selected}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  className="p-2 rounded hover:bg-surface-container text-outline hover:text-on-surface transition-colors"
                  onClick={() => {
                    window.print();
                  }}
                  title={copy.printInvoice}
                >
                  <span className="material-symbols-outlined text-[18px]">
                    print
                  </span>
                </button>
                <button
                  className="p-2 rounded hover:bg-surface-container text-outline hover:text-on-surface transition-colors"
                  onClick={() => {
                    window.print();
                  }}
                  title={copy.downloadDocument}
                >
                  <span className="material-symbols-outlined text-[18px]">
                    download
                  </span>
                </button>
                <button
                  className="p-2 rounded hover:bg-surface-container text-outline hover:text-on-surface transition-colors"
                  onClick={() => {
                    closeInvoicePreview();
                  }}
                  title={copy.closePreview}
                >
                  <span className="material-symbols-outlined text-[18px]">
                    close
                  </span>
                </button>
              </div>
            </div>
            {/* Printable Invoice Document Body */}
            <div className="mt-6 flex flex-col gap-6" id="printableArea">
              {/* Company & Client Dual Strip */}
              <div className="flex flex-col sm:flex-row justify-between gap-6 pb-6 border-b border-outline-variant/15">
                <div className="flex flex-col">
                  <span className="font-headline-md font-bold tracking-widest text-on-surface text-base uppercase">
                    {copy.companyBrand}
                  </span>
                  <span className="text-[11px] text-primary font-medium tracking-wide">
                    {copy.companyName}
                  </span>
                  <span className="text-[11px] text-outline mt-1">
                    {copy.companyRegistration}
                  </span>
                  <span className="text-[11px] text-outline font-body-md">
                    {copy.companyGstin}
                  </span>
                  <span className="text-[11px] text-outline">
                    {copy.companyAddress}
                  </span>
                </div>
                <div className="flex flex-col sm:text-right">
                  <span className="font-label-caps text-[10px] text-outline uppercase tracking-widest">
                    {copy.billedToClientEntity}
                  </span>
                  <span
                    className="font-medium text-on-surface text-sm mt-0.5"
                    id="modalClientName"
                  >
                    {data && invoiceCustomer(data)?.fullName}
                  </span>
                  <span
                    className="text-[11px] text-outline font-body-md"
                    id="modalClientPhone"
                  >
                    {data && invoiceCustomer(data)?.phoneNumber}
                  </span>
                  <span className="text-[11px] text-outline font-body-md">
                    {data
                      ? `${copy.reservationLabel || "Reservation"} #${data.reservationId}`
                      : ""}
                  </span>
                </div>
              </div>
              {/* Meta Details Box */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded bg-surface-container-low text-xs">
                <div>
                  <span className="text-[10px] uppercase font-label-caps text-outline block">
                    {copy.invoiceDate}
                  </span>
                  <span className="font-medium text-on-surface text-[11px] mt-0.5 block">
                    {data ? formatRecordDate(data.issuedAt) : ""}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-label-caps text-outline block">
                    {copy.paymentMode}
                  </span>
                  <span className="font-medium text-on-surface text-[11px] mt-0.5 block">
                    {linkedReservation?.payment?.method
                      ? paymentMethodLabel(
                          linkedReservation.payment.method,
                          paymentModes,
                        )
                      : "Not available"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-label-caps text-outline block">
                    {copy.fleetCategory}
                  </span>
                  <span className="font-medium text-on-surface text-[11px] mt-0.5 block">
                    {linkedVehicle
                      ? `${linkedVehicle.make} ${linkedVehicle.model} ${linkedVehicle.variant}`
                      : "Not available"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-label-caps text-outline block">
                    {copy.status}
                  </span>
                  <span
                    className={`font-medium text-[11px] mt-0.5 block bg-transparent ${invoiceStyles[data?.status]?.textColor || ""}`}
                  >
                    {data?.status || ""}
                  </span>
                </div>
              </div>
              {/* Invoice Breakdown Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-outline-variant/20 text-outline uppercase font-label-caps text-[9px] tracking-wider">
                      <th className="py-2.5 font-semibold">
                        {copy.serviceDescription}
                      </th>
                      <th className="py-2.5 font-semibold text-right">
                        {copy.unitsDistance}
                      </th>
                      <th className="py-2.5 font-semibold text-right">
                        {copy.amount}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/10 font-body-md text-on-surface text-[11px]">
                    {data?.lineItems.map((item, index) => (
                      <tr key={`${data.invoiceId}-${index}`}>
                        <td className="py-2.5">
                          <div className="font-medium">{item.description}</div>
                        </td>
                        <td className="py-2.5 text-right font-body-md text-outline">
                          {item.quantity}
                        </td>
                        <td className="py-2.5 text-right font-body-md font-medium">
                          {formatRecordCurrency(
                            item.amountInRupees,
                            data.currency,
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {/* Invoice total */}
              <div className="flex flex-col sm:flex-row justify-between items-start gap-4 pt-4 border-t border-outline-variant/15">
                {/* Total Calculation */}
                <div className="w-full flex flex-col gap-1.5 text-xs">
                  <div className="flex justify-between text-outline text-[11px]">
                    <span>Subtotal</span>
                    <span>
                      {data &&
                        formatRecordCurrency(
                          data.subtotalInRupees,
                          data.currency,
                        )}
                    </span>
                  </div>
                  {data?.taxAmountInRupees > 0 && (
                    <div className="flex justify-between text-outline text-[11px]">
                      <span>Tax</span>
                      <span>
                        {formatRecordCurrency(
                          data.taxAmountInRupees,
                          data.currency,
                        )}
                      </span>
                    </div>
                  )}
                  {data?.discountAmountInRupees > 0 && (
                    <div className="flex justify-between text-outline text-[11px]">
                      <span>Discount</span>
                      <span>
                        -
                        {formatRecordCurrency(
                          data.discountAmountInRupees,
                          data.currency,
                        )}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between items-center pt-2 border-t border-outline-variant/20 mt-1">
                    <span className="font-semibold text-on-surface uppercase tracking-wider font-label-caps text-[11px]">
                      {data?.status === "PAID" ? "Total Paid" : "Invoice Total"}
                    </span>
                    <span
                      className="font-body-md text-base font-bold text-primary"
                      id="modalTotalAmount"
                    >
                      {data &&
                        formatRecordCurrency(
                          data.totalAmountInRupees,
                          data.currency,
                        )}
                    </span>
                  </div>
                </div>
              </div>
              {/* Footer Terms */}
              <div className="text-[9px] text-outline text-center pt-2 border-t border-outline-variant/10">
                {copy.invoiceTerms}
              </div>
            </div>
          </div>
        </div>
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
