/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { describe, expect, it, vi } from "vitest";
import { onRequestGet as onGetInvoices } from "../functions/api/v1/invoices.js";
import { onRequestGet as onGetReservations } from "../functions/api/v1/reservations.js";
import { onRequestGet as onGetVehicles } from "../functions/api/v1/vehicles.js";

function request(path, withAccess = true) {
  return new Request(`https://ren-rental.pages.dev/api/v1/${path}`, {
    headers: withAccess
      ? { "Cf-Access-Jwt-Assertion": "test-access-assertion" }
      : {},
  });
}

describe("admin record Pages proxies", () => {
  it.each([
    ["reservations?page=2&pageSize=100", onGetReservations],
    ["invoices?page=1&pageSize=100", onGetInvoices],
    ["vehicles?page=1&pageSize=100", onGetVehicles],
  ])(
    "forwards authenticated %s requests to the API binding",
    async (path, handler) => {
      const upstream = Response.json({
        data: [],
        pagination: { totalPages: 0 },
      });
      const fetch = vi.fn().mockResolvedValue(upstream);
      const response = await handler({
        env: { CONTENT_API: { fetch } },
        request: request(path),
      });

      expect(response.status).toBe(200);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(fetch).toHaveBeenCalledOnce();
      const forwardedRequest = fetch.mock.calls[0][0];
      expect(new URL(forwardedRequest.url).pathname).toBe(
        `/api/v1/${path.split("?")[0]}`,
      );
      expect(new URL(forwardedRequest.url).search).toBe(
        `?${path.split("?")[1]}`,
      );
      expect(forwardedRequest.headers.get("Cf-Access-Jwt-Assertion")).toBe(
        "test-access-assertion",
      );
    },
  );

  it("rejects unauthenticated calls before using the service binding", async () => {
    const fetch = vi.fn();
    const response = await onGetReservations({
      env: { CONTENT_API: { fetch } },
      request: request("reservations", false),
    });

    expect(response.status).toBe(401);
    expect(fetch).not.toHaveBeenCalled();
  });
});
