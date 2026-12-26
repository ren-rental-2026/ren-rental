import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useHistoryPage } from "../../../src/pages/admin/shared/records/use-history-page.js";
import * as records from "../../../src/services/admin/records.js";
it("loads, adjusts pages and recovers when the final page shrinks", async () => {
  const load = vi
    .spyOn(records, "getHistoryPage")
    .mockImplementation(async (_kind, _filters, { page, pageSize }) => ({
      data: [page],
      pagination: {
        page,
        pageSize,
        total: page === 3 ? 5 : 10,
        totalPages: page === 3 ? 2 : 3,
      },
    }));
  const table = { defaultPageSize: 5, pageSizeOptions: [5, 10] };
  const filters = { search: "", status: "ALL", month: "ALL", sort: "recent" };
  const { result, rerender } = renderHook(
    ({ enabled, filters }) =>
      useHistoryPage("reservations", filters, table, enabled),
    { initialProps: { enabled: false, filters } },
  );
  await waitFor(() => expect(result.current.content).toBeNull());
  expect(load).not.toHaveBeenCalled();
  rerender({ enabled: true, filters });
  await waitFor(() => expect(result.current.pagination.total).toBe(10));
  act(() => result.current.pagination.setPage(3));
  await waitFor(() => expect(result.current.pagination.currentPage).toBe(2));
  act(() => result.current.pagination.setPageSize(10));
  await waitFor(() => expect(result.current.pagination.pageSize).toBe(10));
  rerender({ enabled: true, filters: { ...filters, search: "abc" } });
  await waitFor(() =>
    expect(load).toHaveBeenCalledWith(
      "reservations",
      expect.objectContaining({ search: "abc" }),
      expect.any(Object),
      expect.any(AbortSignal),
    ),
  );
  load.mockRestore();
});
