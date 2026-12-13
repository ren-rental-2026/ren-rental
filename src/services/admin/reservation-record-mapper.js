/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */

function mergeNonNullValues(...records) {
  return records.reduce((merged, record) => {
    for (const [key, value] of Object.entries(record || {})) {
      if (value != null || !(key in merged)) merged[key] = value;
    }
    return merged;
  }, {});
}

function vehicleDisplayName(vehicle) {
  const modelName = [vehicle.make, vehicle.model, vehicle.variant]
    .filter(Boolean)
    .join(" ");
  return modelName && vehicle.modelYear
    ? `${modelName} (${vehicle.modelYear})`
    : modelName;
}

export function mapReservationRecord(record) {
  const customer = mergeNonNullValues(record.customerSnapshot, record.customer);
  const vehicle = record.vehicle || record.vehicleSnapshot || {};
  const pricing = record.pricing || {};
  const itinerary = record.itinerary || {};
  const payment = record.payment || {};
  const total = record.totalAmountRupees ?? pricing.totalAmountInRupees ?? 0;
  const advance = record.advancePaidRupees ?? payment.advancePaidInRupees ?? 0;
  const paymentMethod = record.paymentMethod ?? payment.method ?? "";
  const vehicleName =
    record.vehicleName || vehicle.name || vehicleDisplayName(vehicle);
  const registrationNumber =
    record.vehicleRegistrationNumber ?? vehicle.registrationNumber ?? null;
  const billingScheme = String(
    record.billingScheme ?? pricing.billingScheme ?? "DAY",
  ).toLowerCase();
  const reference =
    record.reference ||
    record.displayReference ||
    record.reservationId ||
    record.id;

  return {
    apiId: record.id || record.apiId,
    reference,
    displayReference: record.displayReference || reference,
    intakeRequestId: record.intakeRequestId || null,
    selfDrive: record.selfDrive ?? null,
    reservationId: reference,
    customerId: customer.id || customer.customerId || record.customerId,
    vehicleId: vehicle.id || vehicle.vehicleId || record.vehicleId,
    customerSnapshot: customer,
    vehicleSnapshot: {
      ...vehicle,
      ...(vehicle.id || vehicle.vehicleId || record.vehicleId
        ? { id: vehicle.id || vehicle.vehicleId || record.vehicleId }
        : {}),
      ...(vehicleName ? { name: vehicleName } : {}),
      ...(registrationNumber ? { registrationNumber } : {}),
      ...(vehicle.seatCount == null && vehicle.seatingCapacity != null
        ? { seatCount: vehicle.seatingCapacity }
        : {}),
    },
    dispatchChecks: record.dispatchChecks || [],
    status: ["ACTIVE", "PENDING"].includes(record.status)
      ? "CONFIRMED"
      : record.status,
    activeInvoice: record.activeInvoice || record.invoices?.[0] || null,
    createdBy: record.createdBy ?? null,
    referredBy: record.referredBy ?? null,
    takenBy: record.takenBy ?? "",
    createdAt: record.createdAt || null,
    updatedAt: record.updatedAt || null,
    cancellationReason: record.cancellationReason || null,
    pickupAt: record.pickupAt,
    returnAt: record.returnAt,
    pricing: {
      currency: record.currency ?? pricing.currency ?? "INR",
      billingScheme: billingScheme === "kilometre" ? "km" : billingScheme,
      totalAmountInRupees: total,
      dailyRateInRupees:
        record.dailyRateRupees ?? pricing.dailyRateInRupees ?? 0,
      extraHourRateInRupees:
        record.extraHourRateRupees ?? pricing.extraHourRateInRupees ?? 0,
      perKmRateInRupees:
        record.perKmRateRupees ?? pricing.perKmRateInRupees ?? 0,
      packageAmountInRupees:
        record.packageAmountRupees ?? pricing.packageAmountInRupees ?? 0,
      terrainSurchargeInRupees: pricing.terrainSurchargeInRupees ?? 0,
    },
    driver: {
      governmentId: customer.governmentId || record.driver?.governmentId || "",
      emergencyContact:
        customer.emergencyPhone || record.driver?.emergencyContact || "",
    },
    itinerary: {
      pickupLocation: record.pickupLocation ?? itinerary.pickupLocation ?? "",
      destination: record.destination ?? itinerary.destination ?? "",
      terrain: record.terrain ?? itinerary.terrain ?? "highway",
      plannedDistanceKm:
        record.plannedDistanceKm ?? itinerary.plannedDistanceKm ?? null,
    },
    payment: {
      method: String(paymentMethod).toLowerCase(),
      collectionPlan:
        record.paymentCollection ??
        payment.collectionPlan ??
        (paymentMethod ? "AT_BOOKING" : "AT_PICKUP"),
      advancePaidInRupees: advance,
      securityDepositInRupees:
        record.securityDepositRupees ?? payment.securityDepositInRupees ?? 0,
      balanceDueInRupees:
        record.balanceDueRupees ??
        payment.balanceDueInRupees ??
        Math.max(0, total - advance),
    },
  };
}
