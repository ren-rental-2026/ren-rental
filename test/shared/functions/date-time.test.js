/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { describe, expect, it } from "vitest";
import {
  WEEKDAYS,
  formatSelectedDate,
  toDateString,
  toIndiaFormDateTime,
  toIndiaTimestamp,
  toLocalDate,
} from "../../../src/utils/date-time.js";

describe("calendar date utilities", () => {
  it("exposes the expected week order", () => {
    expect(WEEKDAYS).toEqual(["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]);
  });

  it("converts dates to and from local date strings", () => {
    const date = toLocalDate("2026-12-01");
    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(11);
    expect(date.getDate()).toBe(1);
    expect(toDateString(date)).toBe("2026-12-01");
    expect(toLocalDate("")).toBeNull();
  });

  it("creates India-time UTC timestamps", () => {
    expect(toIndiaTimestamp("2026-12-01", "20:30:00")).toBe(
      "2026-12-01T15:00:00.000Z",
    );
    expect(toIndiaTimestamp("2026-12-01", "20:30")).toBe(
      "2026-12-01T15:00:00.000Z",
    );
    expect(toIndiaTimestamp("", "20:30")).toBeNull();
    expect(toIndiaTimestamp("2026-12-01", "bad")).toBeNull();
  });

  it("converts UTC timestamps back to India form fields", () => {
    expect(toIndiaFormDateTime("2026-12-01T15:00:00.000Z")).toEqual({
      date: "2026-12-01",
      time: "20:30",
    });
    expect(toIndiaFormDateTime("bad")).toEqual({ date: "", time: "" });
  });

  it("formats selected dates and empty dates", () => {
    expect(formatSelectedDate("2026-12-01")).toContain("Dec");
    expect(formatSelectedDate("2026-12-01")).toContain("2026");
    expect(formatSelectedDate("")).toBe("Select date");
  });
});
