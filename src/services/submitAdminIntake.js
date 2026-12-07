/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { DATA_ENDPOINTS } from "../../config/apiEndpoints.js";
import { toIndiaTimestamp } from "../components/calendarDateUtils.js";
import { apiRequest } from "../lib/api.js";
import { displayReservationReference } from "../pages/admin/admin-form-utils.js";

const toAmount = (value) => (value === "" || value == null ? 0 : Number(value));
const optionalAmount = (value) =>
  value === "" || value == null ? null : Number(value);
const paymentMethod = (value) => value.toUpperCase();
const billingScheme = (value) =>
  ({ day: "DAY", km: "KILOMETRE", package: "PACKAGE" })[value];

export function createReservationIntakePayload(form, dispatchChecks) {
  const payload = {
    requestId: form.requestId,
    customer: {
      fullName: form.customerName.trim(),
      phoneNumber: form.customerPhone.replace(/\D/g, ""),
      email: form.customerEmail.trim() || null,
      governmentId: form.governmentId.trim() || null,
      emergencyPhone: form.emergencyContact.replace(/\D/g, "") || null,
    },
    vehicleRegistrationNumber: form.vehicleRegistration.trim(),
    createdBy: form.createdBy,
    referredBy: form.referredBy,
    takenBy: form.takenBy,
    selfDrive: form.selfDrive,
    pickupAt: toIndiaTimestamp(form.pickupDate, form.pickupTime),
    returnAt: toIndiaTimestamp(form.returnDate, form.returnTime),
    billingScheme: billingScheme(form.billingScheme),
    dailyRateRupees: optionalAmount(form.dailyRate),
    extraHourRateRupees: optionalAmount(form.extraHourRate),
    perKmRateRupees: optionalAmount(form.perKmRate),
    packageAmountRupees: optionalAmount(form.packageAmount),
    pickupLocation: form.pickupLocation.trim(),
    destination: form.destination.trim(),
    terrain: form.terrain,
    plannedDistanceKm: toAmount(form.plannedDistance),
    advancePaidRupees: toAmount(form.advancePaid),
    securityDepositRupees: toAmount(form.securityDeposit),
    paymentMethod:
      form.paymentMode && form.paymentMode !== "not-paid"
        ? paymentMethod(form.paymentMode)
        : undefined,
    paymentCollection:
      form.paymentMode === "not-paid" ? "AT_PICKUP" : "AT_BOOKING",
    currency: "INR",
    dispatchChecks,
  };
  return Object.fromEntries(
    Object.entries(payload).filter(([, value]) => value !== undefined),
  );
}

export async function createReservationInApi(form, dispatchChecks) {
  return apiRequest(`${DATA_ENDPOINTS.reservations}/intake`, {
    method: "POST",
    expectedStatus: 201,
    body: JSON.stringify(createReservationIntakePayload(form, dispatchChecks)),
  });
}

async function findReservation(reference) {
  const query = new URLSearchParams({ search: reference });
  const response = await apiRequest(
    `${DATA_ENDPOINTS.reservations}?${query.toString()}`,
    { method: "GET", expectedStatus: 200 },
  );
  const records = response?.data ?? [];
  const exact = records.find((item) => item.reference === reference);
  if (exact) return exact;

  const matches = records.filter(
    (item) => displayReservationReference(item.reference) === reference,
  );
  if (matches.length > 1) {
    throw new Error(
      "More than one booking matches these dates. Use the full ID from All Reservations.",
    );
  }
  if (matches.length === 0)
    throw new Error("Reservation reference was not found.");
  return matches[0];
}

export async function createInvoiceInApi({
  form,
  customCharges,
  dispatchChecks,
  reference,
  retry = false,
}) {
  if (retry) {
    const query = new URLSearchParams({ search: reference });
    const { data } = await apiRequest(`${DATA_ENDPOINTS.invoices}?${query}`, {
      cache: "no-store",
      expectedStatus: 200,
    });
    const existing = data.find((invoice) => invoice.reference === reference);
    if (existing) return existing;
  }
  const reservation = await findReservation(form.bookingId.trim());
  const intake = {
    createdBy: form.createdBy,
    referredBy: form.referredBy,
    billTo: form.billTo,
    pickupAt: toIndiaTimestamp(form.pickupDate, form.pickupTime),
    returnAt: toIndiaTimestamp(form.returnDate, form.returnTime),
    billingScheme: billingScheme(form.billingScheme),
    dailyRateRupees: optionalAmount(form.dailyRate),
    extraHourRateRupees: optionalAmount(form.extraHourRate),
    perKmRateRupees: optionalAmount(form.perKmRate),
    packageAmountRupees: optionalAmount(form.packageAmount),
    odometerStartKm: toAmount(form.odometerStart),
    odometerReturnKm: toAmount(form.odometerReturn),
    includedDistanceKm: toAmount(form.includedDistance),
    tollChargesRupees: toAmount(form.tollCharges),
    fuelChargesRupees: toAmount(form.fuelCharges),
    driverChargesRupees: toAmount(form.driverCharges),
    cleaningChargesRupees: toAmount(form.cleaningCharges),
    lateReturnChargesRupees: toAmount(form.lateReturnCharges),
    damageChargesRupees: toAmount(form.damageCharges),
    customCharges: customCharges
      .filter((charge) => charge.label.trim() && charge.amount !== "")
      .map((charge) => ({
        description: charge.label.trim(),
        amountRupees: toAmount(charge.amount),
      })),
    discountRupees: toAmount(form.discount),
    gstRate: toAmount(form.gstRate),
    advancePaidRupees: toAmount(form.advancePaid),
    returnPaidRupees: toAmount(form.returnPaid),
    securityDepositRupees: toAmount(form.securityDeposit),
    paymentMethod: form.paymentMode
      ? paymentMethod(form.paymentMode)
      : undefined,
    dispatchChecks,
  };
  const response = await apiRequest(`${DATA_ENDPOINTS.invoices}/intake`, {
    method: "POST",
    expectedStatus: 201,
    body: JSON.stringify({
      reference,
      reservationId: reservation.id,
      intake,
    }),
  });
  return response.data;
}

export function createInvoiceReference() {
  return `INV-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}
