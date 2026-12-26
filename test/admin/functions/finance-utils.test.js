import { afterEach, expect, it, vi } from "vitest";
import {
  formatRupees,
  formatMonth,
  formatDate,
  formatPaymentDate,
  monthStart,
  defaultPaymentDate,
  shiftMonth,
  monthEnd,
  getCategoryClass,
} from "../../../src/pages/admin/finance/finance-utils.js";

afterEach(() => vi.useRealTimers());

it("formats amounts and dates and handles calendar boundaries", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 23, 12));
  expect(formatRupees(1234)).toBe("₹1,234.00");
  expect(formatMonth("2026-12")).toContain("December");
  expect(formatDate("2026-12-23")).toBe("12/23/26");
  expect(formatPaymentDate("", "Select")).toBe("Select");
  expect(formatPaymentDate("2026-12-23")).toBe("23-12-2026");
  expect(monthStart("2026-12")).toBe("2026-12-01");
  expect(defaultPaymentDate("2026-12")).toBe("2026-12-23");
  expect(defaultPaymentDate("2027-01")).toBe("2027-01-01");
  expect(shiftMonth("2027-01")).toBe("2026-12");
  expect(shiftMonth("2026-12", 1)).toBe("2027-01");
  expect(monthEnd("2028-02")).toBe("2028-02-29");
});

it.each([
  ["Interest", "cat-interest"],
  ["EMI", "cat-emi"],
  ["Customer rent", "cat-customer"],
  ["Parking", "cat-parking"],
  ["Cashback", "cat-cashback"],
  ["Owner", "cat-owners"],
  ["Other", "cat-default"],
])("classifies %s", (category, result) =>
  expect(getCategoryClass(category)).toBe(result),
);
