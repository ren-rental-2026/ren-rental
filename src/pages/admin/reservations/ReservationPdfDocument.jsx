/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useMemo } from "react";
import { paymentMethodLabel } from "../shared/payment-method-label.js";
import {
  formatSelectedDate,
  toIndiaTimestamp,
} from "../../../utils/date-time.js";
import "../shared/AdminDocumentPreview.scss";
import { useAdminContent } from "../shared/admin-content-context.js";
import {
  InvoiceCard,
  InvoiceField,
  InvoiceRow,
  InvoiceSectionTitle,
} from "../shared/AdminFormComponents.jsx";
import {
  displayReservationReference,
  formatContentMessage,
  formatMoney,
  formatSelectedTime,
  toAmount,
} from "../shared/admin-form-utils.js";
import ReservationGreeting from "./ReservationGreeting.jsx";

export default function ReservationPdfDocument({
  form,
  confirmed = false,
  reservationStatus = confirmed ? "CONFIRMED" : "DRAFT",
  pdfMode = false,
  dispatchChecks = [],
  totalsOverride = null,
}) {
  const adminContent = useAdminContent();
  const { reservation, billing } = adminContent.screens;
  const { intake } = adminContent.shared;
  const {
    displayText,
    terrainProfiles,
    paymentModes,
    dispatchChecks: reservationDispatchChecks,
  } = reservation;
  const { billingSchemes } = billing;
  const { selfRental } = displayText;

  const duration = useMemo(() => {
    if (
      !form.pickupDate ||
      !form.pickupTime ||
      !form.returnDate ||
      !form.returnTime
    ) {
      return { totalHours: 0, days: 0, extraHours: 0, valid: false };
    }

    const start = new Date(toIndiaTimestamp(form.pickupDate, form.pickupTime));
    const end = new Date(toIndiaTimestamp(form.returnDate, form.returnTime));
    const hours = (end.getTime() - start.getTime()) / 3_600_000;

    if (!Number.isFinite(hours) || hours <= 0) {
      return { totalHours: 0, days: 0, extraHours: 0, valid: false };
    }

    const totalHours = Math.ceil(hours);
    return {
      totalHours,
      days: Math.floor(totalHours / 24),
      extraHours: totalHours % 24,
      valid: true,
    };
  }, [form.pickupDate, form.pickupTime, form.returnDate, form.returnTime]);

  const totals = useMemo(() => {
    if (totalsOverride) return totalsOverride;

    const baseRental =
      form.billingScheme === "package"
        ? toAmount(form.packageAmount)
        : form.billingScheme === "km"
          ? toAmount(form.plannedDistance) * toAmount(form.perKmRate)
          : duration.days * toAmount(form.dailyRate) +
            duration.extraHours * toAmount(form.extraHourRate);
    const terrain = terrainProfiles.find(
      (profile) => profile.id === form.terrain,
    );
    const terrainSurcharge = terrain?.surchargeAmount ?? 0;
    const securityDeposit = toAmount(form.securityDeposit);
    const subtotal = baseRental + terrainSurcharge + securityDeposit;
    const grossTotal = subtotal;
    const advancePaid = toAmount(form.advancePaid);

    return {
      baseRental,
      terrainSurcharge,
      securityDeposit,
      subtotal,
      grossTotal,
      advancePaid,
      balanceDue: Math.max(0, grossTotal - advancePaid),
    };
  }, [duration, form, terrainProfiles, totalsOverride]);

  const selectedTerrain = terrainProfiles.find(
    (profile) => profile.id === form.terrain,
  );
  const billingSchemeLabel =
    billingSchemes.find((scheme) => scheme.id === form.billingScheme)?.label ??
    displayText.preview.defaultBillingScheme;

  return (
    <article className="billing-invoice-sheet">
      <header className="billing-invoice-header">
        <div className="billing-invoice-brand">
          <span className="material-symbols-outlined">directions_car</span>
          <div className="billing-invoice-brand-copy">
            <strong>{displayText.preview.brandName}</strong>
            <span className="billing-invoice-brand-divider">|</span>
            <span className="billing-invoice-tagline">
              {displayText.preview.tagline}
            </span>
          </div>
        </div>
        <div className="billing-invoice-meta">
          <span>{displayText.preview.documentTitle}</span>
          <strong>
            {form.reservationId
              ? displayReservationReference(form.reservationId)
              : displayText.preview.referencePending}
          </strong>
          <small>
            {new Intl.DateTimeFormat("en-IN", {
              dateStyle: "medium",
              timeStyle: "short",
            }).format(new Date())}
          </small>
        </div>
      </header>
      <ReservationGreeting
        form={form}
        confirmed={confirmed}
        reservationStatus={reservationStatus}
        pdfMode={pdfMode}
      />
      <div className="billing-invoice-layout">
        <div className="billing-invoice-main-column">
          <InvoiceCard>
            <InvoiceSectionTitle
              icon="badge"
              title={displayText.sections.guestContact}
            />
            <div className="billing-invoice-fields">
              <InvoiceField
                label={displayText.fields.customerName.label}
                value={form.customerName}
              />
              <InvoiceField
                label={displayText.fields.customerPhone.label}
                value={form.customerPhone}
              />
              <InvoiceField
                label={displayText.preview.fields.governmentId}
                value={form.governmentId}
              />
              <InvoiceField
                label={displayText.preview.fields.emergencyContact}
                value={form.emergencyContact}
              />
              <InvoiceField
                label={displayText.preview.fields.customerEmail}
                value={form.customerEmail}
              />
              <InvoiceField
                label={intake.reservationTakenByLabel}
                value={
                  intake.responsiblePartyOptions.find(
                    (option) => option.value === form.takenBy,
                  )?.label || displayText.preview.emptyValue
                }
              />
              <InvoiceField
                label={intake.reservationCreatedByLabel}
                value={
                  intake.createdByOptions.find(
                    (option) => option.value === form.createdBy,
                  )?.label || displayText.preview.emptyValue
                }
              />
              <InvoiceField
                label={intake.referredByLabel}
                value={
                  intake.referredByOptions.find(
                    (option) => option.value === form.referredBy,
                  )?.label || displayText.preview.emptyValue
                }
              />
              <InvoiceField
                label={displayText.preview.fields.reservationId}
                value={
                  form.reservationId
                    ? displayReservationReference(form.reservationId)
                    : displayText.preview.referencePending
                }
              />
            </div>
          </InvoiceCard>
          <InvoiceCard>
            <InvoiceSectionTitle
              icon="route"
              title={displayText.preview.sections.itinerary}
            />
            <div className="billing-invoice-fields">
              <InvoiceField
                label={displayText.fields.pickupDateTime.label}
                value={`${form.pickupDate ? formatSelectedDate(form.pickupDate) : displayText.preview.emptyValue} · ${form.pickupTime ? formatSelectedTime(form.pickupTime) : displayText.preview.emptyValue}`}
              />
              <InvoiceField
                label={displayText.fields.returnDateTime.label}
                value={`${form.returnDate ? formatSelectedDate(form.returnDate) : displayText.preview.emptyValue} · ${form.returnTime ? formatSelectedTime(form.returnTime) : displayText.preview.emptyValue}`}
              />
              <InvoiceField
                label={displayText.summary.computedDuration}
                value={
                  duration.valid
                    ? formatContentMessage(displayText.preview.duration, {
                        days: duration.days,
                        hours: duration.extraHours,
                        totalHours: duration.totalHours,
                      })
                    : displayText.preview.durationUnavailable
                }
              />
              <InvoiceField
                label={displayText.preview.fields.pickupLocation}
                value={form.pickupLocation}
              />
              <InvoiceField
                label={displayText.preview.fields.destination}
                value={form.destination}
              />
            </div>
          </InvoiceCard>
          <InvoiceCard>
            <InvoiceSectionTitle
              icon="directions_car"
              title={displayText.preview.sections.vehicle}
            />
            <div className="billing-invoice-fields">
              <InvoiceField
                label={displayText.fields.vehicleName.label}
                value={form.vehicleName}
              />
              <InvoiceField
                label={displayText.preview.fields.vehicleRegistration}
                value={form.vehicleRegistration}
              />
              <InvoiceField
                label={displayText.preview.fields.billingScheme}
                value={billingSchemeLabel}
              />
              <InvoiceField
                label={displayText.preview.fields.terrain}
                value={selectedTerrain?.name}
              />
              <InvoiceField
                label={selfRental.label}
                value={form.selfDrive ? selfRental.yes : selfRental.no}
              />
            </div>
            {!form.selfDrive && (
              <p className="text-[12px] text-on-surface-variant">
                {selfRental.driverFeeNote}
              </p>
            )}
          </InvoiceCard>
          <InvoiceCard>
            <InvoiceSectionTitle
              icon="payments"
              title={displayText.sections.deposits}
            />
            <div className="billing-invoice-fields">
              <InvoiceField
                label={displayText.preview.fields.advancePaid}
                value={formatMoney(totals.advancePaid)}
              />
              <InvoiceField
                label={displayText.preview.fields.securityDeposit}
                value={formatMoney(totals.securityDeposit)}
              />
              <InvoiceField
                label={displayText.preview.fields.paymentMethod}
                value={paymentMethodLabel(form.paymentMode, paymentModes)}
              />
            </div>
          </InvoiceCard>
        </div>
        <aside className="billing-invoice-side-column">
          <InvoiceCard>
            <InvoiceSectionTitle
              icon="calculate"
              title={displayText.sections.estimate}
            />
            <div className="billing-invoice-lines">
              <InvoiceRow
                label={displayText.preview.summary.baseRental}
                value={formatMoney(totals.baseRental)}
              />
              <InvoiceRow
                label={displayText.preview.summary.terrainFee}
                value={formatMoney(totals.terrainSurcharge)}
              />
              <InvoiceRow
                label={displayText.preview.fields.securityDeposit}
                value={formatMoney(totals.securityDeposit)}
              />
              <InvoiceRow
                label={displayText.summary.subtotal}
                value={formatMoney(totals.subtotal)}
                emphasis
              />
              <InvoiceRow
                label={displayText.summary.grossTotal}
                value={formatMoney(totals.grossTotal)}
                emphasis
              />
            </div>
            <div className="billing-invoice-payment-summary">
              <span>{displayText.preview.summary.paymentAllocation}</span>
              <InvoiceRow
                label={displayText.summary.advancePaid}
                value={`-${formatMoney(totals.advancePaid)}`}
              />
              <InvoiceRow
                label={displayText.summary.balanceDueAtPickup}
                value={formatMoney(totals.balanceDue)}
                emphasis
              />
            </div>
          </InvoiceCard>
          <InvoiceCard>
            <InvoiceSectionTitle
              icon="fact_check"
              title={displayText.sections.pickupChecklist}
            />
            <div className="billing-invoice-lines">
              {reservationDispatchChecks.map((check) => (
                <InvoiceRow
                  key={check.id}
                  label={check.label}
                  value={
                    dispatchChecks.includes(check.id)
                      ? displayText.status.verified
                      : displayText.status.pending
                  }
                />
              ))}
            </div>
          </InvoiceCard>
          <InvoiceCard>
            <InvoiceSectionTitle
              icon="policy"
              title={displayText.policies.title}
            />
            <ul className="list-disc space-y-1.5 pl-4 text-[12px] text-on-surface-variant">
              {displayText.policies.items.map((policy) => (
                <li key={policy}>{policy}</li>
              ))}
            </ul>
          </InvoiceCard>
        </aside>
      </div>
      <footer className="billing-invoice-footer">
        <span>{displayText.preview.footer}</span>
      </footer>
    </article>
  );
}
