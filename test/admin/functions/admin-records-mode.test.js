/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { afterEach, expect, it, vi } from "vitest";
import { isLocalMockAdminRecords } from "../../../src/services/admin/records-mode.js";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("keeps local mock records behind the explicit flag and loopback host", () => {
  vi.stubEnv("DEV", true);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "true");
  expect(isLocalMockAdminRecords()).toBe(true);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  expect(isLocalMockAdminRecords()).toBe(false);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "true");
  vi.stubGlobal("window", { location: { hostname: "ren-rental.pages.dev" } });
  expect(isLocalMockAdminRecords()).toBe(false);
  vi.stubEnv("DEV", false);
  expect(isLocalMockAdminRecords()).toBe(false);
});
