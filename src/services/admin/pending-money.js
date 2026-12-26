import { submitIdempotentRequest } from "./idempotent-request.js";
/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { PAGES_FUNCTION_ENDPOINTS } from "../../../config/api-endpoints.js";
import { ADMIN_RECORDS_REQUEST_TIMEOUT_MS } from "../../../config/api-endpoints.js";
import { apiRequest } from "../api-client.js";
import { isLocalMockAdminRecords } from "./records-mode.js";

const STORAGE_KEY = "ren-rental-admin-pending-money-v1";
const mockInitialEntries = [
  {
    id: "pm-1",
    name: "Vikramaditya Singhania",
    partyType: "Customer",
    pendingSince: "2026-11-12",
    details: "Balance rent",
    amount: 8500,
    status: "Pending",
  },
  {
    id: "pm-2",
    name: "Logapriyan",
    partyType: "Customer",
    pendingSince: "2026-10-04",
    details: "Toll and fuel adjustment",
    amount: 4000,
    status: "Pending",
  },
  {
    id: "pm-3",
    name: "Sathis Kumar",
    partyType: "Owner",
    pendingSince: "2026-10-28",
    details: "EMI share reimbursement",
    amount: 10000,
    status: "Pending",
  },
  {
    id: "pm-4",
    name: "Gopi",
    partyType: "Owner",
    pendingSince: "2026-09-19",
    details: "Insurance renewal co-pay",
    amount: 4000,
    status: "Pending",
  },
  {
    id: "pm-5",
    name: "Ananya Sundaram",
    partyType: "Customer",
    pendingSince: "2026-11-02",
    details: "Damage assessment balance",
    amount: 11000,
    status: "Pending",
  },
  {
    id: "pm-6",
    name: "Arjun Mehta",
    partyType: "Customer",
    pendingSince: "2026-11-15",
    details: "Late return fee",
    amount: 5000,
    status: "Pending",
  },
  {
    id: "pm-7",
    name: "Karthik Rajan",
    partyType: "Customer",
    pendingSince: "2026-08-10",
    details: "Security deposit top-up",
    amount: 6500,
    status: "Paid",
  },
];

function readMockEntries() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(mockInitialEntries),
    );
  } catch {
    return mockInitialEntries.map((entry) => ({ ...entry }));
  }
  return mockInitialEntries.map((entry) => ({ ...entry }));
}

function writeMockEntries(entries) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

function buildMockResponse(entries, filters) {
  const period = filters.month
    ? entries.filter((entry) => entry.pendingSince.startsWith(filters.month))
    : entries;
  const pending = period.filter((entry) => entry.status === "Pending");
  const paid = period.filter((entry) => entry.status === "Paid");
  let rows = period.filter((entry) => {
    if (
      filters.partyType &&
      entry.partyType.toUpperCase() !== filters.partyType
    )
      return false;
    if (filters.status && entry.status.toUpperCase() !== filters.status)
      return false;
    const needle = filters.search?.toLowerCase();
    return (
      !needle || `${entry.name} ${entry.details}`.toLowerCase().includes(needle)
    );
  });
  const customer = pending.filter((entry) => entry.partyType === "Customer");
  const owner = pending.filter((entry) => entry.partyType === "Owner");
  const amount = (items) => items.reduce((sum, entry) => sum + entry.amount, 0);
  return {
    data: rows,
    counts: {
      all: period.length,
      customer: period.filter((entry) => entry.partyType === "Customer").length,
      owner: period.filter((entry) => entry.partyType === "Owner").length,
      pending: pending.length,
      paid: period.filter((entry) => entry.status === "Paid").length,
    },
    summary: {
      pendingAmount: amount(pending),
      pendingCount: pending.length,
      customerAmount: amount(customer),
      customerCount: customer.length,
      ownerAmount: amount(owner),
      ownerCount: owner.length,
      paidAmount: amount(paid),
      paidCount: paid.length,
    },
    months: [...new Set(entries.map((entry) => entry.pendingSince.slice(0, 7)))]
      .sort()
      .reverse(),
  };
}

function requestSignal(signal) {
  const timeout = AbortSignal.timeout(ADMIN_RECORDS_REQUEST_TIMEOUT_MS);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

export async function listPendingMoneyEntries(filters, signal) {
  if (isLocalMockAdminRecords())
    return buildMockResponse(readMockEntries(), filters);
  let page = 1;
  let totalPages;
  let firstResponse;
  const data = [];
  do {
    const query = new URLSearchParams({ page: String(page), pageSize: "100" });
    for (const key of ["month", "partyType", "status", "search"])
      if (filters[key] != null && filters[key] !== "")
        query.set(key, String(filters[key]));
    const response = await apiRequest(
      `${PAGES_FUNCTION_ENDPOINTS.pendingMoney}?${query.toString()}`,
      {
        method: "GET",
        expectedStatus: 200,
        cache: "no-store",
        signal: requestSignal(signal),
      },
    );
    if (!Array.isArray(response?.data))
      throw new Error("The pending-money API returned an invalid response.");
    firstResponse ??= response;
    data.push(...response.data);
    const nextTotalPages = response.pagination?.totalPages;
    totalPages =
      Number.isInteger(nextTotalPages) && nextTotalPages > 0
        ? nextTotalPages
        : 1;
    page += 1;
  } while (page <= totalPages);
  return { ...firstResponse, data };
}

export async function createPendingMoneyEntry(input, requestId) {
  if (isLocalMockAdminRecords()) {
    const entries = readMockEntries();
    const entry = {
      ...input,
      pendingSince: input.pendingSince.slice(0, 10),
      id: `pm-${crypto.randomUUID()}`,
      status: "Pending",
    };
    writeMockEntries([entry, ...entries]);
    return entry;
  }
  const { amount, ...fields } = input;
  const response = await (requestId ? submitIdempotentRequest : apiRequest)(
    PAGES_FUNCTION_ENDPOINTS.pendingMoney,
    {
      method: "POST",
      ...(requestId ? { headers: { "Idempotency-Key": requestId } } : {}),
      expectedStatus: 201,
      body: JSON.stringify({
        ...fields,
        partyType: input.partyType.toUpperCase(),
        amountRupees: amount,
      }),
    },
  );
  return response.data;
}

export async function markPendingMoneyEntryPaid(id) {
  if (isLocalMockAdminRecords()) {
    const entries = readMockEntries();
    const entry = entries.find((item) => item.id === id);
    if (!entry) throw new Error("Pending entry was not found.");
    entry.status = "Paid";
    writeMockEntries(entries);
    return entry;
  }
  const response = await apiRequest(
    `${PAGES_FUNCTION_ENDPOINTS.pendingMoney}/${encodeURIComponent(id)}/paid`,
    {
      method: "PATCH",
      expectedStatus: 200,
      body: JSON.stringify({}),
    },
  );
  return response.data;
}

export async function updatePendingMoneyEntry(id, input) {
  if (isLocalMockAdminRecords()) {
    const entries = readMockEntries();
    const entry = entries.find(
      (item) => item.id === id && item.status === "Pending",
    );
    if (!entry)
      throw new Error("Pending entry was not found or is already paid.");
    Object.assign(entry, input);
    writeMockEntries(entries);
    return entry;
  }
  const { amount, ...fields } = input;
  const response = await apiRequest(
    `${PAGES_FUNCTION_ENDPOINTS.pendingMoney}/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      expectedStatus: 200,
      body: JSON.stringify({
        ...fields,
        partyType: input.partyType.toUpperCase(),
        amountRupees: amount,
      }),
    },
  );
  return response.data;
}

export async function deletePendingMoneyEntry(id) {
  if (isLocalMockAdminRecords()) {
    const entries = readMockEntries();
    if (!entries.some((item) => item.id === id && item.status === "Pending"))
      throw new Error("Pending entry was not found or is already paid.");
    writeMockEntries(entries.filter((item) => item.id !== id));
    return;
  }
  await apiRequest(
    `${PAGES_FUNCTION_ENDPOINTS.pendingMoney}/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
      expectedStatus: 200,
    },
  );
}
