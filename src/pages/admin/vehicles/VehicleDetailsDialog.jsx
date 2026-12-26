/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useEffect, useId, useRef, useState } from "react";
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

function VehicleDeleteConfirmation({
  copy,
  deleting,
  error,
  onCancel,
  onConfirm,
}) {
  const ref = useRef(null);
  const titleId = useId();
  const descriptionId = useId();
  useEffect(() => {
    const dialog = ref.current;
    const previousFocus = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      previousFocus?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="vehicle-delete-confirmation"
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        if (!deleting) onCancel();
      }}
    >
      <div className="w-10 h-10 rounded-full bg-error-container/30 text-error flex items-center justify-center">
        <span
          className="material-symbols-outlined text-[20px]"
          aria-hidden="true"
        >
          warning
        </span>
      </div>
      <div>
        <h3
          id={titleId}
          className="font-headline-md text-[18px] text-on-surface font-semibold"
        >
          {copy.deleteLabel}
        </h3>
        <p id={descriptionId} className="text-xs text-outline mt-1">
          {copy.deleteConfirmation}
        </p>
        {error && (
          <p className="text-xs text-error mt-1" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="flex items-center justify-end gap-3 pt-3">
        <button
          type="button"
          autoFocus
          disabled={deleting}
          onClick={onCancel}
          className="px-4 py-2 rounded-DEFAULT bg-surface-container text-on-surface-variant hover:text-on-surface text-xs font-medium transition-colors"
        >
          {copy.cancelLabel}
        </button>
        <button
          type="button"
          disabled={deleting}
          onClick={onConfirm}
          className="px-4 py-2 rounded-DEFAULT bg-error hover:bg-error-container text-on-error text-xs font-semibold transition-colors disabled:opacity-60"
        >
          {deleting ? copy.deletingLabel : copy.deleteLabel}
        </button>
      </div>
    </dialog>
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
  onEdit,
  onDelete,
}) {
  const dialogRef = useRef(null);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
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
    const previousFocus = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      previousFocus?.focus();
    };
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
        if (confirming || deleting) return;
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
        <div className="vehicle-dialog__actions">
          {onEdit && (
            <button
              type="button"
              className="vehicle-dialog__action"
              onClick={onEdit}
              aria-label={copy.editLabel}
              title={copy.editLabel}
              disabled={deleting || confirming}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                edit
              </span>
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              className="vehicle-dialog__action vehicle-dialog__action--delete"
              aria-label={copy.deleteLabel}
              title={copy.deleteLabel}
              disabled={deleting || confirming}
              onClick={() => {
                setDeleteError("");
                setConfirming(true);
              }}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                delete
              </span>
            </button>
          )}
          <button
            type="button"
            className="vehicle-dialog__close"
            aria-label={copy.close}
            onClick={onClose}
            disabled={deleting}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              close
            </span>
          </button>
        </div>
      </header>
      {confirming && (
        <VehicleDeleteConfirmation
          copy={copy}
          deleting={deleting}
          error={deleteError}
          onCancel={() => setConfirming(false)}
          onConfirm={async () => {
            setDeleting(true);
            try {
              await onDelete();
            } catch (error) {
              setDeleteError(error.message || copy.deleteError);
              setDeleting(false);
            }
          }}
        />
      )}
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
