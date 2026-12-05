/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import {
  ADMIN_RECORDS_REQUEST_TIMEOUT_MS,
  DATA_ENDPOINTS,
} from "../../config/apiEndpoints.js";
import { apiRequest } from "../lib/api.js";

const PAGE_SIZE = 100;
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

async function getAllRecords(endpoint, collectionName, signal) {
  const records = [];
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages) {
    const query = new URLSearchParams({
      page: String(page),
      pageSize: String(PAGE_SIZE),
    });
    const timeoutSignal = AbortSignal.timeout(ADMIN_RECORDS_REQUEST_TIMEOUT_MS);
    const response = await apiRequest(`${endpoint}?${query}`, {
      method: "GET",
      expectedStatus: 200,
      signal: signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal,
    });

    if (!Array.isArray(response?.data) || !response.pagination) {
      throw new Error(
        `The ${collectionName} API returned an invalid response.`,
      );
    }

    records.push(...response.data);
    totalPages = Number(response.pagination.totalPages);
    if (!Number.isInteger(totalPages) || totalPages < 0) {
      throw new Error(`The ${collectionName} API returned invalid pagination.`);
    }
    page += 1;
  }

  return records;
}

function mapReservation(record) {
  const customer = record.customer || {};
  const vehicle = record.vehicle || {};
  const total = record.totalAmountRupees ?? 0;
  const advance = record.advancePaidRupees ?? 0;
  const billingScheme = String(record.billingScheme || "DAY").toLowerCase();

  return {
    apiId: record.id,
    reservationId: record.reference || record.id,
    customerId: customer.id || record.customerId,
    vehicleId: vehicle.id || record.vehicleId,
    customerSnapshot: customer,
    vehicleSnapshot: vehicle,
    status: record.status,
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
  if (
    import.meta.env.DEV &&
    import.meta.env.VITE_USE_MOCK_ADMIN_RECORDS === "true" &&
    LOOPBACK_HOSTS.has(window.location.hostname)
  ) {
    const { localAdminRecords } = await import("../data/admin-records-mock.js");
    return localAdminRecords[collection]();
  }

  const records = await getAllRecords(
    DATA_ENDPOINTS[collection],
    collection,
    signal,
  );
  return mapRecord ? records.map(mapRecord) : records;
}

export function getAdminReservations(signal) {
  return getRecords("reservations", signal, mapReservation);
}

export function getAdminInvoices(signal) {
  return getRecords("invoices", signal, mapInvoice);
}

export function getAdminVehicles(signal) {
  return getRecords("vehicles", signal);
}
