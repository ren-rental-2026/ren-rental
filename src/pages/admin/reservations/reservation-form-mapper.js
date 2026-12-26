/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { toIndiaFormDateTime } from "../../../utils/date-time.js";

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

export function reservationToForm(reservation, initialForm = {}) {
  const customer = reservation.customerSnapshot || {};
  const vehicle = reservation.vehicleSnapshot || {};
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
    dailyRate: toRupeeInput(reservation.pricing?.dailyRateInRupees),
    extraHourRate: toRupeeInput(reservation.pricing?.extraHourRateInRupees),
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
