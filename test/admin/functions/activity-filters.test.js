/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { afterEach, expect, it, vi } from "vitest";
import {
  listActivity,
  listActivityYears,
} from "../../../src/services/admin/activity.js";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("filters local activity by India calendar year, month and module", async () => {
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "true");
  await expect(listActivityYears()).resolves.toEqual(["2026"]);
  await expect(
    listActivity({
      tab: "financial",
      module: "billing",
      year: "2026",
      month: "12",
    }),
  ).resolves.toMatchObject({ data: [{ module: "billing" }], nextCursor: null });
  await expect(listActivity({ tab: "all", year: "2025" })).resolves.toEqual({
    data: [],
    nextCursor: null,
  });
  await expect(listActivity({ tab: "all", cursor: "bad" })).rejects.toThrow(
    "Invalid activity cursor",
  );
  const controller = new AbortController();
  controller.abort();
  await expect(
    listActivityYears({ signal: controller.signal }),
  ).rejects.toThrow();
  await expect(
    listActivity({ tab: "all", signal: controller.signal }),
  ).rejects.toThrow();
});

it("sends date filters and years requests to the API", async () => {
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  const fetch = vi
    .fn()
    .mockImplementation(() => Promise.resolve(Response.json([])));
  vi.stubGlobal("fetch", fetch);
  await listActivityYears();
  await listActivity({ tab: "all", year: "2026", month: "12" });
  expect(fetch.mock.calls[0][0]).toMatch(/activity\/years$/);
  expect(fetch.mock.calls[1][0]).toContain("year=2026&month=12");
});

it("paginates a full local activity page", async () => {
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "true");
  vi.resetModules();
  vi.doMock("../../../src/data/admin/fixtures/activity.json", () => ({
    default: {
      entries: Array.from({ length: 26 }, (_, index) => ({
        id: String(index),
        createdAt: "2026-12-01T00:00:00Z",
        module: "billing",
        financial: true,
      })),
    },
  }));
  try {
    const service = await import("../../../src/services/admin/activity.js");
    const first = await service.listActivity({ tab: "all" });
    expect(first.data).toHaveLength(25);
    expect(first.nextCursor).toBe("25");
    expect(
      (await service.listActivity({ tab: "all", cursor: "25" })).data,
    ).toHaveLength(1);
  } finally {
    vi.doUnmock("../../../src/data/admin/fixtures/activity.json");
    vi.resetModules();
  }
});
