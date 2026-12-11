/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { toIndiaFormDateTime } from "../../../components/calendarDateUtils";

export function vehicleDisplayName(vehicle) {
  if (vehicle?.name) return vehicle.name;
  return [
    vehicle.make,
    vehicle.model,
    vehicle.variant,
    vehicle.modelYear ? `(${vehicle.modelYear})` : null,
  ]
    .filter(Boolean)
    .join(" ");
}

export function reservationToPdfForm(reservation) {
  const customer = reservation.customerSnapshot;
  const vehicle = reservation.vehicleSnapshot;
  const pricing = reservation.pricing || {};
  const payment = reservation.payment || {};
  const pickup = reservation.pickupAt
    ? toIndiaFormDateTime(reservation.pickupAt)
    : { date: "", time: "" };
  const returnTrip = reservation.returnAt
    ? toIndiaFormDateTime(reservation.returnAt)
    : { date: "", time: "" };
  const scheme = String(pricing.billingScheme || "day").toLowerCase();
  const billingScheme = scheme.includes("package")
    ? "package"
    : scheme.includes("km") || scheme.includes("kilomet")
      ? "km"
      : "day";

  return {
    customerName: customer.fullName || "",
    customerPhone: customer.phoneNumber?.replace(/\D/g, "").slice(-10) || "",
    governmentId: reservation.driver?.governmentId || "",
    emergencyContact: reservation.driver?.emergencyContact || "",
    selfDrive: reservation.selfDrive ?? true,
    customerEmail: customer.email || "",
    createdBy: reservation.createdBy || "",
    referredBy: reservation.referredBy || "",
    takenBy: reservation.takenBy || "CUSTOMER",
    pickupDate: pickup.date,
    pickupTime: pickup.time,
    returnDate: returnTrip.date,
    returnTime: returnTrip.time,
    pickupLocation: reservation.itinerary?.pickupLocation || "",
    destination: reservation.itinerary?.destination || "",
    terrain: reservation.itinerary?.terrain || "highway",
    vehicleName: vehicleDisplayName(vehicle),
    vehicleRegistration: vehicle.registrationNumber || "",
    billingScheme,
    dailyRate: String(pricing.dailyRateInRupees ?? ""),
    extraHourRate: String(pricing.extraHourRateInRupees ?? ""),
    plannedDistance: String(reservation.itinerary?.plannedDistanceKm ?? ""),
    perKmRate: String(pricing.perKmRateInRupees ?? ""),
    packageAmount: String(pricing.packageAmountInRupees ?? ""),
    advancePaid: String(payment.advancePaidInRupees ?? ""),
    securityDeposit: String(payment.securityDepositInRupees ?? ""),
    paymentMode:
      String(payment.method || "").toLowerCase() ||
      (payment.collectionPlan === "AT_PICKUP" ? "not-paid" : ""),
    reservationId: reservation.reservationId,
  };
}

export function reservationToPdfTotals(reservation) {
  const pricing = reservation.pricing || {};
  const payment = reservation.payment || {};
  if (pricing.totalAmountInRupees == null) return null;

  const grossTotal = Number(pricing.totalAmountInRupees) || 0;
  const terrainSurcharge = Number(pricing.terrainSurchargeInRupees) || 0;
  const securityDeposit = Number(payment.securityDepositInRupees) || 0;
  const advancePaid = Number(payment.advancePaidInRupees) || 0;

  return {
    baseRental: Math.max(0, grossTotal - terrainSurcharge - securityDeposit),
    terrainSurcharge,
    securityDeposit,
    subtotal: grossTotal,
    grossTotal,
    advancePaid,
    balanceDue:
      payment.balanceDueInRupees == null
        ? Math.max(0, grossTotal - advancePaid)
        : Number(payment.balanceDueInRupees) || 0,
  };
}
