import { afterEach, expect, it, vi } from "vitest";
import {
  clearIntakeDrafts,
  readIntakeDraft,
  removeLegacyIntakeDrafts,
  saveIntakeDraft,
} from "../../../src/pages/admin/shared/intake-drafts.js";

afterEach(() => {
  clearIntakeDrafts();
  sessionStorage.clear();
  localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("stores only allowed fields per staff member and expires drafts", () => {
  vi.useFakeTimers();
  saveIntakeDraft("staff 1", "reservation", {
    dailyRate: "100",
    selfDrive: true,
    customerName: "Private",
    governmentId: "secret",
    terrain: {},
    unknown: "ignored",
  });
  expect(readIntakeDraft("staff 1", "reservation")).toEqual({
    form: { selfDrive: true, dailyRate: "100" },
  });
  expect(readIntakeDraft("other", "reservation")).toBeNull();
  vi.advanceTimersByTime(30 * 60 * 1000);
  expect(readIntakeDraft("staff 1", "reservation")).toBeNull();
});

it("cleans legacy, malformed and expired drafts and retains valid ones", () => {
  vi.useFakeTimers();
  const prefix = "ren-rental-intake-draft:";
  localStorage.setItem("ren-rental-reservation-draft", "old");
  sessionStorage.setItem(prefix + "bad", "{");
  sessionStorage.setItem(prefix + "expired", JSON.stringify({ expiresAt: 0 }));
  saveIntakeDraft("staff", "billing", {
    tollCharges: "200",
    paymentReference: "secret",
  });
  removeLegacyIntakeDrafts();
  expect(localStorage.getItem("ren-rental-reservation-draft")).toBeNull();
  expect(sessionStorage.getItem(prefix + "bad")).toBeNull();
  expect(sessionStorage.getItem(prefix + "expired")).toBeNull();
  expect(readIntakeDraft("staff", "billing")).toEqual({
    form: { tollCharges: "200" },
  });
  clearIntakeDrafts();
  expect(readIntakeDraft("staff", "billing")).toBeNull();
});

it("rejects invalid drafts and handles unavailable storage", () => {
  expect(() => saveIntakeDraft("", "reservation", {})).toThrow(
    "Draft unavailable",
  );
  expect(() => saveIntakeDraft("staff", "unknown", {})).toThrow(
    "Draft unavailable",
  );
  expect(readIntakeDraft("", "reservation")).toBeNull();
  expect(readIntakeDraft("staff", "unknown")).toBeNull();
  const key = "ren-rental-intake-draft:staff:reservation";
  for (const value of [
    "{",
    JSON.stringify({ expiresAt: 0 }),
    JSON.stringify({ expiresAt: Date.now() + 10000 }),
    JSON.stringify({ expiresAt: Date.now() + 10000, form: 1 }),
  ]) {
    sessionStorage.setItem(key, value);
    expect(readIntakeDraft("staff", "reservation")).toBeNull();
  }
  vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
    throw Error("blocked");
  });
  expect(() => clearIntakeDrafts()).not.toThrow();
  expect(() => removeLegacyIntakeDrafts()).not.toThrow();
});

it("handles storage failures during expiry and cleanup", () => {
  vi.useFakeTimers();
  saveIntakeDraft("staff", "reservation", { dailyRate: "1" });
  vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
    throw Error("blocked");
  });
  expect(() => vi.advanceTimersByTime(30 * 60 * 1000)).not.toThrow();
  expect(() => clearIntakeDrafts()).not.toThrow();
  expect(() => removeLegacyIntakeDrafts()).not.toThrow();
});
