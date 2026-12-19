/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useAdminContent } from "../shared/admin-content-context.js";
import "./ReservationGreeting.scss";
import { formatSelectedDate } from "../../../utils/date-time.js";
import {
  displayReservationReference,
  formatSelectedTime,
} from "../shared/admin-form-utils.js";

function Shield() {
  return (
    <svg
      className="w-5 h-5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path
        d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function ReservationGreeting({
  form,
  confirmed,
  reservationStatus = confirmed ? "CONFIRMED" : "DRAFT",
  pdfMode = false,
  variant = "reservation",
  invoiceReference = "",
  paymentStatus = "PREVIEW",
}) {
  const screens = useAdminContent().screens;
  const reservationContent = screens.reservation;
  const billingDisplayText = screens.billing.displayText;
  const isBilling = variant === "billing";
  const copy = isBilling
    ? billingDisplayText.preview.greeting
    : reservationContent.greeting;
  const normalizedReservationStatus = String(reservationStatus).toUpperCase();
  const reservationStatusLabel =
    copy.statusLabels?.[normalizedReservationStatus] ||
    (confirmed ? copy.confirmed : copy.preview);
  const displayText = isBilling
    ? billingDisplayText
    : reservationContent.displayText;
  const date = (value) =>
    value ? formatSelectedDate(value) : copy.pendingDate;
  const time = (value) =>
    formatSelectedTime(value, displayText.preview.emptyValue);
  const paymentStatusLabel =
    billingDisplayText.preview.paymentStatusLabels[paymentStatus] ||
    paymentStatus;
  const isVoidedBilling = isBilling && paymentStatus === "VOID";
  return (
    <section className="reservation-greeting mb-4 p-6 rounded-md bg-gradient-to-r from-[var(--admin-surface,_#171510)] via-[var(--admin-surface,_#141414)] to-[var(--admin-surface,_#121212)] border border-[var(--admin-primary,_#f5c542)]/30 shadow-lg relative overflow-hidden backdrop-blur-md">
      <div className="absolute -right-12 -top-12 w-48 h-48 bg-[var(--admin-primary,_#f5c542)]/5 rounded-full blur-2xl pointer-events-none" />
      <div className="reservation-greeting-heading flex flex-row items-center justify-between gap-3 pb-4 border-b border-[var(--admin-surface-container-high,_#282727)] relative z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 shrink-0 rounded-lg bg-[var(--admin-primary,_#f5c542)]/10 border border-[var(--admin-primary,_#f5c542)]/40 flex items-center justify-center text-[var(--admin-primary,_#f5c542)] shadow-sm">
            <Shield />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono font-bold tracking-widest text-[var(--admin-primary,_#f5c542)] uppercase">
                {isBilling
                  ? copy.eyebrow
                  : normalizedReservationStatus === "CANCELLED" ||
                      normalizedReservationStatus === "CANCELED"
                    ? reservationStatusLabel
                    : confirmed
                      ? copy.confirmed
                      : copy.draft}
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            </div>
            <div className="text-xs text-neutral-400 font-medium">
              {isBilling
                ? invoiceReference
                  ? `${copy.invoiceReferenceLabel} #${invoiceReference}`
                  : copy.invoiceReferencePending
                : form.reservationId
                  ? `${copy.reference} #${displayReservationReference(form.reservationId)}`
                  : `${copy.reference} ${displayText.preview.referencePending.toLowerCase()}.`}
            </div>
          </div>
        </div>
        <span
          className={`w-fit shrink-0 text-[10px] uppercase font-bold tracking-wider px-2.5 py-1 rounded-full border flex items-center gap-1.5 ${isVoidedBilling ? "bg-rose-950/40 text-rose-300 border-rose-500/40" : "bg-[var(--admin-surface-container-low,_#1c1a12)] text-[var(--admin-primary,_#f5c542)] border-[var(--admin-primary,_#f5c542)]/30"}`}
        >
          {isBilling && paymentStatus === "PAID" ? (
            <span
              aria-hidden="true"
              className="material-symbols-outlined reservation-paid-icon"
            >
              verified
            </span>
          ) : isVoidedBilling ? (
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-[14px]"
            >
              block
            </span>
          ) : (
            <svg
              className="w-3.5 h-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              viewBox="0 0 24 24"
            >
              <path
                d="M5 13l4 4L19 7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
          {isBilling
            ? paymentStatusLabel
            : confirmed || pdfMode
              ? reservationStatusLabel
              : copy.preview}
        </span>
      </div>
      <div className="mt-4 relative z-10">
        <h3
          className="text-base md:text-lg font-bold text-white tracking-tight flex flex-wrap items-center gap-2"
          style={{ fontFamily: "Sora, sans-serif" }}
        >
          {isBilling ? (
            <>
              {copy.title}{" "}
              <span className="text-[var(--admin-primary,_#f5c542)]">
                {form.customerName || copy.fallbackCustomer}
              </span>
            </>
          ) : (
            <>
              {confirmed ? copy.heading : copy.draftHeading}
              <span className="text-[var(--admin-primary,_#f5c542)]">
                {date(form.pickupDate)} – {date(form.returnDate)}
              </span>
            </>
          )}
        </h3>
        <p className="text-xs text-neutral-400 mt-1.5 leading-relaxed max-w-3xl">
          {isBilling
            ? copy.description
            : `${copy.thanks} ${form.customerName}. ${form.vehicleName} — ${confirmed ? copy.description : copy.draftDescription}`}
        </p>
      </div>
      <div className="mt-4 pt-3 border-t border-[var(--admin-surface-container,_#202020)] flex flex-wrap items-center gap-2 relative z-10">
        {isBilling ? (
          <span className="px-2.5 py-1 rounded bg-[var(--admin-surface-container-low,_#181818)] border border-[var(--admin-surface-container-high,_#272626)] text-[11px] text-neutral-300 font-mono font-medium flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[14px] text-[var(--admin-primary,_#f5c542)]">
              confirmation_number
            </span>
            {copy.reservationLabel}:{" "}
            {form.bookingId || displayText.preview.emptyValue}
          </span>
        ) : (
          <span className="px-2.5 py-1 rounded bg-[var(--admin-surface-container-low,_#181818)] border border-[var(--admin-surface-container-high,_#272626)] text-[11px] text-neutral-300 font-mono font-medium flex items-center gap-1.5">
            <svg
              className="w-3.5 h-3.5 shrink-0 text-[var(--admin-primary,_#f5c542)]"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <rect height="18" rx="2" ry="2" width="18" x="3" y="4" />
              <path d="M16 2v4M8 2v4M3 10h18" />
            </svg>
            {copy.dates}: {date(form.pickupDate)}, {time(form.pickupTime)} →{" "}
            {date(form.returnDate)}, {time(form.returnTime)}
          </span>
        )}
        <span className="px-2.5 py-1 rounded bg-[var(--admin-surface-container-low,_#181818)] border border-[var(--admin-surface-container-high,_#272626)] text-[11px] text-emerald-400 font-mono font-medium flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          {isBilling ? copy.vehicleLabel : copy.vehicle}:{" "}
          {isBilling ? form.vehicle : form.vehicleName}
        </span>
        <span
          className={`px-2.5 py-1 rounded bg-[var(--admin-surface-container-low,_#181818)] border text-[11px] font-mono font-medium flex items-center gap-1.5 ${isVoidedBilling ? "border-rose-500/30 text-rose-300" : "border-[var(--admin-surface-container-high,_#272626)] text-[var(--admin-primary,_#f5c542)]"}`}
        >
          {isBilling && paymentStatus === "PAID" ? (
            <span
              aria-hidden="true"
              className="material-symbols-outlined reservation-paid-icon"
            >
              verified
            </span>
          ) : isVoidedBilling ? (
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-[14px]"
            >
              block
            </span>
          ) : (
            <Shield />
          )}
          {isBilling
            ? `${copy.paymentLabel}: ${paymentStatusLabel}`
            : confirmed || pdfMode
              ? reservationStatusLabel
              : copy.preview}
        </span>
      </div>
    </section>
  );
}
