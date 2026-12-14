import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ local: true, apiRequest: vi.fn() }));
vi.mock("../../../src/services/admin/records-mode.js", () => ({
  isLocalMockAdminRecords: () => mocks.local,
}));
vi.mock("../../../src/services/api-client.js", () => ({
  apiRequest: (...args) => mocks.apiRequest(...args),
}));
import {
  createPendingMoneyEntry,
  listPendingMoneyEntries,
  markPendingMoneyEntryPaid,
} from "../../../src/services/admin/pending-money.js";

const filters = {
  page: 1,
  pageSize: 20,
};

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
  mocks.local = true;
  mocks.apiRequest.mockReset();
});

describe("standalone pending money service", () => {
  it("seeds local preview records and computes month summaries and search filters", async () => {
    const result = await listPendingMoneyEntries({
      ...filters,
      month: "2026-10",
      partyType: "OWNER",
      status: "PENDING",
      search: "reimbursement",
    });
    expect(result.data).toHaveLength(1);
    expect(result.data[0]).toMatchObject({
      name: "Sathis Kumar",
      status: "Pending",
    });
    expect(result.summary.ownerAmount).toBe(10000);
    expect(result.counts.all).toBe(2);
    expect(result.months).toContain("2026-10");

    const empty = await listPendingMoneyEntries({
      ...filters,
      status: "PAID",
      search: "not present",
    });
    expect(empty.data).toEqual([]);
    expect(empty.summary.pendingCount).toBe(6);
  });

  it("persists local entries and paid updates and reports missing records", async () => {
    const entry = await createPendingMoneyEntry({
      name: "New Owner",
      partyType: "Owner",
      pendingSince: "2026-12-14T00:00:00.000Z",
      details: "Reimbursement",
      amount: 1250,
    });
    expect(entry).toMatchObject({
      name: "New Owner",
      pendingSince: "2026-12-14",
      status: "Pending",
    });
    expect((await markPendingMoneyEntryPaid(entry.id)).status).toBe("Paid");
    await expect(markPendingMoneyEntryPaid("missing")).rejects.toThrow(
      "Pending entry was not found.",
    );
    expect(
      (await listPendingMoneyEntries(filters)).data.find(
        ({ id }) => id === entry.id,
      ).status,
    ).toBe("Paid");
  });

  it("falls back to fixture data when local storage cannot be read or initialized", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(
      () => "invalid json",
    );
    expect(
      (await listPendingMoneyEntries(filters)).data.length,
    ).toBeGreaterThan(0);
    vi.restoreAllMocks();
    window.localStorage.clear();
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("storage blocked");
    });
    expect(
      (await listPendingMoneyEntries(filters)).data.length,
    ).toBeGreaterThan(0);
  });

  it("calls the API with filters and records when local preview is disabled", async () => {
    mocks.local = false;
    mocks.apiRequest.mockResolvedValue({
      data: [],
      pagination: {},
      counts: {},
      summary: {},
      months: [],
    });
    await listPendingMoneyEntries(
      {
        ...filters,
        month: "2026-12",
        partyType: "OWNER",
        status: "PAID",
        search: "Sam",
      },
      new AbortController().signal,
    );
    expect(mocks.apiRequest).toHaveBeenCalledWith(
      expect.stringContaining("month=2026-12"),
      expect.objectContaining({ method: "GET", expectedStatus: 200 }),
    );
    mocks.apiRequest.mockResolvedValue({ data: { id: "x" } });
    await createPendingMoneyEntry({
      name: "Owner",
      partyType: "Owner",
      pendingSince: "2026-12-14",
      details: "Due",
      amount: 10,
    });
    expect(mocks.apiRequest).toHaveBeenCalledWith(
      expect.stringContaining("pending-money"),
      expect.objectContaining({
        method: "POST",
        body: expect.stringContaining('"amountRupees":10'),
      }),
    );
    await markPendingMoneyEntryPaid("id/part");
    expect(mocks.apiRequest).toHaveBeenLastCalledWith(
      expect.stringContaining("id%2Fpart/paid"),
      expect.objectContaining({ method: "PATCH" }),
    );
    mocks.apiRequest.mockResolvedValue({
      data: [],
      pagination: {},
      counts: {},
      summary: {},
      months: [],
    });
    await listPendingMoneyEntries(filters);
    expect(mocks.apiRequest).toHaveBeenLastCalledWith(
      expect.stringContaining("page=1&pageSize=20"),
      expect.objectContaining({ method: "GET" }),
    );
  });
});
