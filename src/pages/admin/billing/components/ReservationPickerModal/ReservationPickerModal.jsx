/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  formatRecordDate,
  formatRecordTime,
} from "../../../shared/records/admin-records-utils.js";
import "./ReservationPickerModal.scss";
import { getBillingReservationOptionsPage } from "../../../../../services/admin/records.js";
import useAdminRecordsData from "../../../shared/records/use-admin-records-data.js";
import { useDialogFocus } from "../../../shared/use-dialog-focus.js";

const EMPTY_RESERVATIONS = [];

function reservationVehicleName(vehicle = {}) {
  return (
    [vehicle.make, vehicle.model, vehicle.variant].filter(Boolean).join(" ") ||
    vehicle.name ||
    "Vehicle details unavailable"
  );
}

function reservationDateTime(value) {
  if (!value || Number.isNaN(Date.parse(value))) return "Not available";
  return `${formatRecordDate(value)} · ${formatRecordTime(value)}`;
}

export default function ReservationPickerModal({
  reservations: localReservations,
  serverPaging = false,
  isLoading: parentLoading,
  isContinuing = false,
  error: parentError,
  notice,
  existingBillPath,
  onRetry,
  onContinue,
  onCancel,
}) {
  const [search, setSearch] = useState("");
  const [selectedReference, setSelectedReference] = useState("");
  const [page, setPage] = useState(1);
  const loadPage = useCallback(
    async (signal) => {
      if (!serverPaging) return null;
      if (search.trim())
        await new Promise((resolve) => setTimeout(resolve, 180));
      signal.throwIfAborted();
      const first = await getBillingReservationOptionsPage(
        { page, pageSize: 10, search },
        signal,
      );
      const last = Math.max(1, first.pagination.totalPages);
      return page > last
        ? getBillingReservationOptionsPage(
            { page: last, pageSize: 10, search },
            signal,
          )
        : first;
    },
    [serverPaging, page, search],
  );
  const records = useAdminRecordsData(loadPage);
  const reservations = serverPaging
    ? (records.content?.reservations ?? EMPTY_RESERVATIONS)
    : localReservations;
  const error =
    parentError ||
    (records.error
      ? records.error.message ||
        "Reservations could not be loaded. Check your connection and try again."
      : "");
  const isLoading =
    parentLoading || (serverPaging && !records.content && !error);
  const pageCount = Math.max(1, records.content?.pagination.totalPages ?? 1);
  const currentPage = records.content?.pagination.page ?? page;

  const dialogRef = useDialogFocus(true, () => onCancel());
  useEffect(() => {
    const previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousBodyOverflow;
    };
  }, []);

  const filteredReservations = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query || serverPaging) return reservations;
    return reservations.filter((reservation) => {
      const customer = reservation.customerSnapshot || {};
      const vehicle = reservationVehicleName(reservation.vehicleSnapshot);
      return [
        reservation.reference,
        customer.fullName,
        customer.phoneNumber,
        vehicle,
        reservation.vehicleSnapshot?.registrationNumber,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [reservations, search, serverPaging]);
  const selectedReservation = reservations.find(
    (reservation) => reservation.reference === selectedReference,
  );

  return (
    <div className="reservation-picker-overlay">
      <section
        aria-labelledby="reservation-picker-title"
        aria-modal="true"
        className="reservation-picker-dialog"
        role="dialog"
        ref={dialogRef}
        tabIndex={-1}
      >
        <header className="reservation-picker-header admin-modal-heading">
          <div className="admin-modal-heading__content">
            <span className="admin-modal-heading__eyebrow">
              BILLING / RESERVATION
            </span>
            <h2
              className="admin-modal-heading__title"
              id="reservation-picker-title"
            >
              Select a completed reservation
            </h2>
            <p className="admin-modal-heading__description">
              Choose the trip to load its customer, vehicle, dates, and agreed
              rental rates into the bill intake.
            </p>
          </div>
          <button
            aria-label="Close and return to billing history"
            className="reservation-picker-close admin-modal-close"
            onClick={() => onCancel()}
            type="button"
          >
            <span aria-hidden="true" className="material-symbols-outlined">
              close
            </span>
          </button>
        </header>

        {notice && (
          <div className="reservation-picker-notice" role="status">
            <span className="material-symbols-outlined" aria-hidden="true">
              info
            </span>
            <span>{notice}</span>
            {existingBillPath && (
              <button
                className="reservation-picker-view-bill"
                onClick={() => onCancel(existingBillPath)}
                type="button"
              >
                View bill
              </button>
            )}
          </div>
        )}

        <label className="reservation-picker-search">
          <span aria-hidden="true" className="material-symbols-outlined">
            search
          </span>
          <input
            data-initial-focus
            autoComplete="off"
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
              setSelectedReference("");
            }}
            placeholder="Search reference, customer, or vehicle"
            type="search"
            value={search}
          />
        </label>

        {error ? (
          <div className="reservation-picker-state" role="alert">
            <span className="material-symbols-outlined" aria-hidden="true">
              cloud_off
            </span>
            <p>{error}</p>
            <button
              className="reservation-picker-secondary"
              onClick={parentError ? onRetry : records.retry}
              type="button"
            >
              Try again
            </button>
          </div>
        ) : isLoading ? (
          <div className="reservation-picker-state" role="status">
            <span
              aria-hidden="true"
              className="material-symbols-outlined reservation-picker-spinner"
            >
              progress_activity
            </span>
            <p>Loading completed reservations…</p>
          </div>
        ) : filteredReservations.length === 0 ? (
          <div className="reservation-picker-state">
            <span className="material-symbols-outlined" aria-hidden="true">
              receipt_long
            </span>
            <p>
              {reservations.length
                ? "No completed, unbilled reservation matches your search."
                : "There are no completed reservations waiting for a bill."}
            </p>
          </div>
        ) : (
          <div
            aria-label="Completed reservations without an active bill"
            className="reservation-picker-list"
          >
            {filteredReservations.map((reservation) => {
              const customer = reservation.customerSnapshot || {};
              const vehicle = reservation.vehicleSnapshot || {};
              const isSelected = selectedReference === reservation.reference;
              return (
                <button
                  aria-pressed={isSelected}
                  className={`reservation-picker-row${isSelected ? " is-selected" : ""}`}
                  key={reservation.apiId || reservation.reference}
                  onClick={() => setSelectedReference(reservation.reference)}
                  type="button"
                >
                  <span
                    aria-hidden="true"
                    className={`reservation-picker-radio${isSelected ? " is-selected" : ""}`}
                  >
                    {isSelected && (
                      <span className="material-symbols-outlined">check</span>
                    )}
                  </span>
                  <span className="reservation-picker-row-main">
                    <span className="reservation-picker-row-title">
                      <strong>{reservation.reference}</strong>
                      <span className="reservation-picker-completed">
                        Completed
                      </span>
                    </span>
                    <span className="reservation-picker-row-details">
                      <span>
                        {customer.fullName || "Customer details unavailable"}
                      </span>
                      <span>{reservationVehicleName(vehicle)}</span>
                      {vehicle.registrationNumber && (
                        <span>{vehicle.registrationNumber}</span>
                      )}
                    </span>
                    <span className="reservation-picker-row-dates">
                      <span>
                        Pickup {reservationDateTime(reservation.pickupAt)}
                      </span>
                      <span>
                        Return {reservationDateTime(reservation.returnAt)}
                      </span>
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className="material-symbols-outlined reservation-picker-row-arrow"
                  >
                    arrow_forward
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {serverPaging && pageCount > 1 && (
          <nav
            aria-label="Reservation pages"
            className="reservation-picker-footer"
          >
            <button
              type="button"
              className="reservation-picker-secondary"
              disabled={currentPage === 1}
              onClick={() => {
                setPage(currentPage - 1);
                setSelectedReference("");
              }}
            >
              Previous
            </button>
            <span aria-live="polite">
              Page {currentPage} / {pageCount}
            </span>
            <button
              type="button"
              className="reservation-picker-secondary"
              disabled={currentPage >= pageCount}
              onClick={() => {
                setPage(currentPage + 1);
                setSelectedReference("");
              }}
            >
              Next
            </button>
          </nav>
        )}
        <footer className="reservation-picker-footer">
          <span>
            {selectedReservation
              ? `Selected ${selectedReservation.reference}`
              : `${filteredReservations.length} reservation${filteredReservations.length === 1 ? "" : "s"} available`}
          </span>
          <div>
            <button
              className="reservation-picker-secondary"
              onClick={() => onCancel()}
              type="button"
            >
              Cancel
            </button>
            <button
              className="reservation-picker-primary"
              disabled={
                !selectedReservation ||
                isLoading ||
                isContinuing ||
                Boolean(error)
              }
              onClick={() => onContinue(selectedReservation)}
              type="button"
            >
              {isContinuing ? "Loading reservation…" : "Continue"}
              <span aria-hidden="true" className="material-symbols-outlined">
                arrow_forward
              </span>
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}
