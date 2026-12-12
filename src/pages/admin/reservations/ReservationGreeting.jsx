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
  pdfMode = false,
}) {
  const { greeting: copy, displayText } = useAdminContent().screens.reservation;
  const date = (value) =>
    value ? formatSelectedDate(value) : copy.pendingDate;
  const time = (value) =>
    formatSelectedTime(value, displayText.preview.emptyValue);
  return (
    <section className="reservation-greeting mb-4 p-6 rounded-md bg-gradient-to-r from-[#171510] via-[#141414] to-[#121212] border border-[#f5c542]/30 shadow-lg relative overflow-hidden backdrop-blur-md">
      <div className="absolute -right-12 -top-12 w-48 h-48 bg-[#f5c542]/5 rounded-full blur-2xl pointer-events-none" />
      <div className="reservation-greeting-heading flex flex-row items-center justify-between gap-3 pb-4 border-b border-[#282727] relative z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 shrink-0 rounded-lg bg-[#f5c542]/10 border border-[#f5c542]/40 flex items-center justify-center text-[#f5c542] shadow-sm">
            <Shield />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono font-bold tracking-widest text-[#f5c542] uppercase">
                {confirmed ? copy.confirmed : copy.draft}
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            </div>
            <div className="text-xs text-neutral-400 font-medium">
              {copy.reference} #
              {displayReservationReference(form.reservationId)}
            </div>
          </div>
        </div>
        <span className="w-fit shrink-0 text-[10px] uppercase font-bold tracking-wider px-2.5 py-1 rounded-full bg-[#1c1a12] text-[#f5c542] border border-[#f5c542]/30 flex items-center gap-1.5">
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
          {confirmed || pdfMode ? copy.verified : copy.preview}
        </span>
      </div>
      <div className="mt-4 relative z-10">
        <h3
          className="text-base md:text-lg font-bold text-white tracking-tight flex flex-wrap items-center gap-2"
          style={{ fontFamily: "Sora, sans-serif" }}
        >
          {confirmed ? copy.heading : copy.draftHeading}
          <span className="text-[#f5c542]">
            {date(form.pickupDate)} – {date(form.returnDate)}
          </span>
        </h3>
        <p className="text-xs text-neutral-400 mt-1.5 leading-relaxed max-w-3xl">
          {copy.thanks} {form.customerName}. {form.vehicleName} —{" "}
          {confirmed ? copy.description : copy.draftDescription}
        </p>
      </div>
      <div className="mt-4 pt-3 border-t border-[#202020] flex flex-wrap items-center gap-2 relative z-10">
        <span className="px-2.5 py-1 rounded bg-[#181818] border border-[#272626] text-[11px] text-neutral-300 font-mono font-medium flex items-center gap-1.5">
          <svg
            className="w-3.5 h-3.5 shrink-0 text-[#f5c542]"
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
        <span className="px-2.5 py-1 rounded bg-[#181818] border border-[#272626] text-[11px] text-emerald-400 font-mono font-medium flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          {copy.vehicle}: {form.vehicleName}
        </span>
        <span className="px-2.5 py-1 rounded bg-[#181818] border border-[#272626] text-[11px] text-[#f5c542] font-mono font-medium flex items-center gap-1.5">
          <Shield />
          {confirmed || pdfMode ? copy.pass : copy.preview}
        </span>
      </div>
    </section>
  );
}
