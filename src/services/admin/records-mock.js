/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { reservations } from "../../data/admin/fixtures/reservations.json";
import { invoices } from "../../data/admin/fixtures/invoices.json";
import { customers } from "../../data/admin/fixtures/customers.json";
import { vehicles } from "../../data/admin/fixtures/vehicles.json";

const customersById = new Map(
  customers.map((customer) => [customer.customerId, customer]),
);
const vehiclesById = new Map(
  vehicles.map((vehicle) => [vehicle.vehicleId, vehicle]),
);
const reservationsById = new Map(
  reservations.map((reservation) => [reservation.reservationId, reservation]),
);

export const localAdminRecords = {
  reservations: () =>
    reservations.map((reservation) => ({
      ...reservation,
      customerSnapshot: customersById.get(reservation.customerId),
      vehicleSnapshot: vehiclesById.get(reservation.vehicleId),
    })),
  invoices: () =>
    invoices.map((invoice) => {
      const reservation = reservationsById.get(invoice.reservationId);
      return {
        ...invoice,
        customerSnapshot: customersById.get(invoice.customerId),
        reservationSnapshot: reservation,
        vehicleSnapshot: vehiclesById.get(reservation.vehicleId),
        paidAmountInRupees:
          invoice.status === "PAID" ? invoice.totalAmountInRupees : 0,
      };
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
