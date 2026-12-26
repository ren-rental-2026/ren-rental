/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import {
  ADMIN_RECORDS_REQUEST_TIMEOUT_MS,
  PAGES_FUNCTION_ENDPOINTS,
} from "../../../config/api-endpoints.js";
import financeMockData from "../../data/admin/fixtures/finance-ledger.json";
import { apiRequest } from "../api-client.js";
import { submitIdempotentRequest } from "./idempotent-request.js";
import { isLocalMockAdminRecords } from "./records-mode.js";

function mockSummary(month, transactions) {
  const rows = transactions.filter(
    (transaction) => transaction.date.slice(0, 7) === month,
  );
  const totalCreditRupees = rows
    .filter(({ type }) => type === "Credit")
    .reduce((total, { amountRupees }) => total + amountRupees, 0);
  const totalDebitRupees = rows
    .filter(({ type }) => type === "Debit")
    .reduce((total, { amountRupees }) => total + amountRupees, 0);
  return {
    rows,
    totalCreditRupees,
    totalDebitRupees,
    netFlowRupees: totalCreditRupees - totalDebitRupees,
  };
}

function getMockLedger(month) {
  const months = financeMockData.months;
  const activeMonth = months.find(({ isClosed }) => !isClosed) ?? null;
  const selectedMonth =
    months.find(({ month: key }) => key === month) ??
    (month ? null : activeMonth);
  if (!selectedMonth) {
    throw Object.assign(
      new Error("The selected finance month is unavailable."),
      {
        status: 404,
        code: "FINANCE_MONTH_NOT_FOUND",
      },
    );
  }
  if (activeMonth && selectedMonth.month > activeMonth.month) {
    throw Object.assign(
      new Error(
        "Future finance months are unavailable until the active month is completed.",
      ),
      { status: 409, code: "FINANCE_FUTURE_MONTH_UNAVAILABLE" },
    );
  }

  const selectedSummary = mockSummary(
    selectedMonth.month,
    financeMockData.transactions,
  );
  const { rows, ...summary } = selectedSummary;
  const activeSummary = activeMonth
    ? mockSummary(activeMonth.month, financeMockData.transactions)
    : null;
  const latestMonth = months.at(-1);
  const currentBalanceRupees = activeMonth
    ? activeMonth.openingBalanceRupees + activeSummary.netFlowRupees
    : latestMonth.openingBalanceRupees +
      mockSummary(latestMonth.month, financeMockData.transactions)
        .netFlowRupees;

  return {
    account: financeMockData.account,
    activeMonth: activeMonth?.month ?? null,
    selectedMonth: selectedMonth.month,
    months: months.map((item) => ({
      ...item,
      closingBalanceRupees:
        item.openingBalanceRupees +
        mockSummary(item.month, financeMockData.transactions).netFlowRupees,
    })),
    isMonthClosed: selectedMonth.isClosed,
    canCompleteMonth: Boolean(
      activeMonth && selectedMonth.month === activeMonth.month,
    ),
    currentBalanceRupees,
    availableBalanceRupees: Math.max(
      0,
      currentBalanceRupees - financeMockData.account.minimumBalanceRupees,
    ),
    lastMonthClosingBalanceRupees: selectedMonth.openingBalanceRupees,
    summary: {
      ...summary,
      closingBalanceRupees:
        selectedMonth.openingBalanceRupees + selectedSummary.netFlowRupees,
    },
    transactions: rows.map((transaction) => ({ ...transaction })),
  };
}

function nextMonthKey(month) {
  const [year, monthNumber] = month.split("-").map(Number);
  const next = new Date(Date.UTC(year, monthNumber, 1));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}`;
}

function assertMockActiveMonth(month) {
  const activeMonth = financeMockData.months.find(({ isClosed }) => !isClosed);
  if (!activeMonth || activeMonth.month !== month) {
    throw Object.assign(
      new Error("Only the active open month can be changed."),
      { status: 409, code: "FINANCE_MONTH_NOT_ACTIVE" },
    );
  }
  return activeMonth;
}

function financeSignal(signal) {
  const timeout = AbortSignal.timeout(ADMIN_RECORDS_REQUEST_TIMEOUT_MS);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

export async function getFinanceLedger(month, signal) {
  if (isLocalMockAdminRecords()) return getMockLedger(month);
  let page = 1;
  let totalPages;
  let firstData;
  const transactions = [];
  do {
    const query = new URLSearchParams({
      page: String(page),
      pageSize: "100",
    });
    if (month) query.set("month", month);
    const response = await apiRequest(
      `${PAGES_FUNCTION_ENDPOINTS.finance}?${query.toString()}`,
      {
        method: "GET",
        expectedStatus: 200,
        cache: "no-store",
        signal: financeSignal(signal),
      },
    );
    if (!Array.isArray(response?.data?.transactions))
      throw new Error("The finance API returned an invalid response.");
    firstData ??= response.data;
    transactions.push(...response.data.transactions);
    const nextTotalPages = response.pagination?.totalPages;
    totalPages =
      Number.isInteger(nextTotalPages) && nextTotalPages > 0
        ? nextTotalPages
        : 1;
    page += 1;
  } while (page <= totalPages);
  return { ...firstData, transactions };
}

export async function createFinanceTransaction(transaction) {
  if (isLocalMockAdminRecords()) {
    assertMockActiveMonth(transaction.month);
    const row = {
      id:
        Math.max(
          0,
          ...financeMockData.transactions.map(({ id }) => Number(id)),
        ) + 1,
      date: transaction.date,
      type: transaction.type,
      category: transaction.category,
      usage: transaction.description,
      amountRupees: transaction.amountRupees,
    };
    financeMockData.transactions.push(row);
    return row;
  }
  const response = await submitIdempotentRequest(
    `${PAGES_FUNCTION_ENDPOINTS.finance}/transactions`,
    {
      method: "POST",
      expectedStatus: 201,
      body: JSON.stringify(transaction),
    },
  );
  return response.data;
}

export async function updateFinanceTransaction(id, transaction) {
  if (isLocalMockAdminRecords()) {
    const row = financeMockData.transactions.find(
      (item) => String(item.id) === String(id),
    );
    if (!row) {
      throw Object.assign(new Error("Finance transaction was not found."), {
        status: 404,
        code: "FINANCE_TRANSACTION_NOT_FOUND",
      });
    }
    assertMockActiveMonth(row.date.slice(0, 7));
    Object.assign(row, {
      ...(transaction.date && { date: transaction.date }),
      ...(transaction.type && { type: transaction.type }),
      ...(transaction.category && { category: transaction.category }),
      ...(transaction.description && { usage: transaction.description }),
      ...(transaction.amountRupees != null && {
        amountRupees: transaction.amountRupees,
      }),
    });
    return { ...row };
  }
  const response = await apiRequest(
    `${PAGES_FUNCTION_ENDPOINTS.finance}/transactions/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      expectedStatus: 200,
      body: JSON.stringify(transaction),
    },
  );
  return response.data;
}

export async function deleteFinanceTransaction(id) {
  if (isLocalMockAdminRecords()) {
    const index = financeMockData.transactions.findIndex(
      (item) => String(item.id) === String(id),
    );
    if (index === -1) {
      throw Object.assign(new Error("Finance transaction was not found."), {
        status: 404,
        code: "FINANCE_TRANSACTION_NOT_FOUND",
      });
    }
    assertMockActiveMonth(financeMockData.transactions[index].date.slice(0, 7));
    return financeMockData.transactions.splice(index, 1)[0];
  }
  await apiRequest(
    `${PAGES_FUNCTION_ENDPOINTS.finance}/transactions/${encodeURIComponent(id)}`,
    { method: "DELETE", expectedStatus: 204 },
  );
}

export async function completeFinanceMonth(month) {
  if (isLocalMockAdminRecords()) {
    const activeMonth = assertMockActiveMonth(month);
    const summary = mockSummary(month, financeMockData.transactions);
    const nextMonth = nextMonthKey(month);
    activeMonth.isClosed = true;
    if (!financeMockData.months.some((item) => item.month === nextMonth)) {
      financeMockData.months.push({
        month: nextMonth,
        openingBalanceRupees:
          activeMonth.openingBalanceRupees + summary.netFlowRupees,
        isClosed: false,
      });
    }
    return { completedMonth: month, nextMonth };
  }
  const response = await apiRequest(
    `${PAGES_FUNCTION_ENDPOINTS.finance}/months/${encodeURIComponent(month)}/complete`,
    {
      method: "POST",
      expectedStatus: 200,
      body: JSON.stringify({}),
    },
  );
  return response.data;
}
