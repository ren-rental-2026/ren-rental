/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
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
  deletePendingMoneyEntry,
  listPendingMoneyEntries,
  markPendingMoneyEntryPaid,
  updatePendingMoneyEntry,
} from "../../../src/services/admin/pending-money.js";

const filters = {};

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
  mocks.local = true;
  mocks.apiRequest.mockReset();
});

describe("standalone pending money service", () => {
  it("edits and removes only pending local entries", async () => {
    const input = {
      name: "Updated",
      partyType: "Owner",
      pendingSince: "2026-12-14",
      details: "Correction",
      amount: 100,
    };
    expect(await updatePendingMoneyEntry("pm-1", input)).toMatchObject(input);
    await deletePendingMoneyEntry("pm-1");
    expect(
      (await listPendingMoneyEntries(filters)).data.some(
        ({ id }) => id === "pm-1",
      ),
    ).toBe(false);
    await expect(updatePendingMoneyEntry("pm-7", input)).rejects.toThrow();
    await expect(deletePendingMoneyEntry("pm-7")).rejects.toThrow();
  });

  it("sends edit and delete requests to the API", async () => {
    mocks.local = false;
    mocks.apiRequest.mockResolvedValue({ data: { id: "x" } });
    await updatePendingMoneyEntry("id/part", {
      name: "A",
      partyType: "Owner",
      amount: 10,
    });
    expect(mocks.apiRequest).toHaveBeenLastCalledWith(
      "/admin/pending-money/id%2Fpart",
      expect.objectContaining({
        method: "PATCH",
        body: expect.stringContaining('"partyType":"OWNER"'),
      }),
    );
    await deletePendingMoneyEntry("id/part");
    expect(mocks.apiRequest).toHaveBeenLastCalledWith(
      "/admin/pending-money/id%2Fpart",
      expect.objectContaining({ method: "DELETE" }),
    );
  });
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
    await createPendingMoneyEntry(
      {
        name: "Owner",
        partyType: "Owner",
        pendingSince: "2026-12-14",
        details: "Due",
        amount: 10,
      },
      "22222222-2222-4222-8222-222222222222",
    );
    expect(mocks.apiRequest).toHaveBeenLastCalledWith(
      expect.stringContaining("pending-money"),
      expect.objectContaining({
        headers: { "Idempotency-Key": "22222222-2222-4222-8222-222222222222" },
      }),
    );
    await markPendingMoneyEntryPaid("id/part");
    expect(mocks.apiRequest).toHaveBeenLastCalledWith(
      expect.stringContaining("id%2Fpart/paid"),
      expect.objectContaining({ method: "PATCH" }),
    );
    mocks.apiRequest.mockResolvedValue({
      data: [],
      counts: {},
      summary: {},
      months: [],
    });
    await listPendingMoneyEntries(filters);
    expect(mocks.apiRequest).toHaveBeenLastCalledWith(
      "/admin/pending-money?page=1&pageSize=100",
      expect.objectContaining({ method: "GET" }),
    );
  });
});

it("validates pagination responses and defaults invalid page counts", async () => {
  mocks.local = false;
  mocks.apiRequest.mockResolvedValueOnce({ data: null });
  await expect(listPendingMoneyEntries(filters)).rejects.toThrow(
    "invalid response",
  );
  for (const totalPages of [0, undefined]) {
    mocks.apiRequest.mockResolvedValueOnce({
      data: [],
      pagination: { totalPages },
    });
    expect((await listPendingMoneyEntries(filters)).data).toEqual([]);
  }
  mocks.apiRequest
    .mockResolvedValueOnce({ data: [], pagination: { totalPages: 2 } })
    .mockResolvedValueOnce({
      data: [{ id: "second" }],
      pagination: { totalPages: 2 },
    });
  expect((await listPendingMoneyEntries(filters)).data).toEqual([
    { id: "second" },
  ]);
});
