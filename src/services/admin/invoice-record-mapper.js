/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { mapReservationRecord } from "./reservation-record-mapper.js";

function hasValues(value) {
  return value && typeof value === "object" && Object.keys(value).length > 0;
}

export function mapInvoiceRecord(record) {
  const relation = record.reservation || {};
  const savedReservation =
    record.intakeSnapshot?.reservationSnapshot ||
    record.reservationSnapshot ||
    {};
  const reservation = { ...relation, ...savedReservation };
  const reservationCustomer =
    savedReservation.customer || relation.customer || {};
  const customer =
    record.customerSnapshot ||
    savedReservation.customerSnapshot ||
    relation.customerSnapshot ||
    reservationCustomer;
  const vehicle =
    record.vehicleSnapshot ||
    savedReservation.vehicleSnapshot ||
    relation.vehicleSnapshot ||
    savedReservation.vehicle ||
    relation.vehicle ||
    {};
  const hasReservation =
    hasValues(relation) ||
    hasValues(savedReservation) ||
    Boolean(record.reservationSnapshot);
  const reservationSnapshot = hasReservation
    ? mapReservationRecord({
        ...reservation,
        id: reservation.id || record.reservationId,
        reference:
          reservation.reference ||
          reservation.displayReference ||
          record.reservationId,
        customer,
        customerSnapshot: customer,
        vehicle,
        vehicleSnapshot: vehicle,
      })
    : null;
  const payments = record.payments || [];

  return {
    apiId: record.id,
    invoiceId: record.reference || record.invoiceId || record.id,
    reservationId:
      reservation.reference ||
      reservation.displayReference ||
      record.reservationId,
    customerId: customer.id || customer.customerId || reservation.customerId,
    customerSnapshot: customer,
    reservationSnapshot,
    vehicleSnapshot: vehicle,
    status: record.status,
    voidReason: record.voidReason || null,
    voidedAt: record.voidedAt || null,
    createdAt: record.createdAt ?? record.issuedAt,
    intakeSnapshot: record.intakeSnapshot || null,
    createdBy: record.intakeSnapshot?.createdBy || null,
    referredBy: record.intakeSnapshot?.referredBy || null,
    billTo: record.billTo || record.intakeSnapshot?.billTo || "CUSTOMER",
    issuedAt: record.issuedAt,
    dueAt: record.dueAt,
    currency: record.currency || "INR",
    lineItems: (record.lineItems || []).map((item) => ({
      ...item,
      amountInRupees:
        item.amountRupees ??
        item.amountInRupees ??
        item.quantity * (item.unitAmountRupees ?? item.unitAmountInRupees),
    })),
    totalAmountInRupees: record.totalRupees ?? record.totalAmountInRupees ?? 0,
    subtotalInRupees: record.subtotalRupees ?? record.subtotalInRupees ?? 0,
    taxAmountInRupees: record.taxRupees ?? record.taxAmountInRupees ?? 0,
    discountAmountInRupees:
      record.discountRupees ?? record.discountAmountInRupees ?? 0,
    paidAmountInRupees:
      record.paidAmountInRupees ??
      payments.reduce((total, payment) => total + payment.amountRupees, 0),
    payments,
  };
}
