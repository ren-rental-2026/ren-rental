/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useEffect, useState } from "react";

export default function useAdminRecordsData(url, validate) {
  const [result, setResult] = useState({ content: null, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        let content;
        if (typeof url === "function") {
          content = await url(controller.signal);
        } else {
          const response = await fetch(url, { signal: controller.signal });
          if (!response.ok)
            throw new Error(
              `Admin records data request failed (${response.status})`,
            );
          content = await response.json();
        }
        validate?.(content);
        if (!controller.signal.aborted) setResult({ content, error: null });
      } catch (error) {
        if (!controller.signal.aborted) setResult({ content: null, error });
      }
    }

    load();
    return () => controller.abort();
  }, [url, validate, attempt]);

  return {
    ...result,
    retry() {
      setResult((current) => ({ ...current, error: null }));
      setAttempt((value) => value + 1);
    },
  };
}

export function useAdminRecordsPagination(
  rows,
  pageSizeOptions,
  defaultPageSize,
) {
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, rows.length);

  return {
    pageSize,
    pageSizeOptions,
    setPageSize(value) {
      setPageSize(Number(value));
      setPage(1);
    },
    currentPage,
    pageCount,
    setPage,
    pageRows: rows.slice(startIndex, endIndex),
    rangeStart: rows.length ? startIndex + 1 : 0,
    rangeEnd: endIndex,
    total: rows.length,
  };
}
