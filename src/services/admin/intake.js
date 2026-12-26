/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { PAGES_FUNCTION_ENDPOINTS } from "../../../config/api-endpoints.js";
import { toIndiaTimestamp } from "../../utils/date-time.js";
import { apiRequest } from "../api-client.js";
import { submitIdempotentRequest } from "./idempotent-request.js";
import { displayReservationReference } from "../../pages/admin/shared/admin-form-utils.js";
import { isLocalMockAdminRecords } from "./records-mode.js";

const toAmount = (value) => (value === "" || value == null ? 0 : Number(value));
const optionalAmount = (value) =>
  value === "" || value == null ? null : Number(value);
const paymentMethod = (value) => value.toUpperCase();
const billingScheme = (value) =>
  ({ day: "DAY", km: "KILOMETRE", package: "PACKAGE" })[value];

function reservationFormPayload(form, dispatchChecks) {
  const payload = {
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

export function createReservationIntakePayload(form, dispatchChecks) {
  return {
    requestId: form.requestId,
    ...reservationFormPayload(form, dispatchChecks),
  };
}

export function createReservationUpdatePayload(form, dispatchChecks) {
  return {
    ...reservationFormPayload(form, dispatchChecks),
    paymentMethod:
      form.paymentMode && form.paymentMode !== "not-paid"
        ? paymentMethod(form.paymentMode)
        : null,
  };
}

export async function createReservationInApi(form, dispatchChecks) {
  return submitIdempotentRequest(
    `${PAGES_FUNCTION_ENDPOINTS.reservations}/intake`,
    {
      method: "POST",
      expectedStatus: 201,
      body: JSON.stringify(
        createReservationIntakePayload(form, dispatchChecks),
      ),
    },
  );
}

export async function updateReservationInApi(id, form, dispatchChecks) {
  if (!id) throw new Error("A reservation identifier is required.");
  return apiRequest(
    `${PAGES_FUNCTION_ENDPOINTS.reservations}/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      expectedStatus: 200,
      body: JSON.stringify(
        createReservationUpdatePayload(form, dispatchChecks),
      ),
    },
  );
}

async function findReservation(reference) {
  const query = new URLSearchParams({ search: reference });
  const response = await apiRequest(
    `${PAGES_FUNCTION_ENDPOINTS.reservations}?${query.toString()}`,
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
  requestId,
  reservationId,
}) {
  const linkedReservationId =
    reservationId || (await findReservation(form.bookingId.trim())).id;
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
  const response = await submitIdempotentRequest(
    `${PAGES_FUNCTION_ENDPOINTS.invoices}/intake`,
    {
      method: "POST",
      expectedStatus: 201,
      body: JSON.stringify({
        requestId,
        reservationId: linkedReservationId,
        intake,
      }),
    },
  );
  return response.data;
}

export async function recordInvoicePaymentInApi({
  invoiceId,
  method,
  collection,
  amountRupees,
  externalReference,
  requestId = crypto.randomUUID(),
}) {
  const payment = {
    method: paymentMethod(method),
    collection,
    amountRupees: toAmount(amountRupees),
    ...(externalReference?.trim()
      ? { externalReference: externalReference.trim() }
      : {}),
  };

  if (import.meta.env.DEV && isLocalMockAdminRecords()) {
    const { recordLocalMockInvoicePayment } = await import("./records-mock.js");
    return recordLocalMockInvoicePayment(invoiceId, payment);
  }

  const response = await submitIdempotentRequest(
    `${PAGES_FUNCTION_ENDPOINTS.invoices}/${encodeURIComponent(invoiceId)}/payments`,
    {
      method: "POST",
      expectedStatus: 201,
      headers: { "Idempotency-Key": requestId },
      body: JSON.stringify(payment),
    },
  );
  return response.data;
}
