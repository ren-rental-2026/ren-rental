/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import ApiErrorScreen from "../../components/ApiErrorScreen";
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
  getMonthKey,
  getMonthOptions,
  formatRecordCurrency,
  formatRecordDate,
  formatRecordTime,
  parseDisplayDate,
} from "./admin-records-utils";
import AdminRecordsMonthPicker from "./AdminRecordsMonthPicker";
import AdminRecordsSortPicker from "./AdminRecordsSortPicker";
import { useAdminContent } from "../admin/admin-content-context.js";
import { getAdminReservations } from "../../services/getAdminRecords.js";
import { paymentMethodLabel } from "../../data/payment-methods";
import { useState } from "react";
import "./all-reservation.scss";

function reservationCustomer(reservation) {
  return reservation.customerSnapshot;
}

function reservationVehicle(reservation) {
  return reservation.vehicleSnapshot;
}

function vehicleDisplayName(vehicle) {
  if (vehicle?.name) return vehicle.name;
  return [
    vehicle.make,
    vehicle.model,
    vehicle.variant,
    `(${vehicle.modelYear})`,
  ]
    .filter(Boolean)
    .join(" ");
}

function reservationActions(actions, status) {
  return [0, 1, 2].map((slot) =>
    actions.find(
      (action, index) =>
        (action.slot ?? index) === slot &&
        (!action.statuses || action.statuses.includes(status)),
    ),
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

function reservationInspectorData(
  reservation,
  { terrainProfiles, paymentModes },
) {
  const customer = reservationCustomer(reservation);
  const vehicle = reservationVehicle(reservation);
  return {
    id: reservation.reservationId,
    status: `${reservation.status} TRIP`,
    car: vehicleDisplayName(vehicle),
    reg: vehicle.registrationNumber,
    name: customer.fullName,
    phone: customer.phoneNumber,
    email: customer.email,
    pickup: formatRecordDate(reservation.pickupAt),
    pickupTime: formatRecordTime(reservation.pickupAt),
    returnDate: formatRecordDate(reservation.returnAt),
    returnTime: formatRecordTime(reservation.returnAt),
    total: formatRecordCurrency(
      reservation.pricing.totalAmountInRupees,
      reservation.pricing.currency,
    ),
    pickupLocation: reservation.itinerary.pickupLocation,
    destination: reservation.itinerary.destination,
    terrain: terrainProfiles.find(
      ({ id }) => id === reservation.itinerary.terrain,
    )?.name,
    plannedDistance: `${reservation.itinerary.plannedDistanceKm.toLocaleString("en-IN")} km`,
    billingScheme: reservation.pricing.billingScheme,
    paymentMode: paymentMethodLabel(reservation.payment.method, paymentModes),
    advance: formatRecordCurrency(reservation.payment.advancePaidInRupees),
    dl: reservation.driver.governmentId,
    emergency: reservation.driver.emergencyContact,
    escrow: formatRecordCurrency(reservation.payment.securityDepositInRupees),
  };
}

function RecordRow({ row, onDetails, onEdit, onReceipt, onCancel, actions }) {
  const guest = reservationCustomer(row);
  const vehicle = reservationVehicle(row);
  const statusColors = {
    PENDING: "bg-amber-500/10 text-amber-400",
    ACTIVE: "bg-primary/10 text-primary",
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
      <td data-label="Guest Identity" className="py-3.5 px-4">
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
            cancel: onCancel,
          }}
        />
      </td>
    </tr>
  );
}

export default function AllReservations({ onNavigate }) {
  const { content, error, retry } = useAdminRecordsData(getAdminReservations);
  const [dismissedError, setDismissedError] = useState(null);

  if (!content && !error && !dismissedError) return null;

  return (
    <>
      <AllReservationsContent
        reservations={content ?? []}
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
function AllReservationsContent({ reservations, onNavigate }) {
  const { reservation, reservationHistory: ui } = useAdminContent().screens;
  const {
    cards: cardConfig,
    copy,
    header,
    search: searchConfig,
    sortOptions,
    table,
  } = ui;
  const activeReservations = reservations.filter((row) =>
    ["ACTIVE", "CONFIRMED"].includes(row.status),
  );
  const pickupQueueCount = reservations.filter(
    (row) => row.status === "CONFIRMED",
  ).length;
  const depositsHeldInRupees = activeReservations.reduce(
    (sum, row) => sum + row.payment.securityDepositInRupees,
    0,
  );
  const locationCount = new Set(
    activeReservations
      .map((row) => row.itinerary.pickupLocation)
      .filter(Boolean),
  ).size;
  const activeLocations = [
    ...new Set(
      activeReservations
        .map((row) => row.itinerary.pickupLocation)
        .filter(Boolean),
    ),
  ].join(", ");
  const vehicleCount = new Set(activeReservations.map((row) => row.vehicleId))
    .size;
  const cards = cardConfig.map((card) => {
    switch (card.key) {
      case "vehicleCount": {
        const vehicleLabel = card.value
          .replace(/^\s*[\d,]+\s*/, "")
          .replace(/s$/i, "");
        return {
          ...card,
          value: `${vehicleCount} ${vehicleLabel}${vehicleCount === 1 ? "" : "s"}`,
          left: card.left.replace(/^\s*[\d,]+/, String(reservations.length)),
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
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [month, setMonth] = useState("ALL");
  const [sort, setSort] = useState(sortOptions[0].value);
  const [selected, setSelected] = useState(null);
  const [cancelId, setCancelId] = useState(null);
  const [cancelled, setCancelled] = useState([]);
  const selectedReservation = reservations.find(
    (reservation) => reservation.reservationId === selected,
  );
  const data = selectedReservation
    ? reservationInspectorData(selectedReservation, reservation)
    : null;
  const monthOptions = getMonthOptions(
    reservations.map((reservation) => reservation.pickupAt),
  );
  const unfilteredRows = reservations.filter(
    (row) =>
      !cancelled.includes(row.reservationId) &&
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

  function editReservation(reservationId) {
    onNavigate(`/admin/reservations/edit/${encodeURIComponent(reservationId)}`);
  }

  function viewReservationReceipt(reservationId) {
    onNavigate(
      `/admin/billing-history/reservation/${encodeURIComponent(reservationId)}`,
    );
  }

  function exportLedger() {
    const csv = [
      "Reservation Number,Status,Guest,Vehicle,Pickup,Return,Amount",
      ...visibleRows.map((row) =>
        [
          row.reservationId,
          row.status,
          reservationCustomer(row).fullName,
          reservationVehicle(row).registrationNumber,
          row.pickupAt,
          row.returnAt,
          row.pricing.totalAmountInRupees,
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
      className="admin-records-page all-reservation"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          setSelected(null);
          setCancelId(null);
        }
      }}
    >
      <div className="flex flex-col w-full pb-16">
        <AdminRecordsHeader
          breadcrumbTrail="reservationHistory"
          header={{ ...header, badge: `${reservations.length} reservations` }}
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
          wrapTabs
        >
          {/* Reservation controls */}
          <div className="flex flex-wrap items-center gap-3">
            <AdminRecordsMonthPicker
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
              onDetails={setSelected}
              onEdit={editReservation}
              onReceipt={viewReservationReceipt}
              onCancel={setCancelId}
              actions={reservationActions(ui.actions, row.status)}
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
          <div className="w-full max-w-md bg-surface-container-low rounded-DEFAULT p-6 shadow-xl flex flex-col gap-4">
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
                onClick={() => {
                  setCancelled((ids) => [...ids, cancelId]);
                  setCancelId(null);
                }}
                type="button"
              >
                {copy.confirmCancellation}
              </button>
            </div>
          </div>
        </div>
        {/* Micro Interaction Handler Scripts */}
      </div>
      {selected && (
        <div
          className="admin-records-inspector-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reservation-details-title"
        >
          <div className="admin-records-inspector reservation-preview-icons-20">
            <div className="flex items-center justify-between pb-4 border-b border-outline-variant/20">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded bg-primary/10 flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[18px]">
                    verified_user
                  </span>
                </div>
                <div>
                  <h2
                    className="text-sm font-semibold text-on-surface uppercase tracking-wider font-label-caps"
                    id="reservation-details-title"
                  >
                    {copy.previewTitle}
                  </h2>
                  <span className="text-[10px] text-outline font-body-md">
                    #{data.id}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  aria-label={copy.printReservation}
                  className="p-2 rounded hover:bg-surface-container text-outline hover:text-on-surface transition-colors"
                  onClick={() => window.print()}
                  title={copy.printReservation}
                  type="button"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    print
                  </span>
                </button>
                <button
                  aria-label={copy.downloadReservation}
                  className="p-2 rounded hover:bg-surface-container text-outline hover:text-on-surface transition-colors"
                  onClick={() => window.print()}
                  title={copy.downloadReservation}
                  type="button"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    download
                  </span>
                </button>
                <button
                  aria-label={copy.closeDetails}
                  className="admin-records-inspector-close"
                  onClick={() => setSelected(null)}
                  title={copy.closeDetails}
                  type="button"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    close
                  </span>
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row justify-between gap-6 pb-6 border-b border-outline-variant/15">
              <div className="flex flex-col">
                <span className="font-headline-md font-bold tracking-widest text-on-surface text-base uppercase">
                  Ren Rental Fleet
                </span>
                <span className="text-[11px] text-primary font-medium tracking-wide">
                  {data.car}
                </span>
                <span className="text-[11px] text-outline mt-1">
                  Registration: {data.reg}
                </span>
                <span className="text-[11px] text-outline">
                  {copy.vehicleClass}
                </span>
              </div>
              <div className="flex flex-col sm:text-right">
                <span className="font-label-caps text-[10px] text-outline uppercase tracking-widest">
                  Customer
                </span>
                <span className="font-medium text-on-surface text-sm mt-0.5">
                  {data.name}
                </span>
                <span className="text-[11px] text-outline font-body-md">
                  {data.phone}
                </span>
                <span className="text-[11px] text-outline">{data.email}</span>
                <span className="text-[11px] text-outline font-body-md">
                  Reservation: #{data.id}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded bg-surface-container-low text-xs">
              <div>
                <span className="text-[10px] uppercase font-label-caps text-outline block">
                  {copy.previewStatus}
                </span>
                <span
                  className={`font-medium text-[11px] mt-0.5 block bg-transparent ${selectedReservation.status === "COMPLETED" ? "text-emerald-400" : selectedReservation.status === "CANCELLED" ? "text-error" : selectedReservation.status === "CONFIRMED" ? "text-amber-400" : "text-primary"}`}
                >
                  {data.status.replace(" TRIP", "")}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-label-caps text-outline block">
                  {copy.previewPickup}
                </span>
                <span className="font-medium text-on-surface text-[11px] mt-0.5 block">
                  {data.pickup}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-label-caps text-outline block">
                  {copy.previewReturn}
                </span>
                <span className="font-medium text-on-surface text-[11px] mt-0.5 block">
                  {data.returnDate}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-label-caps text-outline block">
                  {copy.previewTotal}
                </span>
                <span className="font-medium text-primary text-[11px] mt-0.5 block">
                  {data.total}
                </span>
              </div>
            </div>

            <div className="bg-surface-container-low p-3.5 rounded-DEFAULT flex flex-col gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[16px]">
                  route
                </span>
                <span className="font-label-caps text-[10px] uppercase text-outline tracking-wider">
                  {copy.itineraryDetails}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <span className="text-[10px] uppercase font-label-caps text-outline block">
                    {copy.pickupDetails}
                  </span>
                  <span className="font-medium text-on-surface text-[11px] mt-0.5 block">
                    {data.pickup} · {data.pickupTime}
                  </span>
                  <span className="text-outline text-[11px] block mt-1">
                    {data.pickupLocation}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-label-caps text-outline block">
                    {copy.returnDetails}
                  </span>
                  <span className="font-medium text-on-surface text-[11px] mt-0.5 block">
                    {data.returnDate} · {data.returnTime}
                  </span>
                  <span className="text-outline text-[11px] block mt-1">
                    {data.destination}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-surface-container-high/20">
                <div>
                  <span className="text-[10px] uppercase font-label-caps text-outline block">
                    {copy.terrainProfile}
                  </span>
                  <span className="font-medium text-on-surface text-[11px] mt-0.5 block">
                    {data.terrain}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-label-caps text-outline block">
                    {copy.plannedDistance}
                  </span>
                  <span className="font-medium text-on-surface text-[11px] mt-0.5 block">
                    {data.plannedDistance}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-label-caps text-outline block">
                    {copy.billingScheme}
                  </span>
                  <span className="font-medium text-on-surface text-[11px] mt-0.5 block capitalize">
                    {data.billingScheme}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-label-caps text-outline block">
                    {copy.paymentMode}
                  </span>
                  <span className="font-medium text-on-surface text-[11px] mt-0.5 block">
                    {data.paymentMode}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-surface-container-low p-3.5 rounded-DEFAULT flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-label-caps text-[10px] uppercase text-outline tracking-wider">
                  {copy.guestVerification}
                </span>
                <span className="text-[10px] font-medium text-primary">
                  {copy.governmentIdLabel}
                </span>
              </div>
              {data.dl && (
                <div className="flex items-center justify-between text-xs">
                  <span className="text-on-surface-variant font-medium">
                    {data.name}
                  </span>
                  <span className="text-outline font-label-caps text-[10px]">
                    {data.dl}
                  </span>
                </div>
              )}
              {data.email && (
                <div className="flex items-center justify-between text-xs pt-1 border-t border-surface-container-high/20">
                  <span className="text-outline text-[11px]">
                    {copy.customerEmail}
                  </span>
                  <span className="text-on-surface-variant text-[11px]">
                    {data.email}
                  </span>
                </div>
              )}
              {data.emergency && (
                <div className="flex items-center justify-between text-xs pt-1 border-t border-surface-container-high/20">
                  <span className="text-outline text-[11px]">
                    {copy.emergencyHotline}
                  </span>
                  <span className="text-on-surface-variant text-[11px]">
                    {data.emergency}
                  </span>
                </div>
              )}
            </div>

            <div className="bg-surface-container-low p-3.5 rounded-DEFAULT flex flex-col gap-2 text-xs">
              <div className="flex items-start gap-2.5">
                <span className="material-symbols-outlined text-primary text-[16px] mt-0.5">
                  payments
                </span>
                <div className="flex flex-col">
                  <span className="text-on-surface font-medium">
                    {copy.paymentSummary}
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-surface-container-high/20">
                <span className="text-outline text-[11px]">
                  {copy.advancePaid}
                </span>
                <span className="font-medium text-on-surface text-[11px]">
                  {data.advance}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-surface-container-high/20">
                <span className="text-outline text-[11px]">
                  {copy.depositProtocol}
                </span>
                <span className="font-medium text-primary text-[11px]">
                  {data.escrow}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                className="w-full py-2 rounded-DEFAULT bg-surface-container hover:bg-surface-container-high text-on-surface text-xs font-medium transition-colors flex items-center justify-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[15px]">
                  print
                </span>
                <span>{copy.manifestPdf}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
