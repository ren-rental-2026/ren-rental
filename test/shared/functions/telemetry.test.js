import { afterEach, expect, it, vi } from "vitest";
import {
  reportUiError,
  startUiTelemetry,
} from "../../../src/services/telemetry.js";
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
it("reports only eligible production errors without sensitive URL parameters", async () => {
  vi.stubEnv("PROD", false);
  startUiTelemetry();
  const fetch = vi.fn().mockRejectedValue(Error("offline"));
  vi.stubGlobal("fetch", fetch);
  vi.stubEnv("PROD", true);
  const add = vi.spyOn(window, "addEventListener");
  startUiTelemetry();
  const handler = add.mock.calls.find(
    ([name]) => name === "ren-rental-ui-error",
  )[1];
  handler({ detail: { path: "/admin/reservations?secret=1", status: 400 } });
  handler({ detail: { path: "/admin/reservations", errorName: "AbortError" } });
  handler({
    detail: {
      path: "/admin/reservations?secret=1",
      status: 503,
      requestId: "req",
    },
  });
  handler({ detail: { path: "/public/contact", status: 429 } });
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({
    resource: "reservations",
    status: 503,
  });
  await Promise.resolve();
  window.removeEventListener("ren-rental-ui-error", handler);
  const listener = vi.fn();
  window.addEventListener("ren-rental-ui-error", listener);
  reportUiError({ path: "/public/contact", status: 500 });
  expect(listener).toHaveBeenCalled();
  window.removeEventListener("ren-rental-ui-error", listener);
});

it("does nothing without a browser and handles public resources", () => {
  vi.stubGlobal("window", undefined);
  reportUiError({ path: "/public" });
  vi.unstubAllGlobals();
  vi.stubEnv("PROD", true);
  const fetch = vi.fn().mockResolvedValue({ ok: true });
  vi.stubGlobal("fetch", fetch);
  const add = vi.spyOn(window, "addEventListener");
  startUiTelemetry();
  const handler = add.mock.calls.find(
    ([name]) => name === "ren-rental-ui-error",
  )[1];
  handler({ detail: { path: "/public/contact", status: 500 } });
  expect(JSON.parse(fetch.mock.calls[0][1].body).resource).toBe("public");
  window.removeEventListener("ren-rental-ui-error", handler);
});
