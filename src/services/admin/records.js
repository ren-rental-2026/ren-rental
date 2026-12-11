/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import {
  ADMIN_RECORDS_REQUEST_TIMEOUT_MS,
  PAGES_FUNCTION_ENDPOINTS,
} from "../../../config/apiEndpoints.js";
import { apiRequest } from "../../lib/api.js";
import { isLocalMockAdminRecords } from "./records-mode.js";

async function getAllRecords(endpoint, collectionName, signal) {
  const timeoutSignal = AbortSignal.timeout(ADMIN_RECORDS_REQUEST_TIMEOUT_MS);
  const response = await apiRequest(endpoint, {
    method: "GET",
    expectedStatus: 200,
    signal: signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal,
  });

  if (!Array.isArray(response?.data)) {
    throw new Error(`The ${collectionName} API returned an invalid response.`);
  }

  return response.data;
}

function mapReservation(record) {
  const customer = { ...record.customer, ...record.customerSnapshot };
  const vehicle = record.vehicle || {};
  const total = record.totalAmountRupees ?? 0;
  const advance = record.advancePaidRupees ?? 0;
  const billingScheme = String(record.billingScheme || "DAY").toLowerCase();

  return {
    apiId: record.id,
    reference: record.reference || record.displayReference || record.id,
    displayReference: record.displayReference || record.reference || record.id,
    intakeRequestId: record.intakeRequestId || null,
    selfDrive: record.selfDrive ?? true,
    reservationId: record.reference || record.id,
    customerId: customer.id || record.customerId,
    vehicleId: vehicle.id || record.vehicleId,
    customerSnapshot: customer,
    vehicleSnapshot: {
      ...vehicle,
      ...(record.vehicleName && { name: record.vehicleName }),
      ...(record.vehicleRegistrationNumber && {
        registrationNumber: record.vehicleRegistrationNumber,
      }),
    },
    dispatchChecks: record.dispatchChecks || [],
    status: ["ACTIVE", "PENDING"].includes(record.status)
      ? "CONFIRMED"
      : record.status,
    createdBy: record.createdBy || null,
    referredBy: record.referredBy || null,
    takenBy: record.takenBy || "CUSTOMER",
    createdAt: record.createdAt || null,
    updatedAt: record.updatedAt || null,
    cancellationReason: record.cancellationReason || null,
    pickupAt: record.pickupAt,
    returnAt: record.returnAt,
    pricing: {
      currency: record.currency || "INR",
      billingScheme: billingScheme === "kilometre" ? "km" : billingScheme,
      totalAmountInRupees: total,
      dailyRateInRupees: record.dailyRateRupees ?? 0,
      extraHourRateInRupees: record.extraHourRateRupees ?? 0,
      perKmRateInRupees: record.perKmRateRupees ?? 0,
      packageAmountInRupees: record.packageAmountRupees ?? 0,
      terrainSurchargeInRupees: 0,
    },
    driver: {
      governmentId: customer.governmentId || "",
      emergencyContact: customer.emergencyPhone || "",
    },
    itinerary: {
      pickupLocation: record.pickupLocation || "",
      destination: record.destination || "",
      terrain: record.terrain || "highway",
      plannedDistanceKm: record.plannedDistanceKm ?? 0,
    },
    payment: {
      method: String(record.paymentMethod || "").toLowerCase(),
      collectionPlan:
        record.paymentCollection ||
        (record.paymentMethod ? "AT_BOOKING" : "AT_PICKUP"),
      advancePaidInRupees: advance,
      securityDepositInRupees: record.securityDepositRupees ?? 0,
      balanceDueInRupees: Math.max(0, total - advance),
    },
  };
}

function mapInvoice(record) {
  const reservation = record.reservation || {};
  const customer = reservation.customer || record.customerSnapshot || {};
  const vehicle = record.vehicleSnapshot || reservation.vehicle || {};

  return {
    apiId: record.id,
    invoiceId: record.reference || record.id,
    reservationId: reservation.reference || record.reservationId,
    customerId: customer.id || reservation.customerId,
    customerSnapshot: customer,
    reservationSnapshot: {
      ...reservation,
      payment: { method: reservation.paymentMethod || "" },
    },
    vehicleSnapshot: vehicle,
    status: record.status,
    createdBy: record.intakeSnapshot?.createdBy || null,
    referredBy: record.intakeSnapshot?.referredBy || null,
    billTo: record.billTo || record.intakeSnapshot?.billTo || "CUSTOMER",
    issuedAt: record.issuedAt,
    dueAt: record.dueAt,
    currency: record.currency || "INR",
    lineItems: (record.lineItems || []).map((item) => ({
      ...item,
      amountInRupees:
        item.amountRupees ?? item.quantity * item.unitAmountRupees,
    })),
    totalAmountInRupees: record.totalRupees ?? 0,
    subtotalInRupees: record.subtotalRupees ?? 0,
    taxAmountInRupees: record.taxRupees ?? 0,
    discountAmountInRupees: record.discountRupees ?? 0,
    paidAmountInRupees: (record.payments || []).reduce(
      (total, payment) => total + payment.amountRupees,
      0,
    ),
  };
}

async function getRecords(collection, signal, mapRecord) {
  if (isLocalMockAdminRecords()) {
    const { localAdminRecords } =
      await import("../../data/admin-records-mock.js");
    return localAdminRecords[collection]();
  }

  const records = await getAllRecords(
    PAGES_FUNCTION_ENDPOINTS[collection],
    collection,
    signal,
  );
  return mapRecord ? records.map(mapRecord) : records;
}

export function getAdminReservations(signal) {
  return getRecords("reservations", signal, mapReservation);
}

export function markAdminReservationCompleted(reservation) {
  return updateReservationStatus(
    reservation,
    "status",
    { status: "COMPLETED" },
    "COMPLETED",
  );
}

export function cancelAdminReservation(reservation) {
  return updateReservationStatus(
    reservation,
    "cancellation",
    { reason: "Cancelled by staff" },
    "CANCELLED",
  );
}

async function updateReservationStatus(
  reservation,
  action,
  payload,
  mockStatus,
) {
  if (isLocalMockAdminRecords()) {
    return { ...reservation, status: mockStatus };
  }

  if (!reservation.apiId) {
    throw new Error("This reservation is missing its API identifier.");
  }

  const { data } = await apiRequest(
    `${PAGES_FUNCTION_ENDPOINTS.reservations}/${encodeURIComponent(reservation.apiId)}/${action}`,
    {
      method: "PATCH",
      expectedStatus: 200,
      body: JSON.stringify(payload),
    },
  );

  return {
    ...reservation,
    status: data.status,
    updatedAt: data.updatedAt || reservation.updatedAt,
  };
}

export function getAdminInvoices(signal) {
  return getRecords("invoices", signal, mapInvoice);
}

export function getAdminVehicles(signal) {
  return getRecords("vehicles", signal);
}
