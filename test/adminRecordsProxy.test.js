/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { describe, expect, it, vi } from "vitest";
import { onRequestGet as onGetInvoices } from "../functions/api/v1/invoices.js";
import { onRequestGet as onGetReservations } from "../functions/api/v1/reservations.js";
import { onRequestGet as onGetVehicles } from "../functions/api/v1/vehicles.js";
import { onRequestPost as onPostReservationIntake } from "../functions/api/v1/reservations/intake.js";
import { onRequestPost as onPostInvoiceIntake } from "../functions/api/v1/invoices/intake.js";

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

  it.each([
    ["reservations/intake", onPostReservationIntake],
    ["invoices/intake", onPostInvoiceIntake],
  ])(
    "forwards the authenticated %s POST body to the API intake route",
    async (path, handler) => {
      const fetch = vi
        .fn()
        .mockResolvedValue(Response.json({ data: {} }, { status: 201 }));
      const body = JSON.stringify({ reference: "TEST-1" });
      const sourceRequest = new Request(
        `https://ren-rental.pages.dev/api/v1/${path}`,
        {
          method: "POST",
          headers: {
            "Cf-Access-Jwt-Assertion": "test-access-assertion",
            "Content-Type": "application/json",
          },
          body,
        },
      );
      const response = await handler({
        env: { CONTENT_API: { fetch } },
        request: sourceRequest,
      });
      const forwardedRequest = fetch.mock.calls[0][0];
      expect(response.status).toBe(201);
      expect(new URL(forwardedRequest.url).pathname).toBe(`/api/v1/${path}`);
      expect(forwardedRequest.method).toBe("POST");
      expect(await forwardedRequest.text()).toBe(body);
      expect(forwardedRequest.headers.get("Cf-Access-Jwt-Assertion")).toBe(
        "test-access-assertion",
      );
    },
  );
});
