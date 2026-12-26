/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { PAGES_FUNCTION_ENDPOINTS } from "../../../config/api-endpoints.js";
import { apiRequest } from "../api-client.js";
import { isLocalMockAdminRecords } from "./records-mode.js";

export async function listActivityYears({ signal } = {}) {
  if (import.meta.env.DEV && isLocalMockAdminRecords()) {
    const { default: fixture } =
      await import("../../data/admin/fixtures/activity.json");
    const entries = fixture.entries;
    signal?.throwIfAborted();
    return [
      ...new Set(
        entries.map((entry) => activityDateParts(entry.createdAt).year),
      ),
    ]
      .sort()
      .reverse();
  }
  return apiRequest(PAGES_FUNCTION_ENDPOINTS.activity + "/years", { signal });
}

function activityDateParts(value) {
  const date = new Date(new Date(value).getTime() + 330 * 60_000);
  return {
    year: String(date.getUTCFullYear()),
    month: String(date.getUTCMonth() + 1).padStart(2, "0"),
  };
}

export async function listActivity({
  tab,
  module,
  year,
  month,
  cursor,
  signal,
}) {
  if (import.meta.env.DEV && isLocalMockAdminRecords()) {
    const { default: fixture } =
      await import("../../data/admin/fixtures/activity.json");
    const entries = fixture.entries;
    signal?.throwIfAborted();
    const filtered = entries.filter(
      (entry) =>
        (tab !== "financial" || entry.financial) &&
        (!module || entry.module === module) &&
        (!year || activityDateParts(entry.createdAt).year === year) &&
        (!month || activityDateParts(entry.createdAt).month === month),
    );
    const offset = cursor ? Number(cursor) : 0;
    if (!Number.isSafeInteger(offset) || offset < 0)
      throw new Error("Invalid activity cursor.");
    return {
      data: filtered.slice(offset, offset + 25),
      nextCursor: filtered.length > offset + 25 ? String(offset + 25) : null,
    };
  }
  const query = new URLSearchParams({ tab, limit: "25" });
  if (module) query.set("module", module);
  if (year) query.set("year", year);
  if (month) query.set("month", month);
  if (cursor) query.set("cursor", cursor);
  return apiRequest(PAGES_FUNCTION_ENDPOINTS.activity + "?" + query, {
    signal,
  });
}
