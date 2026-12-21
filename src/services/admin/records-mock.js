/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { reservations } from "../../data/admin/fixtures/reservations.json";
import { reservations as reservationDetails } from "../../data/admin/fixtures/reservation-details.json";
import { invoices } from "../../data/admin/fixtures/invoices.json";
import { customers } from "../../data/admin/fixtures/customers.json";
import { vehicles } from "../../data/admin/fixtures/vehicles.json";
import { mapInvoiceRecord } from "./invoice-record-mapper.js";
import { mapReservationRecord } from "./reservation-record-mapper.js";

const customersById = new Map(
  customers.map((customer) => [customer.customerId, customer]),
);
const vehiclesById = new Map(
  vehicles.map((vehicle) => [vehicle.vehicleId, vehicle]),
);
const reservationsById = new Map(
  reservationDetails.map((reservation) => [
    reservation.reservationId,
    reservation,
  ]),
);
const reservationStatusOverrides = new Map();
const invoicePaymentOverrides = new Map();

function activeInvoiceForReservation(reservationId) {
  const invoice = invoices.find((record) => {
    const override = invoicePaymentOverrides.get(record.invoiceId);
    return (
      record.reservationId === reservationId &&
      (override?.status || record.status) !== "VOID"
    );
  });
  if (!invoice) return null;
  const paymentOverride = invoicePaymentOverrides.get(invoice.invoiceId);
  return {
    id: invoice.invoiceId,
    reference: invoice.invoiceId,
    status: paymentOverride?.status || invoice.status,
  };
}

export const localAdminRecords = {
  reservations: () =>
    reservations.map((reservation) => {
      const reservationReference =
        reservation.reference || reservation.reservationId;
      const hasInvoiceRecord = invoices.some(
        (invoice) => invoice.reservationId === reservationReference,
      );
      const statusOverride =
        reservationStatusOverrides.get(reservationReference);
      return mapReservationRecord({
        ...reservation,
        ...(statusOverride
          ? { status: statusOverride, updatedAt: new Date().toISOString() }
          : {}),
        customerSnapshot: {
          fullName: reservation.customerName,
          phoneNumber: reservation.customerPhone,
        },
        vehicleName: reservation.vehicleName,
        vehicleRegistrationNumber: reservation.vehicleRegistration,
        activeInvoice:
          activeInvoiceForReservation(reservationReference) ||
          (hasInvoiceRecord ||
          reservationStatusOverrides.has(reservationReference)
            ? null
            : reservation.activeInvoice),
      });
    }),
  invoices: () =>
    invoices.map((invoice) => {
      const paymentOverride = invoicePaymentOverrides.get(invoice.invoiceId);
      const reservation = reservationsById.get(invoice.reservationId);
      const customer = customersById.get(invoice.customerId) || {};
      const vehicle = vehiclesById.get(reservation?.vehicleId) || {};
      return mapInvoiceRecord({
        ...invoice,
        ...paymentOverride,
        id: invoice.invoiceId,
        reference: invoice.invoiceId,
        reservation: reservation
          ? {
              ...reservation,
              id: reservation.reservationId,
              reference: reservation.reference || reservation.reservationId,
              customer: { ...customer, id: customer.customerId },
              vehicle: { ...vehicle, id: vehicle.vehicleId },
            }
          : null,
        reservationId:
          reservation?.reference ||
          reservation?.reservationId ||
          invoice.reservationId,
        customerSnapshot: customer,
        vehicleSnapshot: vehicle,
        paidAmountInRupees:
          paymentOverride?.paidAmountInRupees ??
          (invoice.status === "PAID" ? invoice.totalAmountInRupees : 0),
      });
    }),
  vehicles: () => {
    const availabilityByVehicleId = new Map(
      vehicles.map(({ vehicleId }) => [vehicleId, "AVAILABLE"]),
    );
    const now = Date.now();
    for (const { vehicleId, status, pickupAt, returnAt } of reservations) {
      if (
        status === "CONFIRMED" &&
        Date.parse(pickupAt) <= now &&
        now < Date.parse(returnAt)
      )
        availabilityByVehicleId.set(vehicleId, "ON_RENT");
    }

    return vehicles
      .filter(
        ({ status, vehicleId }) =>
          status === "ACTIVE" &&
          vehicleOverrides.get(vehicleId)?.active !== false,
      )
      .map(({ vehicleId, seatingCapacity, ...vehicle }) => ({
        ...vehicle,
        id: vehicleId,
        active: true,
        seatCount: seatingCapacity,
        availability: availabilityByVehicleId.get(vehicleId),
        ...vehicleOverrides.get(vehicleId),
      }));
  },
};

export function updateLocalMockReservationStatus(reference, status) {
  if (!reservationsById.has(reference)) {
    throw new Error("The mock reservation could not be found.");
  }
  reservationStatusOverrides.set(reference, status);
  return localAdminRecords
    .reservations()
    .find((reservation) => reservation.reservationId === reference);
}

export function getLocalMockReservationById(id) {
  const normalizedId = String(id).startsWith("db-") ? String(id).slice(3) : id;
  const reservation = reservationDetails.find(
    (item) =>
      item.reservationId === normalizedId ||
      item.id === id ||
      item.reference === normalizedId,
  );
  if (!reservation) return null;
  const statusOverride = reservationStatusOverrides.get(
    reservation.reservationId,
  );
  return mapReservationRecord({
    ...reservation,
    id: reservation.reservationId,
    ...(statusOverride
      ? { status: statusOverride, updatedAt: new Date().toISOString() }
      : {}),
    reference: reservation.reference || reservation.reservationId,
    displayReference: reservation.displayReference || reservation.reservationId,
    activeInvoice: activeInvoiceForReservation(reservation.reservationId),
    customer: customersById.get(reservation.customerId),
    vehicle: vehiclesById.get(reservation.vehicleId),
  });
}

export function recordLocalMockInvoicePayment(invoiceId, input) {
  const invoice = invoices.find((record) => record.invoiceId === invoiceId);
  if (!invoice) throw new Error("The mock invoice could not be found.");
  const currentOverride = invoicePaymentOverrides.get(invoiceId) || {};
  const paidAmountInRupees =
    currentOverride.paidAmountInRupees ??
    (invoice.status === "PAID" ? invoice.totalAmountInRupees : 0);
  const remainingBalance = invoice.totalAmountInRupees - paidAmountInRupees;
  if (invoice.status === "VOID" || input.amountRupees !== remainingBalance) {
    throw new Error("The payment must settle the invoice's remaining balance.");
  }
  const payment = {
    reference: `LOCAL-PAY-${Date.now()}`,
    method: input.method,
    collection: input.collection,
    amountRupees: input.amountRupees,
    paidAt: new Date().toISOString(),
    externalReference: input.externalReference || null,
  };
  const updatedOverride = {
    ...currentOverride,
    status: "PAID",
    paidAmountInRupees: invoice.totalAmountInRupees,
    payments: [...(currentOverride.payments || []), payment],
  };
  invoicePaymentOverrides.set(invoiceId, updatedOverride);
  const updatedInvoice = localAdminRecords
    .invoices()
    .find((record) => record.invoiceId === invoiceId);
  return { payment, invoice: updatedInvoice };
}

export function voidLocalMockInvoice(invoiceId, reason) {
  const invoice = invoices.find((record) => record.invoiceId === invoiceId);
  if (!invoice) throw new Error("The mock invoice could not be found.");
  const currentOverride = invoicePaymentOverrides.get(invoiceId) || {};
  if (
    (currentOverride.status || invoice.status) !== "PENDING" ||
    currentOverride.payments?.length ||
    invoice.payments?.length
  ) {
    throw new Error("Only unpaid, non-void invoices can be voided.");
  }
  const normalizedReason = String(reason || "").trim();
  if (!normalizedReason || normalizedReason.length > 300) {
    throw new Error("Enter a reason of 1 to 300 characters.");
  }
  invoicePaymentOverrides.set(invoiceId, {
    ...currentOverride,
    status: "VOID",
    voidReason: normalizedReason,
    voidedAt: new Date().toISOString(),
  });
  return localAdminRecords
    .invoices()
    .find((record) => record.invoiceId === invoiceId);
}

const vehicleOverrides = new Map();

export function updateLocalMockVehicle(id, data) {
  if (!vehiclesById.has(id))
    throw new Error("The mock vehicle could not be found.");
  vehicleOverrides.set(id, { ...vehicleOverrides.get(id), ...data });
}

export function deleteLocalMockVehicle(id) {
  if (!vehiclesById.has(id))
    throw new Error("The mock vehicle could not be found.");
  vehicleOverrides.set(id, { ...vehicleOverrides.get(id), active: false });
}
