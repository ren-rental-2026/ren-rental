import { expect, it, vi, afterEach } from "vitest";
import {
  clearIntakeDrafts,
  removeLegacyIntakeDrafts,
  readIntakeDraft,
  saveIntakeDraft,
} from "../../../src/pages/admin/shared/intake-drafts.js";

afterEach(() => {
  clearIntakeDrafts();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("expires drafts and removes malformed or inaccessible storage", () => {
  vi.useFakeTimers();
  saveIntakeDraft("staff", "reservation", { pickupDate: "2027-01-01" });
  vi.runAllTimers();
  expect(readIntakeDraft("staff", "reservation")).toBeNull();
  sessionStorage.setItem("ren-rental-intake-v2:broken", "{");
  removeLegacyIntakeDrafts();
  const spy = vi
    .spyOn(Storage.prototype, "removeItem")
    .mockImplementation(() => {
      throw new Error("blocked");
    });
  expect(() => clearIntakeDrafts()).not.toThrow();
  expect(() => removeLegacyIntakeDrafts()).not.toThrow();
  spy.mockRestore();
});
