/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { toIndiaFormDateTime } from "../../../utils/date-time.js";
import customerFixture from "../../../data/admin/fixtures/customers.json";
import vehicleFixture from "../../../data/admin/fixtures/vehicles.json";

const customersById = new Map(
  customerFixture.customers.map((customer) => [customer.customerId, customer]),
);
const vehiclesById = new Map(
  vehicleFixture.vehicles.map((vehicle) => [vehicle.vehicleId, vehicle]),
);

function toRupeeInput(amountInRupees) {
  return amountInRupees == null ? "" : String(amountInRupees);
}

function displayVehicleName(vehicle) {
  return [
    vehicle.make,
    vehicle.model,
    vehicle.variant,
    vehicle.modelYear ? `(${vehicle.modelYear})` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export function reservationToForm(reservation, initialForm) {
  const customer =
    reservation.customerSnapshot ||
    customersById.get(reservation.customerId) ||
    {};
  const vehicle =
    reservation.vehicleSnapshot ||
    vehiclesById.get(reservation.vehicleId) ||
    {};
  const pickup = toIndiaFormDateTime(reservation.pickupAt);
  const returnTrip = toIndiaFormDateTime(reservation.returnAt);

  return {
    ...initialForm,
    customerName: customer?.fullName || "",
    customerPhone: customer?.phoneNumber?.replace(/\D/g, "").slice(-10) || "",
    customerEmail: customer?.email || "",
    createdBy: reservation.createdBy || "",
    referredBy: reservation.referredBy || "",
    takenBy: reservation.takenBy ?? "",
    governmentId: reservation.driver?.governmentId || "",
    emergencyContact: reservation.driver?.emergencyContact || "",
    selfDrive: reservation.selfDrive ?? true,
    pickupDate: pickup.date,
    pickupTime: pickup.time,
    returnDate: returnTrip.date,
    returnTime: returnTrip.time,
    pickupLocation:
      reservation.itinerary?.pickupLocation || initialForm.pickupLocation,
    destination: reservation.itinerary?.destination || "",
    terrain: reservation.itinerary?.terrain || "highway",
    vehicleName: displayVehicleName(vehicle) || initialForm.vehicleName,
    vehicleRegistration:
      vehicle?.registrationNumber || initialForm.vehicleRegistration,
    billingScheme: reservation.pricing?.billingScheme || "day",
    perKmRate: toRupeeInput(reservation.pricing?.perKmRateInRupees),
    plannedDistance: String(reservation.itinerary?.plannedDistanceKm || ""),
    packageAmount: toRupeeInput(reservation.pricing?.packageAmountInRupees),
    advancePaid: toRupeeInput(reservation.payment?.advancePaidInRupees),
    securityDeposit: toRupeeInput(reservation.payment?.securityDepositInRupees),
    paymentMode:
      reservation.payment?.method?.toLowerCase() ||
      (reservation.payment?.collectionPlan === "AT_PICKUP" ? "not-paid" : ""),
    reservationId: reservation.reservationId,
  };
}
