import { useCallback, useState } from "react";
import { getHistoryPage } from "../../../../services/admin/records.js";
import useAdminRecordsData from "./use-admin-records-data.js";

export function useHistoryPage(
  kind,
  { search, status, month, sort },
  table,
  enabled,
) {
  const [page, setPage] = useState(1);
  const [pageSize, setSize] = useState(table.defaultPageSize);
  const load = useCallback(
    async (signal) => {
      if (!enabled) return null;
      if (search.trim())
        await new Promise((resolve) => setTimeout(resolve, 180));
      signal.throwIfAborted();
      const filters = { search, status, month, sort };
      const first = await getHistoryPage(
        kind,
        filters,
        { page, pageSize },
        signal,
      );
      const last = Math.max(1, first.pagination.totalPages);
      return page > last
        ? getHistoryPage(kind, filters, { page: last, pageSize }, signal)
        : first;
    },
    [kind, search, status, month, sort, page, pageSize, enabled],
  );
  const result = useAdminRecordsData(load);
  const total = result.content?.pagination.total ?? 0;
  const currentPage = result.content?.pagination.page ?? 1;
  const displayedSize = result.content?.pagination.pageSize ?? pageSize;
  return {
    ...result,
    pagination: {
      pageRows: result.content?.data ?? [],
      pageSize: displayedSize,
      pageSizeOptions: table.pageSizeOptions,
      currentPage,
      pageCount: Math.max(1, result.content?.pagination.totalPages ?? 1),
      total,
      rangeStart: total ? (currentPage - 1) * displayedSize + 1 : 0,
      rangeEnd: Math.min(currentPage * displayedSize, total),
      setPage,
      setPageSize(value) {
        setSize(Number(value));
        setPage(1);
      },
    },
  };
}
