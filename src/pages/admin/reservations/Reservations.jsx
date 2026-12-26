import { csvCell } from "../../../utils/input-validation.js";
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
  getMonthKey,
  getMonthOptions,
  formatRecordCurrency,
  formatRecordDate,
  formatRecordTime,
  parseDisplayDate,
} from "../shared/records/admin-records-utils.js";
import AdminRecordsMonthPicker from "../shared/records/AdminRecordsMonthPicker.jsx";
import AdminRecordsSortPicker from "../shared/records/AdminRecordsSortPicker.jsx";
import { useAdminContent } from "../shared/admin-content-context.js";
import {
  ADMIN_PATHS,
  getInvoicePath,
  getInvoiceReference,
} from "../admin-routes.js";
import { reservationEditPath } from "./reservations-utils.js";
import {
  getAdminReservationById,
  getAdminInvoicesForReservation,
  getAdminReservations,
  markAdminReservationCompleted,
  cancelAdminReservation,
} from "../../../services/admin/records.js";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ReservationPdfDocument from "./ReservationPdfDocument.jsx";
import {
  reservationToPdfForm,
  reservationToPdfTotals,
  vehicleDisplayName,
} from "./reservation-pdf-data.js";
import "./Reservations.scss";
import { isLocalMockAdminRecords } from "../../../services/admin/records-mode.js";
import { exportHistory } from "../../../services/admin/records.js";
import { useHistoryPage } from "../shared/records/use-history-page.js";
import "../shared/AdminDocumentPreview.scss";

function reservationCustomer(reservation) {
  return reservation.customerSnapshot;
}

function reservationVehicle(reservation) {
  return reservation.vehicleSnapshot;
}

function reservationActions(actions, reservation) {
  return [0, 1, 2].map((slot) =>
    actions.find((action, index) => {
      if (
        (action.slot ?? index) !== slot ||
        (action.statuses && !action.statuses.includes(reservation.status))
      ) {
        return false;
      }

      if (action.id === "receipt") return Boolean(reservation.activeInvoice);
      if (action.id === "createBill") return !reservation.activeInvoice;
      return true;
    }),
  );
}
function reservationSearchText(reservation) {
  const customer = reservationCustomer(reservation);
  const vehicle = reservationVehicle(reservation);
  return [
    reservation.reservationId,
    reservation.status,
    customer?.fullName,
    customer?.phoneNumber,
    vehicleDisplayName(vehicle),
    vehicle?.registrationNumber,
    reservation.pickupAt,
    reservation.returnAt,
    reservation.pricing.totalAmountInRupees,
  ]
    .join(" ")
    .toLowerCase();
}

function RecordRow({
  row,
  onDetails,
  onEdit,
  onReceipt,
  onCreateBill,
  onCancel,
  actions,
}) {
  const guest = reservationCustomer(row);
  const vehicle = reservationVehicle(row);
  const statusColors = {
    CONFIRMED: "bg-amber-500/10 text-amber-400",
    COMPLETED: "bg-emerald-500/10 text-emerald-400",
    CANCELLED: "bg-error/10 text-error",
  };
  return (
    <tr className="hover:bg-surface-container-low/40 transition-colors duration-150 group">
      <td
        data-label="Reservation Ref"
        className="py-3.5 px-4 font-body-md text-[11px] text-primary tracking-wide"
      >
        {row.reservationId}
      </td>
      <td data-label="Client Identity" className="py-3.5 px-4">
        <div className="flex flex-col">
          <span className="font-medium text-on-surface tracking-tight">
            {guest.fullName}
          </span>
          <span className="font-body-md text-[10px] text-outline">
            {guest.phoneNumber}
          </span>
        </div>
      </td>
      <td data-label="Fleet Asset" className="py-3.5 px-4">
        <div className="flex flex-col gap-1">
          <span className="text-on-surface-variant text-[11px]">
            {vehicleDisplayName(vehicle)}
          </span>
          <span className="inline-flex self-start items-center gap-1.5 px-2 py-0.5 rounded bg-surface-container text-on-surface-variant font-body-md text-[10px]">
            <span className="material-symbols-outlined text-[11px] text-outline">
              directions_car
            </span>
            {vehicle.registrationNumber}
          </span>
        </div>
      </td>
      <td
        data-label="Departure"
        className="py-3.5 px-4 text-on-surface-variant text-[11px]"
      >
        <div className="flex flex-col">
          <span>{formatRecordDate(row.pickupAt)}</span>
          <span className="font-body-md text-[10px] text-outline">
            {formatRecordTime(row.pickupAt)}
          </span>
        </div>
      </td>
      <td
        data-label="Return"
        className="py-3.5 px-4 text-on-surface-variant text-[11px]"
      >
        <div className="flex flex-col">
          <span>{formatRecordDate(row.returnAt)}</span>
          <span className="font-body-md text-[10px] text-outline">
            {formatRecordTime(row.returnAt)}
          </span>
        </div>
      </td>
      <td
        data-label="Billed Amount"
        className="py-3.5 px-4 text-right font-body-md font-medium text-on-surface text-[12px]"
      >
        {formatRecordCurrency(
          row.pricing.totalAmountInRupees,
          row.pricing.currency,
        )}
      </td>
      <td data-label="Status" className="py-3.5 px-4 text-center">
        <AdminRecordStatus
          status={row.status}
          color={statusColors[row.status]}
          dot="bg-current"
        />
      </td>
      <td data-label="Actions" className="py-3.5 px-4 text-right pr-6">
        <AdminRecordActions
          recordId={row.reservationId}
          actions={actions}
          handlers={{
            details: onDetails,
            edit: onEdit,
            receipt: onReceipt,
            createBill: onCreateBill,
            cancel: onCancel,
          }}
        />
      </td>
    </tr>
  );
}

export default function AllReservations({ initialReservationId, onNavigate }) {
  const local = isLocalMockAdminRecords();
  const { content, error, retry } = useAdminRecordsData(
    local ? getAdminReservations : noLocalReservations,
  );
  const [dismissedError, setDismissedError] = useState(null);

  if (local && !content && !error && !dismissedError)
    return <AdminContentLoading label="Loading reservations…" showHeader />;

  return (
    <>
      <AllReservationsContent
        reservations={
          Array.isArray(content) ? content : (content?.reservations ?? [])
        }
        summary={content?.summary}
        initialReservationId={initialReservationId}
        onNavigate={onNavigate}
        onRefresh={retry}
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
const noLocalReservations = () => null;

function AllReservationsContent({
  reservations: mockReservations,
  summary: mockSummary,
  initialReservationId,
  onNavigate,
  onRefresh,
}) {
  const adminContent = useAdminContent();
  const { reservation, reservationHistory: ui } = adminContent.screens;
  const {
    cards: cardConfig,
    copy,
    header,
    search: searchConfig,
    sortOptions,
    table,
  } = ui;
  const local = isLocalMockAdminRecords();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [month, setMonth] = useState("ALL");
  const [sort, setSort] = useState(sortOptions[0].value);
  const filters = { search, month, status, sort };
  const server = useHistoryPage("reservations", filters, table, !local);
  const reservations = local ? mockReservations : (server.content?.data ?? []);
  const summary = local ? mockSummary : server.content?.summary;
  const history = server.content?.history;
  const permissions = adminContent.contextPreferences?.permissions;
  const canWrite = !permissions || permissions.includes("reservations:write");
  const canBill = !permissions || permissions.includes("billing:write");
  const canReadBills = !permissions || permissions.includes("billing:read");
  const cancelAction = ui.actions.find(({ id }) => id === "cancel");
  const [statusOverrides, setStatusOverrides] = useState({});
  const [isUpdating, setIsUpdating] = useState(false);
  const updateInProgress = useRef(false);
  const [completionError, setCompletionError] = useState(null);
  const [isReservationPdfPrinting, setIsReservationPdfPrinting] =
    useState(false);
  const reservationRows = reservations.map((row) =>
    statusOverrides[row.reservationId]
      ? { ...row, status: statusOverrides[row.reservationId] }
      : row,
  );
  const confirmedReservations = reservationRows.filter(
    (row) => row.status === "CONFIRMED",
  );
  const pickupLocations = summary?.pickupLocations || [];
  const pickupQueueCount =
    summary?.confirmedCount ?? confirmedReservations.length;
  const depositsHeldInRupees =
    summary?.depositsHeldInRupees ??
    confirmedReservations.reduce(
      (sum, row) => sum + row.payment.securityDepositInRupees,
      0,
    );
  const locationCount = summary
    ? pickupLocations.length
    : new Set(
        confirmedReservations
          .map((row) => row.itinerary.pickupLocation)
          .filter(Boolean),
      ).size;
  const activeLocations = summary
    ? pickupLocations.join(", ")
    : [
        ...new Set(
          confirmedReservations
            .map((row) => row.itinerary.pickupLocation)
            .filter(Boolean),
        ),
      ].join(", ");
  const vehicleCount =
    summary?.vehicleCount ??
    new Set(confirmedReservations.map((row) => row.vehicleId)).size;
  const cards = cardConfig.map((card) => {
    switch (card.key) {
      case "vehicleCount": {
        const vehicleLabel = card.value
          .replace(/^\s*[\d,]+\s*/, "")
          .replace(/s$/i, "");
        return {
          ...card,
          value: `${vehicleCount} ${vehicleLabel}${vehicleCount === 1 ? "" : "s"}`,
          left: card.left.replace(
            /^\s*[\d,]+/,
            String(summary?.totalCount ?? reservationRows.length),
          ),
        };
      }
      case "depositsHeld":
        return {
          ...card,
          value: formatRecordCurrency(depositsHeldInRupees).replace(
            /^₹\s*/,
            "",
          ),
          left: "Refundable deposits",
          right: "Currently held",
        };
      case "pickupQueue":
        return {
          ...card,
          value: String(pickupQueueCount),
          left: "Confirmed reservations",
          right: "Awaiting pickup",
        };
      case "locations":
        return {
          ...card,
          value: String(locationCount),
          left: activeLocations,
          right: card.right,
        };
      default:
        return card;
    }
  });
  const [localSelected, setLocalSelected] = useState(null);
  const selected = initialReservationId || localSelected;
  const [reservationDetail, setReservationDetail] = useState(null);
  const [cancelId, setCancelId] = useState(null);
  const [cancelRecord, setCancelRecord] = useState(null);
  const requestCancellation = (id, record = null) => {
    setCancelId(id);
    setCancelRecord(record);
  };
  const [completionId, setCompletionId] = useState(null);
  const selectedReservationRow = reservationRows.find(
    (reservation) =>
      reservation.reservationId === selected || reservation.apiId === selected,
  );
  const selectedReservationRequestId =
    selectedReservationRow?.apiId ||
    selectedReservationRow?.reservationId ||
    selected;
  useEffect(() => {
    if (!selectedReservationRequestId) return undefined;
    const controller = new AbortController();
    getAdminReservationById(selectedReservationRequestId, controller.signal)
      .then((detail) => {
        if (!controller.signal.aborted) setReservationDetail(detail);
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setLocalSelected(null);
          onNavigate(ADMIN_PATHS.reservations);
          setCompletionError(error);
        }
      });
    return () => controller.abort();
  }, [onNavigate, selectedReservationRequestId]);
  const selectedReservation =
    selected &&
    reservationDetail &&
    (reservationDetail.apiId === selected ||
      reservationDetail.reservationId === selected ||
      reservationDetail.reservationId === selectedReservationRow?.reservationId)
      ? {
          ...reservationDetail,
          status:
            statusOverrides[reservationDetail.reservationId] ??
            selectedReservationRow?.status ??
            reservationDetail.status,
          activeInvoice:
            selectedReservationRow?.activeInvoice ??
            reservationDetail.activeInvoice,
          updatedAt:
            selectedReservationRow?.updatedAt ?? reservationDetail.updatedAt,
        }
      : null;
  const selectedReservationReference =
    selectedReservation?.reference || selectedReservation?.reservationId || "";
  const activeInvoiceReference = getInvoiceReference(
    selectedReservation?.activeInvoice,
  );
  const [invoiceLookup, setInvoiceLookup] = useState({
    requestKey: "",
    status: "idle",
    invoice: null,
  });
  const [invoiceLookupRetry, setInvoiceLookupRetry] = useState(0);
  const invoiceLookupRequestKey = [
    selectedReservationReference,
    selectedReservation?.status,
    activeInvoiceReference,
    canReadBills,
    invoiceLookupRetry,
  ].join(":");
  useEffect(() => {
    if (
      !canReadBills ||
      !selectedReservationReference ||
      selectedReservation?.status !== "COMPLETED" ||
      activeInvoiceReference
    ) {
      return undefined;
    }

    const controller = new AbortController();
    getAdminInvoicesForReservation(
      selectedReservationReference,
      controller.signal,
    ).then(
      (invoices) => {
        if (controller.signal.aborted) return;
        const invoice = invoices.find(
          (item) =>
            item.reservationId === selectedReservationReference &&
            item.status !== "VOID",
        );
        setInvoiceLookup({
          requestKey: invoiceLookupRequestKey,
          status: "loaded",
          invoice: invoice || null,
        });
      },
      (error) => {
        if (controller.signal.aborted) return;
        setInvoiceLookup({
          requestKey: invoiceLookupRequestKey,
          status: "error",
          invoice: null,
          error,
        });
      },
    );
    return () => controller.abort();
  }, [
    activeInvoiceReference,
    canReadBills,
    invoiceLookupRetry,
    invoiceLookupRequestKey,
    selectedReservation?.status,
    selectedReservationReference,
  ]);
  const isInvoiceLookupCurrent =
    invoiceLookup.requestKey === invoiceLookupRequestKey;
  const selectedReservationInvoice =
    selectedReservation?.activeInvoice ||
    (isInvoiceLookupCurrent ? invoiceLookup.invoice : null);
  const invoiceLookupStatus =
    !selectedReservationReference || selectedReservation?.status !== "COMPLETED"
      ? "idle"
      : activeInvoiceReference
        ? "loaded"
        : isInvoiceLookupCurrent
          ? invoiceLookup.status
          : "loading";
  const monthOptions = getMonthOptions(
    history
      ? history.months.map((value) => value + "-15T12:00:00Z")
      : reservationRows.map((reservation) => reservation.pickupAt),
  );
  const unfilteredRows = reservationRows.filter(
    (row) =>
      reservationSearchText(row).includes(search.toLowerCase()) &&
      (month === "ALL" || getMonthKey(row.pickupAt) === month),
  );
  const visibleRows = [...unfilteredRows]
    .filter((row) => status === "ALL" || row.status === status)
    .sort((left, right) => {
      if (sort === "departureEarliest") {
        return (
          parseDisplayDate(left.pickupAt) - parseDisplayDate(right.pickupAt)
        );
      }
      if (sort === "amountHighToLow") {
        return (
          right.pricing.totalAmountInRupees - left.pricing.totalAmountInRupees
        );
      }
      return parseDisplayDate(right.pickupAt) - parseDisplayDate(left.pickupAt);
    });
  const tabs = ui.tabs
    .filter((tab) =>
      ["ALL", "CONFIRMED", "COMPLETED", "CANCELLED"].includes(tab.value),
    )
    .map((tab) => ({
      ...tab,
      count: history
        ? tab.value === "ALL"
          ? Object.values(history.counts).reduce((sum, count) => sum + count, 0)
          : (history.counts[tab.value] ?? 0)
        : tab.value === "ALL"
          ? unfilteredRows.length
          : unfilteredRows.filter((row) => row.status === tab.value).length,
    }));
  const localPagination = useAdminRecordsPagination(
    visibleRows,
    table.pageSizeOptions,
    table.defaultPageSize,
  );

  const pagination = local
    ? localPagination
    : { ...server.pagination, pageRows: reservationRows };

  function editReservation(reservationId) {
    onNavigate(
      reservationEditPath(
        selectedReservation
          ? [selectedReservation, ...reservationRows]
          : reservationRows,
        reservationId,
      ),
    );
  }

  function viewReservation(reservationId) {
    setLocalSelected(reservationId);
    onNavigate(
      `${ADMIN_PATHS.reservations}/${encodeURIComponent(reservationId)}`,
    );
  }

  function closeReservationPreview() {
    setLocalSelected(null);
    if (initialReservationId) onNavigate(ADMIN_PATHS.reservations);
  }

  async function updateReservation(reservation, changeStatus) {
    if (updateInProgress.current) return;
    updateInProgress.current = true;
    setIsUpdating(true);
    setCompletionError(null);
    try {
      const updated = await changeStatus(reservation);
      setStatusOverrides((current) => ({
        ...current,
        [reservation.reservationId]: updated.status,
      }));
      setReservationDetail((current) =>
        current?.reservationId === updated.reservationId
          ? { ...current, ...updated }
          : current,
      );
      if (local) onRefresh?.();
      else server.retry();
    } catch (error) {
      setCompletionError(error);
    } finally {
      updateInProgress.current = false;
      setIsUpdating(false);
    }
  }

  function printSelectedReservationPdf() {
    setIsReservationPdfPrinting(true);
    document.body.classList.add("reservation-pdf-printing");
    window.setTimeout(() => {
      try {
        window.print();
      } finally {
        setIsReservationPdfPrinting(false);
        document.body.classList.remove("reservation-pdf-printing");
      }
    }, 0);
  }

  function viewReservationReceipt(reservationId) {
    const reservation = reservationRows.find(
      (row) => row.reservationId === reservationId,
    );
    const invoiceReference = getInvoiceReference(reservation?.activeInvoice);
    onNavigate(
      invoiceReference
        ? getInvoicePath(invoiceReference)
        : `${ADMIN_PATHS.invoices}/reservation/${encodeURIComponent(reservationId)}`,
    );
  }

  function createReservationBill(reservationId) {
    onNavigate(
      `${ADMIN_PATHS.newInvoice}?reservation=${encodeURIComponent(reservationId)}`,
    );
  }

  function handleSelectedBillAction() {
    if (invoiceLookupStatus === "loading") return;
    if (invoiceLookupStatus === "error") {
      setInvoiceLookupRetry((count) => count + 1);
      return;
    }

    const invoiceReference = getInvoiceReference(selectedReservationInvoice);
    if (invoiceReference) {
      onNavigate(getInvoicePath(invoiceReference));
      return;
    }

    if (selectedReservationInvoice) {
      onNavigate(
        `${ADMIN_PATHS.invoices}/reservation/${encodeURIComponent(selectedReservationReference)}`,
      );
      return;
    }

    onNavigate(
      `${ADMIN_PATHS.newInvoice}?reservation=${encodeURIComponent(selectedReservationReference)}`,
    );
  }

  const [exporting, setExporting] = useState(false);
  const exportLock = useRef(false);
  async function exportLedger() {
    if (exportLock.current) return;
    exportLock.current = true;
    setExporting(true);
    let rows;
    try {
      rows = local ? visibleRows : await exportHistory("reservations", filters);
    } catch (error) {
      setCompletionError({
        code: error.name === "TimeoutError" ? "EXPORT_TIMEOUT" : error.code,
        status: error.status,
      });
      return;
    } finally {
      exportLock.current = false;
      setExporting(false);
    }
    const csv = [
      "Reservation Number,Status,Client,Vehicle,Pickup,Return,Amount",
      ...rows.map((row) =>
        [
          row.reservationId,
          row.status,
          reservationCustomer(row).fullName,
          reservationVehicle(row).registrationNumber,
          row.pickupAt,
          row.returnAt,
          row.pricing.totalAmountInRupees,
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
    <section
      className="admin-records-page all-reservation"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          closeReservationPreview();
          setCancelId(null);
          setCompletionId(null);
        }
      }}
    >
      <div className="flex flex-col w-full pb-16">
        <AdminHeader
          breadcrumbTrail="reservationHistory"
          header={{
            ...header,
            badge: `${summary?.totalCount ?? reservationRows.length} reservations`,
          }}
          actions={[
            {
              id: "export-reservations",
              icon: "file_download",
              label: header.exportLabel,
              variant: "secondary",
              disabled: exporting,
              onClick: exportLedger,
            },
            ...(canWrite
              ? [
                  {
                    id: "create-reservation",
                    icon: header.createIcon,
                    label: header.createLabel,
                    variant: "primary",
                    onClick: () => onNavigate(ADMIN_PATHS.newReservation),
                  },
                ]
              : []),
          ]}
        />
        {server.error && (
          <ApiErrorScreen error={server.error} onRetry={server.retry} />
        )}
        {!local && !server.content && !server.error && (
          <AdminContentLoading label="Loading reservations…" />
        )}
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
          wrapTabs
        >
          {/* Reservation controls */}
          <div className="flex flex-wrap items-center gap-3">
            <AdminRecordsMonthPicker
              key={monthOptions.map(({ value }) => value).join(",")}
              options={monthOptions}
              title="reservation period"
              value={month}
              onChange={(value) => {
                setMonth(value);
                pagination.setPage(1);
              }}
            />
            <AdminRecordsSortPicker
              options={sortOptions}
              value={sort}
              onChange={(value) => {
                setSort(value);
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
              key={row.reservationId}
              row={row}
              onDetails={viewReservation}
              onEdit={editReservation}
              onReceipt={viewReservationReceipt}
              onCancel={requestCancellation}
              actions={reservationActions(
                canWrite
                  ? ui.actions
                  : ui.actions.filter(
                      ({ id }) => !["edit", "cancel"].includes(id),
                    ),
                row,
              )}
              onCreateBill={createReservationBill}
            />
          )}
        />
        {/* Cancellation Confirmation Modal (Toggled on action click) */}
        <div
          className={
            "fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/80 backdrop-blur-md  p-4" +
            (!cancelId ? " hidden" : "")
          }
          id="cancel-confirm-modal"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-surface-container-low rounded-[10px] p-6 shadow-xl flex flex-col gap-4">
            <div className="w-10 h-10 rounded-full bg-error-container/30 text-error flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]">
                warning
              </span>
            </div>
            <div>
              <h3 className="font-headline-md text-[18px] text-on-surface font-semibold">
                {copy.cancellationTitle}
              </h3>
              <p
                className="text-xs text-outline mt-1"
                id="cancel-modal-description"
              >
                {copy.cancellationPrompt}
                {cancelId}
                {copy.cancellationConsequences}
              </p>
            </div>
            <div className="flex items-center justify-end gap-3 pt-3">
              <button
                className="px-4 py-2 rounded-DEFAULT bg-surface-container text-on-surface-variant hover:text-on-surface text-xs font-medium transition-colors"
                onClick={() => {
                  setCancelId(null);
                }}
                type="button"
              >
                {copy.keepActive}
              </button>
              <button
                className="px-4 py-2 rounded-DEFAULT bg-error hover:bg-error-container text-on-error text-xs font-semibold transition-colors"
                disabled={isUpdating}
                onClick={() => {
                  const reservation =
                    cancelRecord?.reservationId === cancelId
                      ? cancelRecord
                      : reservationRows.find(
                          (row) => row.reservationId === cancelId,
                        );
                  setCancelId(null);
                  setCancelRecord(null);
                  if (reservation)
                    void updateReservation(reservation, cancelAdminReservation);
                }}
                type="button"
              >
                {copy.confirmCancellation}
              </button>
            </div>
          </div>
        </div>
        <div
          className={
            "fixed inset-0 z-[110] flex items-center justify-center bg-surface-container-lowest/80 backdrop-blur-md p-4" +
            (!completionId ? " hidden" : "")
          }
          id="complete-confirm-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="complete-modal-title"
          aria-describedby="complete-modal-description"
        >
          <div className="w-full max-w-md bg-surface-container-low rounded-[10px] p-6 shadow-xl flex flex-col gap-4">
            <div className="w-10 h-10 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]">
                task_alt
              </span>
            </div>
            <div>
              <h3
                className="font-headline-md text-[18px] text-on-surface font-semibold"
                id="complete-modal-title"
              >
                {copy.completionTitle}
              </h3>
              <p
                className="text-xs text-outline mt-1"
                id="complete-modal-description"
              >
                {copy.completionPrompt}
                {completionId}
                {copy.completionConsequences}
              </p>
            </div>
            <div className="flex items-center justify-end gap-3 pt-3">
              <button
                className="px-4 py-2 rounded-DEFAULT bg-surface-container text-on-surface-variant hover:text-on-surface text-xs font-medium transition-colors"
                onClick={() => setCompletionId(null)}
                type="button"
              >
                {copy.keepReservation}
              </button>
              <button
                className="px-4 py-2 rounded-DEFAULT bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 text-xs font-semibold transition-colors disabled:cursor-wait disabled:opacity-60"
                disabled={isUpdating}
                onClick={() => {
                  const reservation =
                    selectedReservation?.reservationId === completionId
                      ? selectedReservation
                      : reservationRows.find(
                          (row) => row.reservationId === completionId,
                        );
                  setCompletionId(null);
                  if (reservation) {
                    void updateReservation(
                      reservation,
                      markAdminReservationCompleted,
                    );
                  }
                }}
                type="button"
              >
                {isUpdating ? copy.savingStatus : copy.confirmCompletion}
              </button>
            </div>
          </div>
        </div>
        {/* Micro Interaction Handler Scripts */}
      </div>
      {selectedReservation &&
        createPortal(
          <div
            className="billing-page billing-invoice-overlay reservation-record-preview"
            onKeyDown={(event) => {
              if (event.key === "Escape") closeReservationPreview();
            }}
          >
            <div
              aria-labelledby="reservation-preview-title"
              aria-modal="true"
              className="billing-invoice-dialog"
              role="dialog"
            >
              <div className="billing-invoice-toolbar">
                <div>
                  <span className="billing-invoice-toolbar-eyebrow">
                    {reservation.displayText.preview.eyebrow}
                  </span>
                  <h1 id="reservation-preview-title">
                    {reservation.displayText.preview.title}
                  </h1>
                  <p>
                    {selectedReservation.reservationId} ·{" "}
                    {reservationCustomer(selectedReservation).fullName} ·{" "}
                    {vehicleDisplayName(
                      reservationVehicle(selectedReservation),
                    )}
                  </p>
                </div>
                <div className="billing-invoice-toolbar-actions reservation-preview-actions">
                  {canWrite && selectedReservation.status === "CONFIRMED" && (
                    <button
                      aria-label="Edit reservation"
                      className="order-2 billing-invoice-print"
                      onClick={() => {
                        setLocalSelected(null);
                        editReservation(selectedReservation.reservationId);
                      }}
                      title="Edit reservation"
                      type="button"
                    >
                      <span className="material-symbols-outlined text-[17px]">
                        edit
                      </span>
                      <span>Edit</span>
                    </button>
                  )}
                  <button
                    aria-label={copy.downloadReservation}
                    className={`${selectedReservation.status === "CONFIRMED" ? "order-3" : "order-2"} billing-invoice-print`}
                    disabled={isReservationPdfPrinting}
                    onClick={printSelectedReservationPdf}
                    type="button"
                  >
                    <span className="material-symbols-outlined">
                      {isReservationPdfPrinting
                        ? "progress_activity"
                        : "download"}
                    </span>
                    {isReservationPdfPrinting
                      ? "Opening print dialog…"
                      : copy.downloadReservation}
                  </button>
                  {canWrite && selectedReservation.status === "CONFIRMED" && (
                    <button
                      aria-label="Mark as completed"
                      className="order-1 inline-flex h-[38px] items-center gap-1.5 rounded bg-emerald-500/10 px-3 text-[11px] font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20 disabled:cursor-wait disabled:opacity-60"
                      disabled={isUpdating}
                      onClick={() => {
                        setCompletionId(selectedReservation.reservationId);
                      }}
                      title="Mark as completed"
                      type="button"
                    >
                      <span className="material-symbols-outlined reservation-mark-complete-icon">
                        task_alt
                      </span>
                      {isUpdating ? "Saving status…" : "Mark as completed"}
                    </button>
                  )}
                  {selectedReservation.status === "COMPLETED" &&
                    (canBill ||
                      (canReadBills && selectedReservationInvoice)) && (
                      <>
                        <span
                          className="order-1 reservation-completed-badge"
                          role="status"
                        >
                          <span
                            className="material-symbols-outlined"
                            aria-hidden="true"
                          >
                            check_circle
                          </span>
                          Trip completed
                        </span>
                        <button
                          className="order-3 billing-invoice-print"
                          disabled={invoiceLookupStatus === "loading"}
                          onClick={handleSelectedBillAction}
                          type="button"
                        >
                          <span className="material-symbols-outlined">
                            {invoiceLookupStatus === "loading"
                              ? "progress_activity"
                              : invoiceLookupStatus === "error"
                                ? "refresh"
                                : selectedReservationInvoice
                                  ? "receipt_long"
                                  : "post_add"}
                          </span>
                          {invoiceLookupStatus === "loading"
                            ? "Checking bill…"
                            : invoiceLookupStatus === "error"
                              ? "Retry bill check"
                              : selectedReservationInvoice
                                ? "View bill"
                                : "Create bill"}
                        </button>
                      </>
                    )}
                  {canWrite &&
                    selectedReservation.status === "CONFIRMED" &&
                    cancelAction && (
                      <button
                        aria-label={cancelAction.ariaLabel}
                        className="order-5 inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 text-[11px] font-semibold text-rose-300 transition-colors hover:bg-rose-500/20 hover:text-rose-200"
                        onClick={() => {
                          requestCancellation(
                            selectedReservation.reservationId,
                            selectedReservation,
                          );
                          closeReservationPreview();
                        }}
                        title={cancelAction.title}
                        type="button"
                      >
                        <span className="material-symbols-outlined reservation-cancel-action-icon">
                          {cancelAction.icon}
                        </span>
                        <span>Cancel</span>
                      </button>
                    )}
                  <button
                    aria-label={copy.closeDetails}
                    className="order-6 inline-flex h-[38px] w-[38px] items-center justify-center text-outline transition-colors hover:bg-surface-container hover:text-on-surface"
                    onClick={closeReservationPreview}
                    type="button"
                    title={copy.closeDetails}
                  >
                    <span
                      className="material-symbols-outlined text-[17px]"
                      aria-hidden="true"
                    >
                      close
                    </span>
                  </button>
                </div>
              </div>
              <ReservationPdfDocument
                form={reservationToPdfForm(selectedReservation)}
                confirmed
                reservationStatus={selectedReservation.status}
                pdfMode={isReservationPdfPrinting}
                dispatchChecks={selectedReservation.dispatchChecks}
                totalsOverride={reservationToPdfTotals(selectedReservation)}
              />
            </div>
          </div>,
          document.body,
        )}
      {selectedReservationRow &&
        !selectedReservation &&
        createPortal(
          <div className="billing-page billing-invoice-overlay reservation-record-preview">
            <div
              aria-live="polite"
              className="billing-invoice-dialog flex min-h-40 items-center justify-center"
              role="status"
            >
              <span className="material-symbols-outlined mr-2 animate-spin">
                progress_activity
              </span>
              Loading reservation details…
            </div>
          </div>,
          document.body,
        )}
      {completionError && (
        <ApiErrorScreen
          error={completionError}
          onClose={() => setCompletionError(null)}
        />
      )}
    </section>
  );
}
