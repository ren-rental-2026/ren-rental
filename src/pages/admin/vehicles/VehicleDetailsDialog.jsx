/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useEffect, useId, useRef } from "react";
import { formatRecordDate } from "../shared/records/admin-records-utils.js";

function vehicleDate(value) {
  return Number.isFinite(Date.parse(value))
    ? formatRecordDate(value)
    : undefined;
}

function DetailsFields({ fields, record, notRecorded }) {
  return (
    <dl className="vehicle-dialog__fields">
      {fields.map(({ key, label }) => (
        <div key={key}>
          <dt className="text-xs text-on-surface-variant">{label}</dt>
          <dd className="ms-0 mt-1 text-sm">{record[key] ?? notRecorded}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function VehicleDetailsDialog({
  vehicle,
  title,
  imageUrl,
  availabilityLabel,
  pricing,
  copy,
  onClose,
}) {
  const dialogRef = useRef(null);
  const headingId = useId();
  const vehicleTitleId = useId();
  const fleetStatus = new Map([
    [true, copy.fleetStatusLabels.active],
    [false, copy.fleetStatusLabels.inactive],
  ]);
  const record = {
    ...vehicle,
    availabilityLabel,
    fleetStatusLabel: fleetStatus.get(vehicle.active),
    createdAt: vehicleDate(vehicle.createdAt),
    updatedAt: vehicleDate(vehicle.updatedAt),
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="vehicle-dialog modal-scroll-content"
      aria-modal="true"
      aria-labelledby={headingId}
      aria-describedby={vehicleTitleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header className="vehicle-dialog__header">
        <span className="vehicle-dialog__icon" aria-hidden="true">
          <span className="material-symbols-outlined">directions_car</span>
        </span>
        <div className="min-w-0">
          <h2
            id={headingId}
            className="font-label-caps text-sm font-semibold uppercase tracking-wider text-on-surface"
          >
            {copy.title}
          </h2>
          <p id={vehicleTitleId} className="text-xs text-on-surface-variant">
            {title}
          </p>
        </div>
        <button
          type="button"
          className="vehicle-dialog__close"
          aria-label={copy.close}
          onClick={onClose}
        >
          <span className="material-symbols-outlined" aria-hidden="true">
            close
          </span>
        </button>
      </header>
      <div className="vehicle-dialog__overview">
        <div className="vehicle-dialog__photo">
          {imageUrl ? (
            <img src={imageUrl} alt={title} decoding="async" />
          ) : (
            <span className="material-symbols-outlined" aria-hidden="true">
              directions_car
            </span>
          )}
        </div>
        <DetailsFields
          fields={copy.overviewFields}
          record={record}
          notRecorded={copy.notRecorded}
        />
      </div>
      {copy.sections.map(({ id, heading, fields }) => (
        <section className="vehicle-dialog__section" key={id}>
          <h3 className="font-label-caps text-sm font-semibold uppercase tracking-wider text-on-surface">
            {heading}
          </h3>
          <DetailsFields
            fields={fields}
            record={record}
            notRecorded={copy.notRecorded}
          />
        </section>
      ))}
      <footer className="vehicle-dialog__rate">
        <div>
          <p className="font-label-caps text-xs uppercase tracking-wider text-on-surface-variant">
            {pricing.label}
          </p>
          {pricing.note && (
            <p className="mt-1 text-xs text-on-surface-variant">
              {pricing.note}
            </p>
          )}
        </div>
        <p className="text-lg font-semibold text-primary">
          {[pricing.amount, pricing.unit].filter(Boolean).join(" ")}
        </p>
      </footer>
    </dialog>
  );
}
