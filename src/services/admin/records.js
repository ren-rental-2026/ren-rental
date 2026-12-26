/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import {
  ADMIN_RECORDS_REQUEST_TIMEOUT_MS,
  PAGES_FUNCTION_ENDPOINTS,
} from "../../../config/api-endpoints.js";
import { apiRequest } from "../api-client.js";
import { mapInvoiceRecord } from "./invoice-record-mapper.js";
import { isLocalMockAdminRecords } from "./records-mode.js";
import { mapReservationRecord } from "./reservation-record-mapper.js";
import { requireCollectionResponse } from "./response-contracts.js";

function paginatedEndpoint(endpoint, page) {
  const separator = endpoint.includes("?") ? "&" : "?";
  return `${endpoint}${separator}page=${page}&pageSize=100`;
}

const MAX_EXPORT_ROWS = 5000;
const EXPORT_TIMEOUT_MS = 60_000;

async function getPaginatedCollection(
  endpoint,
  collectionName,
  signal,
  maxRows = Infinity,
) {
  const all = [];
  let page = 1;
  let totalPages;
  let summary;
  do {
    const timeoutSignal = AbortSignal.timeout(ADMIN_RECORDS_REQUEST_TIMEOUT_MS);
    const response = await apiRequest(paginatedEndpoint(endpoint, page), {
      method: "GET",
      expectedStatus: 200,
      signal: signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal,
    });
    if (!Array.isArray(response?.data)) {
      throw new Error(
        `The ${collectionName} API returned an invalid response.`,
      );
    }
    if (
      response.pagination?.total > maxRows ||
      all.length + response.data.length > maxRows ||
      (Number.isFinite(maxRows) &&
        page >= Math.ceil(maxRows / 100) &&
        response.pagination?.totalPages > page)
    ) {
      throw Object.assign(
        new Error(
          "Exports are limited to 5,000 records. Narrow the filters and try again.",
        ),
        { code: "EXPORT_LIMIT_EXCEEDED" },
      );
    }
    all.push(...response.data);
    summary ??= response.summary;
    const nextTotalPages = response.pagination?.totalPages;
    totalPages =
      Number.isInteger(nextTotalPages) && nextTotalPages > 0
        ? nextTotalPages
        : 1;
    page += 1;
  } while (page <= totalPages);
  return { data: all, summary };
}

async function getAllRecords(endpoint, collectionName, signal) {
  const { data } = await getPaginatedCollection(
    endpoint,
    collectionName,
    signal,
  );
  return data;
}

async function getRecords(collection, signal, mapRecord) {
  if (import.meta.env.DEV && isLocalMockAdminRecords()) {
    const { localAdminRecords } = await import("./records-mock.js");
    return localAdminRecords[collection]();
  }

  const records = await getAllRecords(
    PAGES_FUNCTION_ENDPOINTS[collection],
    collection,
    signal,
  );
  return mapRecord ? records.map(mapRecord) : records;
}

function historyEndpoint(kind, { search, month, status, sort }) {
  const query = new URLSearchParams({ history: "1" });
  if (search.trim()) query.set("search", search.trim().slice(0, 100));
  if (month && month !== "ALL") {
    const [year, monthNumber] = month.split("-");
    query.set("year", year);
    query.set("month", String(Number(monthNumber)));
  }
  if (status !== "ALL") query.set("status", status);
  else if (kind === "invoices") query.set("excludeVoid", "1");
  if (kind === "reservations") {
    query.set(
      "sort",
      sort === "amountHighToLow" ? "totalAmountRupees" : "pickupAt",
    );
    query.set("order", sort === "departureEarliest" ? "asc" : "desc");
  }
  return `${PAGES_FUNCTION_ENDPOINTS[kind]}?${query}`;
}

const historyMappers = {
  reservations: mapReservationRecord,
  invoices: mapInvoiceRecord,
  vehicles: (row) => row,
};

export async function getHistoryPage(
  kind,
  filters,
  { page, pageSize },
  signal,
) {
  const timeout = AbortSignal.timeout(ADMIN_RECORDS_REQUEST_TIMEOUT_MS);
  const response = await apiRequest(
    `${historyEndpoint(kind, filters)}&page=${page}&pageSize=${pageSize}`,
    {
      expectedStatus: 200,
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    },
  );
  requireCollectionResponse(response, kind, { history: true });
  return { ...response, data: response.data.map(historyMappers[kind]) };
}

export async function exportHistory(kind, filters, signal) {
  const endpoint = filters
    ? historyEndpoint(kind, filters)
    : PAGES_FUNCTION_ENDPOINTS[kind];
  const deadline = AbortSignal.timeout(EXPORT_TIMEOUT_MS);
  const { data } = await getPaginatedCollection(
    endpoint,
    kind,
    signal ? AbortSignal.any([signal, deadline]) : deadline,
    MAX_EXPORT_ROWS,
  );
  return data.map(historyMappers[kind]);
}

export function getAdminReservations(signal) {
  if (isLocalMockAdminRecords()) {
    return getRecords("reservations", signal, mapReservationRecord).then(
      (reservations) => ({
        reservations,
        summary: summarizeReservations(reservations),
      }),
    );
  }

  return getReservationsList(signal);
}

function summarizeReservations(reservations) {
  const confirmedReservations = reservations.filter(
    (reservation) => reservation.status === "CONFIRMED",
  );
  const pickupLocations = [
    ...new Set(
      confirmedReservations
        .map((reservation) => reservation.itinerary.pickupLocation)
        .filter(Boolean),
    ),
  ];

  return {
    totalCount: reservations.length,
    vehicleCount: new Set(
      confirmedReservations.map((reservation) => reservation.vehicleId),
    ).size,
    confirmedCount: confirmedReservations.length,
    depositsHeldInRupees: confirmedReservations.reduce(
      (sum, reservation) => sum + reservation.payment.securityDepositInRupees,
      0,
    ),
    pickupLocations,
  };
}

async function getReservationsList(signal) {
  const { data, summary } = await getPaginatedCollection(
    PAGES_FUNCTION_ENDPOINTS.reservations,
    "reservations",
    signal,
  );
  const reservations = data.map(mapReservationRecord);
  return {
    reservations,
    summary: summary || summarizeReservations(reservations),
  };
}

export async function getBillingReservationOptionsPage(
  { search, page, pageSize },
  signal,
) {
  const timeout = AbortSignal.timeout(ADMIN_RECORDS_REQUEST_TIMEOUT_MS);
  const query = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
    unbilled: "1",
  });
  if (search.trim()) query.set("search", search.trim().slice(0, 100));
  const response = await apiRequest(
    `${PAGES_FUNCTION_ENDPOINTS.billingReservationOptions}?${query}`,
    {
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    },
  );
  if (
    !Array.isArray(response?.data) ||
    !Number.isInteger(response.pagination?.total)
  )
    throw new Error("The reservation picker received an invalid response.");
  return {
    reservations: response.data.map(mapReservationRecord),
    pagination: response.pagination,
  };
}

export async function getBillingReservationOptions(signal, permissions) {
  if (!permissions || permissions.includes("reservations:read"))
    return getAdminReservations(signal);
  const data = await getAllRecords(
    PAGES_FUNCTION_ENDPOINTS.billingReservationOptions,
    "billing reservations",
    signal,
  );
  return { reservations: data.map(mapReservationRecord) };
}

export async function getAdminReservationById(id, signal, permissions) {
  if (!id) throw new Error("A reservation identifier is required.");

  if (import.meta.env.DEV && isLocalMockAdminRecords()) {
    const { getLocalMockReservationById } = await import("./records-mock.js");
    const reservation = getLocalMockReservationById(id);
    if (!reservation) throw new Error("The reservation could not be found.");
    return reservation;
  }

  const timeoutSignal = AbortSignal.timeout(ADMIN_RECORDS_REQUEST_TIMEOUT_MS);
  const endpoint =
    permissions && !permissions.includes("reservations:read")
      ? PAGES_FUNCTION_ENDPOINTS.billingReservationOptions
      : PAGES_FUNCTION_ENDPOINTS.reservations;
  const { data } = await apiRequest(`${endpoint}/${encodeURIComponent(id)}`, {
    method: "GET",
    expectedStatus: 200,
    signal: signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal,
  });

  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data) ||
    typeof data.id !== "string" ||
    !data.id ||
    !Number.isFinite(Date.parse(data.pickupAt)) ||
    !Number.isFinite(Date.parse(data.returnAt))
  )
    throw new Error("The reservation detail API returned an invalid response.");
  return mapReservationRecord(data);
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
  if (import.meta.env.DEV && isLocalMockAdminRecords()) {
    const { updateLocalMockReservationStatus } =
      await import("./records-mock.js");
    return updateLocalMockReservationStatus(
      reservation.reservationId,
      mockStatus,
    );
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
  return getRecords("invoices", signal, mapInvoiceRecord);
}

export async function voidAdminInvoice(invoice, reason) {
  const normalizedReason = String(reason || "").trim();
  if (!normalizedReason || normalizedReason.length > 300) {
    throw new Error("Enter a reason of 1 to 300 characters.");
  }

  if (import.meta.env.DEV && isLocalMockAdminRecords()) {
    const { voidLocalMockInvoice } = await import("./records-mock.js");
    return voidLocalMockInvoice(invoice.invoiceId, normalizedReason);
  }

  if (!invoice.apiId) {
    throw new Error("This invoice is missing its API identifier.");
  }

  const { data } = await apiRequest(
    `${PAGES_FUNCTION_ENDPOINTS.invoices}/${encodeURIComponent(invoice.apiId)}/void`,
    {
      method: "POST",
      expectedStatus: 200,
      body: JSON.stringify({ reason: normalizedReason }),
    },
  );
  return data;
}

export async function getAdminInvoiceById(invoiceId, signal) {
  if (!invoiceId) throw new Error("An invoice identifier is required.");
  if (isLocalMockAdminRecords()) {
    const invoices = await getAdminInvoices(signal);
    const invoice = invoices.find(
      (record) => record.invoiceId === invoiceId || record.apiId === invoiceId,
    );
    if (!invoice) throw new Error("The invoice could not be found.");
    return invoice;
  }
  const timeout = AbortSignal.timeout(ADMIN_RECORDS_REQUEST_TIMEOUT_MS);
  const response = await apiRequest(
    `${PAGES_FUNCTION_ENDPOINTS.invoices}/${encodeURIComponent(invoiceId)}`,
    {
      expectedStatus: 200,
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    },
  );
  if (!response?.data?.id)
    throw new Error("The invoice API returned an invalid response.");
  return mapInvoiceRecord(response.data);
}

export async function getAdminInvoicesForReservation(
  reservationReference,
  signal,
) {
  if (isLocalMockAdminRecords()) {
    const records = await getRecords("invoices", signal);
    return records.filter(
      (invoice) =>
        invoice.reservationId === reservationReference &&
        invoice.status !== "VOID",
    );
  }

  const query = new URLSearchParams({ search: reservationReference });
  const records = await getAllRecords(
    `${PAGES_FUNCTION_ENDPOINTS.invoices}?${query.toString()}`,
    "invoices",
    signal,
  );
  return records
    .map(mapInvoiceRecord)
    .filter(
      (invoice) =>
        invoice.reservationId === reservationReference &&
        invoice.status !== "VOID",
    );
}

export function getAdminVehicles(signal) {
  return getRecords("vehicles", signal);
}
