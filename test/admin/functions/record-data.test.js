/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import useAdminRecordsData, {
  useAdminRecordsPagination,
} from "../../../src/pages/admin/shared/records/use-admin-records-data";

describe("admin record data hooks", () => {
  it("paginates records and resets to the first page when page size changes", () => {
    const rows = [1, 2, 3, 4, 5];
    const { result } = renderHook(() =>
      useAdminRecordsPagination(rows, [2, 5], 2),
    );

    expect(result.current.pageRows).toEqual([1, 2]);
    expect(result.current.pageCount).toBe(3);
    expect(result.current.rangeStart).toBe(1);
    expect(result.current.rangeEnd).toBe(2);

    act(() => result.current.setPage(2));
    expect(result.current.pageRows).toEqual([3, 4]);
    expect(result.current.currentPage).toBe(2);

    act(() => result.current.setPageSize(5));
    expect(result.current.pageRows).toEqual([1, 2, 3, 4, 5]);
    expect(result.current.currentPage).toBe(1);
  });

  it("handles empty rows and clamps an invalid page", () => {
    const { result } = renderHook(() => useAdminRecordsPagination([], [5], 5));
    expect(result.current.pageCount).toBe(1);
    expect(result.current.rangeStart).toBe(0);
    expect(result.current.rangeEnd).toBe(0);
    act(() => result.current.setPage(99));
    expect(result.current.currentPage).toBe(1);
  });

  it("loads valid data and reports HTTP and network errors", async () => {
    const validator = vi.fn();
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ rows: [1] }),
    });
    const loaded = renderHook(() =>
      useAdminRecordsData("/data.json", validator),
    );
    await waitFor(() =>
      expect(loaded.result.current.content).toEqual({ rows: [1] }),
    );
    expect(validator).toHaveBeenCalledWith({ rows: [1] });

    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 500 });
    const failedResponse = renderHook(() => useAdminRecordsData("/bad.json"));
    await waitFor(() =>
      expect(failedResponse.result.current.error).toBeTruthy(),
    );

    globalThis.fetch = vi.fn().mockRejectedValue(new Error("network"));
    const failedNetwork = renderHook(() =>
      useAdminRecordsData("/offline.json"),
    );
    await waitFor(() =>
      expect(failedNetwork.result.current.error).toHaveProperty(
        "message",
        "network",
      ),
    );
  });

  it("ignores a rejected request after unmount aborts it", async () => {
    let rejectRequest;
    globalThis.fetch = vi.fn(
      () =>
        new Promise((_, reject) => {
          rejectRequest = reject;
        }),
    );
    const hook = renderHook(() => useAdminRecordsData("/slow.json"));
    hook.unmount();
    await act(async () => rejectRequest(new Error("late failure")));
    expect(fetch.mock.calls[0][1].signal.aborted).toBe(true);
  });

  it("retries a failed records request and replaces the error with its data", async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ rows: [2] }) });
    const hook = renderHook(() => useAdminRecordsData("/records.json"));
    await waitFor(() => expect(hook.result.current.error).toBeTruthy());

    act(() => hook.result.current.retry());

    await waitFor(() =>
      expect(hook.result.current.content).toEqual({ rows: [2] }),
    );
    expect(hook.result.current.error).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
