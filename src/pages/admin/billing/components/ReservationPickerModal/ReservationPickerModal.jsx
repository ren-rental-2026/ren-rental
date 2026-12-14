/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useEffect, useMemo, useState } from "react";
import {
  formatRecordDate,
  formatRecordTime,
} from "../../../shared/records/admin-records-utils.js";
import "./ReservationPickerModal.scss";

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
  reservations,
  isLoading,
  isContinuing = false,
  error,
  notice,
  existingBillPath,
  onRetry,
  onContinue,
  onCancel,
}) {
  const [search, setSearch] = useState("");
  const [selectedReference, setSelectedReference] = useState("");

  useEffect(() => {
    const previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onCancel]);

  const filteredReservations = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return reservations;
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
  }, [reservations, search]);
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
            autoComplete="off"
            onChange={(event) => setSearch(event.target.value)}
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
              onClick={onRetry}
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
