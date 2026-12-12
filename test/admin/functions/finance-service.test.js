/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import financeMockData from "../../../src/data/admin/fixtures/finance-ledger.json";

const mode = vi.hoisted(() => ({ isMock: vi.fn() }));
const api = vi.hoisted(() => ({ apiRequest: vi.fn() }));

vi.mock("../../../src/services/admin/records-mode.js", () => ({
  isLocalMockAdminRecords: mode.isMock,
}));
vi.mock("../../../src/services/api-client.js", () => ({
  apiRequest: api.apiRequest,
}));

const originalData = structuredClone(financeMockData);
const {
  completeFinanceMonth,
  createFinanceTransaction,
  deleteFinanceTransaction,
  getFinanceLedger,
  updateFinanceTransaction,
} = await import("../../../src/services/admin/finance.js");

function resetData() {
  for (const key of Object.keys(financeMockData)) delete financeMockData[key];
  Object.assign(financeMockData, structuredClone(originalData));
}

beforeEach(() => {
  resetData();
  mode.isMock.mockReset();
  api.apiRequest.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

it("reads mock ledger months and rejects unavailable or future months", async () => {
  mode.isMock.mockReturnValue(true);
  const active = await getFinanceLedger();
  expect(active.selectedMonth).toBe("2026-12");
  expect(active.transactions.length).toBeGreaterThan(0);
  expect((await getFinanceLedger("2026-11")).isMonthClosed).toBe(true);
  financeMockData.account.minimumBalanceRupees = 100000;
  expect((await getFinanceLedger("2026-12")).availableBalanceRupees).toBe(0);
  await expect(getFinanceLedger("2026-08")).rejects.toMatchObject({
    status: 404,
    code: "FINANCE_MONTH_NOT_FOUND",
  });
  financeMockData.months.push({
    month: "2027-01",
    openingBalanceRupees: 5315.23,
    isClosed: false,
  });
  await expect(getFinanceLedger("2027-01")).rejects.toMatchObject({
    status: 409,
    code: "FINANCE_FUTURE_MONTH_UNAVAILABLE",
  });
  financeMockData.months.forEach((month) => {
    month.isClosed = true;
  });
  const finalMonth = await getFinanceLedger("2027-01");
  expect(finalMonth).toMatchObject({
    activeMonth: null,
    canCompleteMonth: false,
    currentBalanceRupees: expect.any(Number),
    availableBalanceRupees: 0,
  });
});

it("creates, edits, and rejects mock finance transactions safely", async () => {
  mode.isMock.mockReturnValue(true);
  const created = await createFinanceTransaction({
    month: "2026-12",
    date: "2026-12-11",
    type: "Debit",
    category: "Services",
    description: "  Service fee  ",
    amountRupees: 12.5,
  });
  expect(created).toMatchObject({
    id: 32,
    usage: "  Service fee  ",
    amountRupees: 12.5,
  });
  expect(
    await updateFinanceTransaction(32, {
      date: "2026-12-12",
      type: "Credit",
      category: "Customer",
      description: "Rental payment",
      amountRupees: 20,
    }),
  ).toMatchObject({
    date: "2026-12-12",
    type: "Credit",
    usage: "Rental payment",
  });
  expect(await updateFinanceTransaction(32, {})).toMatchObject({
    amountRupees: 20,
  });
  await expect(updateFinanceTransaction("missing", {})).rejects.toMatchObject({
    status: 404,
  });
  await expect(
    createFinanceTransaction({ month: "2026-11" }),
  ).rejects.toMatchObject({ status: 409 });
  await expect(
    updateFinanceTransaction(14, { usage: "No edit" }),
  ).rejects.toMatchObject({ status: 409 });
  financeMockData.months.forEach((month) => {
    month.isClosed = true;
  });
  await expect(
    createFinanceTransaction({ month: "2026-12" }),
  ).rejects.toMatchObject({ status: 409 });
});

it("completes an open mock month and only creates each next month once", async () => {
  mode.isMock.mockReturnValue(true);
  const completed = await completeFinanceMonth("2026-12");
  expect(completed).toEqual({
    completedMonth: "2026-12",
    nextMonth: "2027-01",
  });
  const january = financeMockData.months.find(
    ({ month }) => month === "2027-01",
  );
  expect(january).toMatchObject({
    isClosed: false,
    openingBalanceRupees: expect.any(Number),
  });
  financeMockData.months.push({
    month: "2027-03",
    openingBalanceRupees: 1,
    isClosed: true,
  });
  expect(await completeFinanceMonth("2027-01")).toEqual({
    completedMonth: "2027-01",
    nextMonth: "2027-02",
  });
  expect(
    financeMockData.months.filter(({ month }) => month === "2027-02"),
  ).toHaveLength(1);
  await expect(completeFinanceMonth("2026-12")).rejects.toMatchObject({
    status: 409,
  });
});

it("requests the API ledger with and without a caller signal", async () => {
  mode.isMock.mockReturnValue(false);
  api.apiRequest.mockResolvedValue({ data: { selectedMonth: "2026-12" } });
  const controller = new AbortController();
  expect(await getFinanceLedger("2026-12", controller.signal)).toEqual({
    selectedMonth: "2026-12",
  });
  const request = api.apiRequest.mock.calls[0][1];
  expect(api.apiRequest.mock.calls[0][0]).toContain("?month=2026-12");
  expect(request.signal).toBeDefined();
  expect(request.cache).toBe("no-store");
  await getFinanceLedger();
  expect(api.apiRequest.mock.calls[1][0]).not.toContain("?");
});

it("posts API transaction changes and month completion", async () => {
  mode.isMock.mockReturnValue(false);
  api.apiRequest.mockResolvedValue({ data: { ok: true } });
  const transaction = { requestId: "request", month: "2026-12" };
  expect(await createFinanceTransaction(transaction)).toEqual({ ok: true });
  expect(api.apiRequest).toHaveBeenLastCalledWith(
    expect.stringMatching(/\/transactions$/),
    expect.objectContaining({
      method: "POST",
      expectedStatus: 201,
      body: JSON.stringify(transaction),
    }),
  );
  expect(
    await updateFinanceTransaction("id / 1", { description: "update" }),
  ).toEqual({ ok: true });
  expect(api.apiRequest).toHaveBeenLastCalledWith(
    expect.stringMatching(/\/transactions\/id%20%2F%201$/),
    expect.objectContaining({ method: "PATCH", expectedStatus: 200 }),
  );
  expect(await completeFinanceMonth("2026-12")).toEqual({ ok: true });
  expect(api.apiRequest).toHaveBeenLastCalledWith(
    expect.stringMatching(/\/months\/2026-12\/complete$/),
    expect.objectContaining({
      method: "POST",
      expectedStatus: 200,
      body: "{}",
    }),
  );
});

it("deletes mock and API finance transactions with active-month checks", async () => {
  mode.isMock.mockReturnValue(true);
  const active = financeMockData.transactions.find(({ date }) =>
    date.startsWith("2026-12"),
  );
  expect(await deleteFinanceTransaction(active.id)).toMatchObject({
    id: active.id,
  });
  expect(financeMockData.transactions.some(({ id }) => id === active.id)).toBe(
    false,
  );
  await expect(deleteFinanceTransaction("missing")).rejects.toMatchObject({
    status: 404,
    code: "FINANCE_TRANSACTION_NOT_FOUND",
  });
  const historical = financeMockData.transactions.find(({ date }) =>
    date.startsWith("2026-11"),
  );
  await expect(deleteFinanceTransaction(historical.id)).rejects.toMatchObject({
    status: 409,
  });

  mode.isMock.mockReturnValue(false);
  await deleteFinanceTransaction("transaction / 1");
  expect(api.apiRequest).toHaveBeenLastCalledWith(
    expect.stringMatching(/\/transactions\/transaction%20%2F%201$/),
    { method: "DELETE", expectedStatus: 204 },
  );
});
