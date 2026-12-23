/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { expect, it, vi, afterEach } from "vitest";
import {
  isPlainText,
  textError,
  safeHttpUrl,
  safeAssetUrl,
  validatePayload,
  settingsError,
  wholeAmountError,
  rentalFormError,
  isCalendarDate,
  csvCell,
} from "../../../src/utils/input-validation.js";
import { apiRequest } from "../../../src/services/api-client.js";
import { proxyAdminCollection } from "../../../functions/_shared/admin-api-proxy.js";

afterEach(() => vi.unstubAllGlobals());

it.each([
  "<script>alert(1)</script>",
  "<img src=x onerror=alert(1)>",
  "&lt;b&gt;",
  "%3Csvg%3E",
  "%253Cscript%253E",
  "＜script＞",
  "a\u0000b",
])("rejects unsafe plain text %s", (value) => {
  expect(isPlainText(value)).toBe(false);
  expect(textError(value, "Name")).toContain("HTML");
});
it.each([
  "O’Connor & தமிழ்",
  "A < 5",
  "Price > ₹500",
  "a-b / (c)",
  "John's car",
])("preserves legitimate text %s", (value) => {
  expect(isPlainText(value)).toBe(true);
  expect(textError(value, "Name")).toBe("");
});
it("checks bounds and nested payloads without mutating them", () => {
  expect(textError("", "Name", 5, 1)).toContain("characters");
  expect(textError("123456", "Name", 5)).toContain("characters");
  expect(validatePayload({ customer: { name: "<b>" } })).toContain("name");
  expect(validatePayload(JSON.parse('{"__proto__":{"admin":true}}'))).toContain(
    "Unexpected",
  );
  expect(validatePayload({ text: "a".repeat(2049) })).toContain("characters");
  expect(
    validatePayload({ a: 1, b: null, c: false, d: [{ name: "safe" }] }),
  ).toBe("");
});
it.each([
  "javascript:alert(1)",
  "data:text/html,<script>",
  "ftp://example.org",
  "https://user:pass@example.org",
  "broken",
  null,
  "https://example.org/" + "a".repeat(2048),
])("rejects unsafe URL %s", (value) => expect(safeHttpUrl(value)).toBe(false));
it.each(["https://example.org/car.png", "http://example.org/car.png"])(
  "accepts HTTP image %s",
  (value) => expect(safeHttpUrl(value)).toBe(true),
);
it("protects spreadsheet exports while quoting valid data", () => {
  for (const value of [
    "=1+1",
    "+cmd",
    "-1",
    "@SUM(A1)",
    "  =1",
    "\tvalue",
    "＝1",
  ])
    expect(csvCell(value)).toBe('"' + "'" + value + '"');
  expect(csvCell('O"Connor')).toBe('"O""Connor"');
  expect(csvCell(null)).toBe('""');
});
it("validates settings fields", () => {
  expect(settingsError({ business: { company: "<b>" } })).toContain("HTML");
  expect(settingsError({ business: { company: "a".repeat(201) } })).toContain(
    "characters",
  );
  expect(settingsError({ business: { phone: "123" } })).toContain("phone");
  expect(settingsError({ business: { email: "invalid" } })).toContain("email");
  expect(settingsError({ business: { email: "a".repeat(255) } })).toContain(
    "email",
  );
  expect(settingsError({ business: { gstin: "invalid" } })).toContain("GSTIN");
  expect(settingsError({ billing: { invoicePrefix: "bad prefix" } })).toContain(
    "Prefixes",
  );
  expect(settingsError({ reservations: { deposit: "-1" } })).toContain(
    "deposit",
  );
  expect(settingsError({ billing: { deposit: "3000000000" } })).toContain(
    "deposit",
  );
  expect(
    settingsError({
      business: {
        company: "Ren Rental",
        phone: "+91 9876543210",
        email: "owner@example.com",
        gstin: "33ABCDE1234F1Z5",
      },
      billing: { invoicePrefix: "BILL-1", deposit: "1000" },
      reservations: { deposit: "0" },
    }),
  ).toBe("");
});
it("validates rent, billing and dates", () => {
  expect(wholeAmountError("", "Amount")).toBe("");
  expect(wholeAmountError(null, "Amount")).toBe("");
  expect(wholeAmountError("0", "Amount")).toBe("");
  expect(wholeAmountError("1.5", "Amount")).toContain("whole");
  expect(wholeAmountError("2000000001", "Amount")).toContain("whole");
  expect(rentalFormError({ customerName: "<b>" })).toContain("HTML");
  expect(rentalFormError({ customerName: "a".repeat(161) })).toContain(
    "characters",
  );
  expect(rentalFormError({ customerEmail: "invalid" })).toContain("email");
  expect(rentalFormError({ customerEmail: "a".repeat(255) })).toContain(
    "email",
  );
  expect(rentalFormError({ dailyRate: "-1" })).toContain("whole");
  expect(rentalFormError({ odometerStart: "10000001" })).toContain("whole");
  expect(rentalFormError({ plannedDistance: "1000001" })).toContain("whole");
  expect(rentalFormError({ gstRate: "-1" })).toContain("GST");
  expect(rentalFormError({ gstRate: "101" })).toContain("GST");
  expect(rentalFormError({ gstRate: "bad" })).toContain("GST");
  expect(
    rentalFormError({}, Array(51).fill({ label: "A", amount: "1" })),
  ).toContain("50");
  expect(
    rentalFormError({}, [{ label: "a".repeat(201), amount: "2" }]),
  ).toContain("characters");
  expect(rentalFormError({}, [{ label: "Toll", amount: "-1" }])).toContain(
    "whole",
  );
  expect(
    rentalFormError(
      {
        dailyRate: "2500",
        plannedDistance: "100",
        odometerStart: "1000",
        gstRate: "18",
        customerEmail: "test@example.com",
      },
      [{ label: "Toll", amount: "12" }],
    ),
  ).toBe("");
  expect(isCalendarDate("bad")).toBe(false);
  expect(isCalendarDate("2026-02-30")).toBe(false);
  expect(isCalendarDate("2026-12-01")).toBe(true);
});
it("blocks invalid browser payloads before fetch", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  await expect(
    apiRequest("/admin/vehicles", {
      method: "POST",
      body: JSON.stringify({ make: "<script>" }),
    }),
  ).rejects.toMatchObject({ status: 400, code: "VALIDATION_ERROR" });
  expect(fetch).not.toHaveBeenCalled();
});
it("rejects oversized and cross-site proxy writes before forwarding", async () => {
  const fetch = vi.fn();
  const url = "https://ren-rental.pages.dev/api/v1/admin/vehicles";
  const headers = {
    "Cf-Access-Jwt-Assertion": "test",
    "Content-Type": "application/json",
  };
  for (const [extra, body, expected] of [
    [{ Origin: "https://evil.example" }, "{}", 403],
    [{ "Sec-Fetch-Site": "cross-site" }, "{}", 403],
    [{ "Content-Length": "70000" }, "{}", 413],
    [{}, "a".repeat(65_537), 413],
  ]) {
    const response = await proxyAdminCollection({
      env: { CONTENT_API: { fetch } },
      resource: "vehicles",
      method: "POST",
      request: new Request(url, {
        method: "POST",
        headers: { ...headers, ...extra },
        body,
      }),
    });
    expect(response.status).toBe(expected);
  }
  expect(fetch).not.toHaveBeenCalled();
});

it("allows safe legacy image paths while denying external protocol-relative and script URLs", () => {
  expect(safeAssetUrl("/images/car.png")).toBe(true);
  expect(safeAssetUrl("https://example.org/car.png")).toBe(true);
  expect(safeAssetUrl("//evil.example/image")).toBe(false);
  expect(safeAssetUrl("/\\evil.example/image")).toBe(false);
  expect(safeAssetUrl("javascript:alert(1)")).toBe(false);
  expect(safeAssetUrl(null)).toBe(false);
});

it("rejects normalized proxy path traversal", async () => {
  const fetch = vi.fn();
  const response = await proxyAdminCollection({
    env: { CONTENT_API: { fetch } },
    resource: "vehicles",
    suffix: "/../finance",
    request: new Request("https://ren-rental.pages.dev/api/v1/admin/vehicles", {
      headers: { "Cf-Access-Jwt-Assertion": "test" },
    }),
  });
  expect(response.status).toBe(400);
  expect(fetch).not.toHaveBeenCalled();
});
