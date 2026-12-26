/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import {
  getAdminReservations,
  getAdminInvoices,
  getAdminVehicles,
} from "../../../services/admin/records.js";
import { getFinanceLedger } from "../../../services/admin/finance.js";
import { listPendingMoneyEntries } from "../../../services/admin/pending-money.js";
import { apiRequest } from "../../../services/api-client.js";
import { isLocalMockAdminRecords } from "../../../services/admin/records-mode.js";
import {
  ADMIN_RECORDS_REQUEST_TIMEOUT_MS,
  PAGES_FUNCTION_ENDPOINTS,
} from "../../../../config/api-endpoints.js";

export async function loadDashboard(signal) {
  if (!isLocalMockAdminRecords()) {
    const timeout = AbortSignal.timeout(ADMIN_RECORDS_REQUEST_TIMEOUT_MS);
    try {
      const response = await apiRequest(
        PAGES_FUNCTION_ENDPOINTS.dashboard + "?chart=weekly",
        {
          method: "GET",
          expectedStatus: 200,
          cache: "no-store",
          signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        },
      );
      if (!response?.data?.overview)
        throw new Error("Invalid dashboard response.");
      const { overview, reservations, invoices } = response.data;
      return {
        ...overview,
        reservationCounts: reservations,
        invoiceCount: invoices.total,
        invoiceTotalAmount: invoices.totalAmountRupees,
      };
    } catch {
      return { error: true };
    }
  }
  return loadLocalDashboard(signal);
}

async function loadLocalDashboard(signal) {
  const results = await Promise.allSettled([
    getAdminReservations(signal),
    getAdminInvoices(signal),
    getAdminVehicles(signal),
    getFinanceLedger(undefined, signal),
    listPendingMoneyEntries({}, signal),
  ]);
  const data = Object.fromEntries(
    ["reservations", "invoices", "vehicles", "finance", "pending"].map(
      (key, index) => [
        key,
        results[index].status === "fulfilled" ? results[index].value : null,
      ],
    ),
  );
  if (Array.isArray(data.finance?.months)) {
    const months = [...data.finance.months]
      .filter(({ month }) => month <= data.finance.selectedMonth)
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice();
    const history = await Promise.allSettled(
      months.map(async ({ month }) => {
        const ledger =
          month === data.finance.selectedMonth
            ? data.finance
            : await getFinanceLedger(month, signal);
        return { month, ledger };
      }),
    );
    const complete = history.every((entry) => entry.status === "fulfilled");
    data.history = complete
      ? history.map(({ value: { month, ledger } }) => ({
          month,
          credit: ledger.summary.totalCreditRupees,
          debit: ledger.summary.totalDebitRupees,
        }))
      : null;
    data.transactions = complete
      ? history.flatMap(({ value: { ledger } }) => ledger.transactions ?? [])
      : [];
  }
  return data;
}

export function dashboardChartHistory(history, transactions, year, period) {
  const selected = (history ?? []).filter(({ month }) =>
    month.startsWith(year),
  );
  if (period !== "weekly") return groupDashboardHistory(selected, period);
  const weeks = new Map();
  for (const transaction of transactions ?? []) {
    if (!transaction.date?.startsWith(year)) continue;
    const date = new Date(transaction.date + "T00:00:00Z");
    const day = (date.getUTCDay() + 6) % 7;
    date.setUTCDate(date.getUTCDate() - day);
    const key = date.toISOString().slice(0, 10);
    const week = weeks.get(key) ?? { month: key, credit: 0, debit: 0 };
    if (transaction.type === "Credit") week.credit += transaction.amountRupees;
    else week.debit += transaction.amountRupees;
    weeks.set(key, week);
  }
  return [...weeks.values()].sort((a, b) => a.month.localeCompare(b.month));
}

export function groupDashboardHistory(history, period) {
  if (period === "monthly") return history;
  const groups = new Map();
  for (const item of history) {
    const [year, month] = item.month.split("-").map(Number);
    const key =
      period === "quarterly"
        ? year + " Q" + Math.ceil(month / 3)
        : String(year);
    const group = groups.get(key) ?? { month: key, credit: 0, debit: 0 };
    group.credit += item.credit;
    group.debit += item.debit;
    groups.set(key, group);
  }
  return [...groups.values()];
}
