import {
  AdminRecordActions,
  AdminRecordsFilters,
  AdminRecordsHeader,
  AdminRecordStatus,
  AdminRecordsSummary,
  AdminRecordsTable,
} from "./admin-records-components";
import useAdminRecordsData, {
  useAdminRecordsPagination,
} from "./use-admin-records-data";
import {
  formatRecordCurrency,
  formatRecordDate,
  getMonthKey,
  getMonthOptions,
} from "./admin-records-utils";
import AdminRecordsMonthPicker from "./AdminRecordsMonthPicker";
import contentUrl from "../../data/billing-history-data.json?url&no-inline";
import entities from "../../data/entities.json";
import { validateBillingPayload } from "../../data/data-validation";
import { useState } from "react";
import "./billing-history.scss";

const customersById = new Map(
  entities.customers.map((customer) => [customer.customerId, customer]),
);

function invoiceCustomer(invoice) {
  return customersById.get(invoice.customerId);
}

const invoiceStyles = {
  PAID: {
    due: "py-3.5 px-4 text-on-surface-variant text-[11px]",
    color: "bg-emerald-500/10 text-emerald-400",
    dot: "bg-emerald-400",
  },
  PENDING: {
    due: "py-3.5 px-4 text-amber-400/90 text-[11px] font-medium",
    color: "bg-amber-500/10 text-amber-400",
    dot: "bg-amber-400",
  },
  OVERDUE: {
    due: "py-3.5 px-4 text-rose-400 font-medium text-[11px]",
    color: "bg-rose-500/10 text-rose-400",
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
    invoice.totalAmountInPaise,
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
        {formatRecordCurrency(row.totalAmountInPaise, row.currency)}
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
export default function BillingHistory({ initialReservationId, onNavigate }) {
  const { content, error } = useAdminRecordsData(
    contentUrl,
    validateBillingPayload,
  );
  if (error) return <p role="alert">Could not load admin records data.</p>;
  return content ? (
    <BillingHistoryContent
      content={content}
      initialReservationId={initialReservationId}
      onNavigate={onNavigate}
    />
  ) : null;
}
function BillingHistoryContent({
  content,
  initialReservationId,
  onNavigate,
}) {
  const { invoices, ui } = content;
  const { cards, copy, header, search: searchConfig, table } = ui;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [month, setMonth] = useState("ALL");
  const [selected, setSelected] = useState(() => {
    if (!initialReservationId) return null;
    return (
      invoices.find((item) => item.reservationId === initialReservationId)
        ?.invoiceId || null
    );
  });

  const data = invoices.find((invoice) => invoice.invoiceId === selected);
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
  function printInvoice(id) {
    setSelected(id);
    window.setTimeout(() => window.print(), 100);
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
          row.totalAmountInPaise / 100,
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
          setSelected(null);
        }
      }}
    >
      <div className="flex flex-col w-full pb-16">
        <AdminRecordsHeader
          header={header}
          exportLedger={exportLedger}
          onNavigate={onNavigate}
        />
        <AdminRecordsSummary cards={cards} />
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
              onDetails={setSelected}
              onPrint={printInvoice}
              onDownload={printInvoice}
              actions={ui.actions}
            />
          )}
        />
        {/* Interactive Tax Invoice Modal */}
        <div
          className={
            "fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md   transition-opacity duration-300 p-4 overflow-y-auto" +
            (!selected ? " hidden" : "")
          }
          id="invoiceModal"
          onClick={(event) => {
            if (event.target === event.currentTarget) setSelected(null);
          }}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="relative w-full max-w-2xl bg-surface-container-lowest rounded-xl shadow-2xl p-6 sm:p-8 transform scale-95 transition-transform duration-300 max-h-[921px] overflow-y-auto"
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
                    setSelected(null);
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
                  <span className="text-[11px] text-outline">
                    {copy.corporateAccount}
                  </span>
                  <span className="text-[11px] text-outline font-body-md">
                    {copy.linkedReservation}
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
                    {copy.previewDate}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-label-caps text-outline block">
                    {copy.paymentMode}
                  </span>
                  <span className="font-medium text-on-surface text-[11px] mt-0.5 block">
                    {copy.previewPaymentMode}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-label-caps text-outline block">
                    {copy.fleetCategory}
                  </span>
                  <span className="font-medium text-on-surface text-[11px] mt-0.5 block">
                    {copy.previewFleetCategory}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-label-caps text-outline block">
                    {copy.status}
                  </span>
                  <span className="font-medium text-emerald-400 text-[11px] mt-0.5 block">
                    {copy.previewStatus}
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
                      <th className="py-2.5 font-semibold text-center">
                        {copy.hsnSac}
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
                    <tr>
                      <td className="py-2.5">
                        <div className="font-medium">
                          {copy.vehicleServiceName}
                        </div>
                        <div className="text-[10px] text-outline">
                          {copy.vehicleServiceDescription}
                        </div>
                      </td>
                      <td className="py-2.5 text-center font-body-md text-outline">
                        {copy.vehicleServiceCode}
                      </td>
                      <td className="py-2.5 text-right font-body-md text-outline">
                        {copy.vehicleServiceUnits}
                      </td>
                      <td className="py-2.5 text-right font-body-md font-medium">
                        {copy.vehicleServiceAmount}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5">
                        <div className="font-medium">
                          {copy.conciergeServiceName}
                        </div>
                        <div className="text-[10px] text-outline">
                          {copy.conciergeServiceDescription}
                        </div>
                      </td>
                      <td className="py-2.5 text-center font-body-md text-outline">
                        {copy.conciergeServiceCode}
                      </td>
                      <td className="py-2.5 text-right font-body-md text-outline">
                        {copy.conciergeServiceUnits}
                      </td>
                      <td className="py-2.5 text-right font-body-md font-medium">
                        {copy.conciergeServiceAmount}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5">
                        <div className="font-medium">{copy.discountName}</div>
                        <div className="text-[10px] text-emerald-400">
                          {copy.discountDescription}
                        </div>
                      </td>
                      <td className="py-2.5 text-center font-body-md text-outline">
                        {copy.discountCode}
                      </td>
                      <td className="py-2.5 text-right font-body-md text-outline">
                        {copy.discountUnits}
                      </td>
                      <td className="py-2.5 text-right font-body-md font-medium text-emerald-400">
                        {copy.discountAmount}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              {/* Calculations & Tax Summary */}
              <div className="flex flex-col sm:flex-row justify-between items-start gap-4 pt-4 border-t border-outline-variant/15">
                {/* Digital Seal & Sign */}
                <div className="flex items-center gap-3 p-3 rounded bg-surface-container-low/60 w-full sm:w-auto">
                  <div className="w-10 h-10 rounded-full border border-primary/40 flex items-center justify-center text-primary">
                    <span className="material-symbols-outlined text-[20px]">
                      fingerprint
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-label-caps text-[9px] uppercase tracking-wider text-outline">
                      {copy.cryptographicStamp}
                    </span>
                    <span className="font-body-md text-[9px] text-on-surface-variant">
                      {copy.documentHash}
                    </span>
                    <span className="text-[9px] text-emerald-400 font-medium">
                      {copy.invoiceReferenceNumber}
                    </span>
                  </div>
                </div>
                {/* Total Calculation */}
                <div className="w-full sm:w-60 flex flex-col gap-1.5 text-xs">
                  <div className="flex justify-between text-outline text-[11px]">
                    <span>{copy.taxableSubtotal}</span>
                    <span className="font-body-md text-on-surface">
                      {copy.subtotalAmount}
                    </span>
                  </div>
                  <div className="flex justify-between text-outline text-[11px]">
                    <span>{copy.cgst90}</span>
                    <span className="font-body-md text-on-surface">
                      {copy.taxAmount}
                    </span>
                  </div>
                  <div className="flex justify-between text-outline text-[11px]">
                    <span>{copy.sgst90}</span>
                    <span className="font-body-md text-on-surface">
                      {copy.taxAmount}
                    </span>
                  </div>
                  <div className="flex justify-between text-outline text-[11px]">
                    <span>{copy.roundOff}</span>
                    <span className="font-body-md text-on-surface">
                      {copy.roundOffAmount}
                    </span>
                  </div>
                  <div className="flex justify-between items-center pt-2 border-t border-outline-variant/20 mt-1">
                    <span className="font-semibold text-on-surface uppercase tracking-wider font-label-caps text-[11px]">
                      {copy.totalSettled}
                    </span>
                    <span
                      className="font-body-md text-base font-bold text-primary"
                      id="modalTotalAmount"
                    >
                      {data &&
                        formatRecordCurrency(
                          data.totalAmountInPaise,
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
