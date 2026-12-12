/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { describe, expect, it } from "vitest";
import {
  formatMoney,
  formatSelectedTime,
  toAmount,
  toTimeParts,
} from "../../../src/pages/admin/shared/admin-form-utils";
import {
  formatRecordCurrency,
  formatRecordDate,
  formatRecordTime,
  getMonthKey,
  getMonthOptions,
  parseCurrency,
  parseDisplayDate,
} from "../../../src/pages/admin/shared/records/admin-records-utils";

describe("admin form utilities", () => {
  it("parses positive amounts and rejects invalid amounts", () => {
    expect(toAmount("12.50")).toBe(12.5);
    expect(toAmount("0")).toBe(0);
    expect(toAmount("-1")).toBe(0);
    expect(toAmount("bad")).toBe(0);
  });

  it("formats money and time values", () => {
    expect(formatMoney(1250)).toContain("1,250");
    expect(toTimeParts("00:05")).toEqual({ hour: 12, minute: 5, period: "AM" });
    expect(toTimeParts("12:30")).toEqual({
      hour: 12,
      minute: 30,
      period: "PM",
    });
    expect(toTimeParts("18:45")).toEqual({ hour: 6, minute: 45, period: "PM" });
    expect(formatSelectedTime("08:05")).toBe("8:05 AM");
    expect(formatSelectedTime("")).toBe("Select time");
  });
});

describe("admin record utilities", () => {
  it("parses ISO and display dates, including invalid values", () => {
    expect(parseDisplayDate("2026-12-01T00:00:00.000Z")).toBeGreaterThan(0);
    expect(parseDisplayDate("01 Dec 2026")).toBe(Date.UTC(2026, 11, 1));
    expect(parseDisplayDate("01 XXX 2026")).toBe(0);
    expect(parseDisplayDate("bad")).toBe(0);
    expect(parseDisplayDate(null)).toBe(0);
    expect(parseDisplayDate("2026-99-99T00:00:00Z")).toBe(0);
    expect(getMonthKey("01 Dec 2026")).toBe("2026-12");
    expect(getMonthKey("bad")).toBe("");
  });

  it("builds descending month options", () => {
    expect(
      getMonthOptions(["01 Dec 2026", "01 Jan 2025", "15 Dec 2026"]),
    ).toEqual([
      { value: "ALL", label: "All Months" },
      { value: "2026-12", label: "December 2026" },
      { value: "2025-01", label: "January 2025" },
    ]);
  });

  it("parses currency and formats India record values", () => {
    expect(parseCurrency("₹9,263.00")).toBe(9263);
    expect(parseCurrency("bad")).toBe(0);
    expect(parseCurrency(null)).toBe(0);
    expect(formatRecordDate("2026-12-01T15:00:00.000Z")).toContain(
      "01 Dec 2026",
    );
    expect(formatRecordTime("2026-12-01T15:00:00.000Z")).toContain(
      "08:30 pm IST",
    );
    expect(formatRecordCurrency(9263)).toContain("9,263");
  });
});
