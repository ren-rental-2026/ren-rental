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
const activeInvoiceByReservationId = new Map(
  invoices
    .filter((invoice) => invoice.status !== "VOID")
    .map((invoice) => [
      invoice.reservationId,
      {
        id: invoice.invoiceId,
        reference: invoice.invoiceId,
        status: invoice.status,
      },
    ]),
);

export const localAdminRecords = {
  reservations: () =>
    reservations.map((reservation) => {
      const reservationReference =
        reservation.reference || reservation.reservationId;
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
        activeInvoice: reservationStatusOverrides.has(reservationReference)
          ? activeInvoiceByReservationId.get(reservationReference) || null
          : reservation.activeInvoice,
      });
    }),
  invoices: () =>
    invoices.map((invoice) => {
      const reservation = reservationsById.get(invoice.reservationId);
      const customer = customersById.get(invoice.customerId) || {};
      const vehicle = vehiclesById.get(reservation?.vehicleId) || {};
      return mapInvoiceRecord({
        ...invoice,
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
          invoice.status === "PAID" ? invoice.totalAmountInRupees : 0,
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
      .filter(({ status }) => status === "ACTIVE")
      .map(({ vehicleId, seatingCapacity, ...vehicle }) => ({
        ...vehicle,
        id: vehicleId,
        active: true,
        seatCount: seatingCapacity,
        availability: availabilityByVehicleId.get(vehicleId),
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
    activeInvoice:
      activeInvoiceByReservationId.get(reservation.reservationId) || null,
    customer: customersById.get(reservation.customerId),
    vehicle: vehiclesById.get(reservation.vehicleId),
  });
}
