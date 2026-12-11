/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { describe, expect, it, vi } from "vitest";
import { onRequestGet as onGetInvoices } from "../../../functions/api/v1/admin/invoices.js";
import { onRequestGet as onGetReservations } from "../../../functions/api/v1/admin/reservations.js";
import { onRequestGet as onGetVehicles } from "../../../functions/api/v1/admin/vehicles.js";
import { onRequestGet as onGetFinance } from "../../../functions/api/v1/admin/finance.js";
import { onRequestPost as onPostReservationIntake } from "../../../functions/api/v1/admin/reservations/intake.js";
import { onRequestPost as onPostInvoiceIntake } from "../../../functions/api/v1/admin/invoices/intake.js";
import { onRequestPatch as onCompleteReservation } from "../../../functions/api/v1/admin/reservations/[id]/status.js";
import { onRequestPatch as onCancelReservation } from "../../../functions/api/v1/admin/reservations/[id]/cancellation.js";
import { onRequestDelete as onDeleteFinanceTransaction } from "../../../functions/api/v1/admin/finance/transactions/[id].js";

function request(path, withAccess = true) {
  return new Request(`https://ren-rental.pages.dev/api/v1/${path}`, {
    headers: withAccess
      ? { "Cf-Access-Jwt-Assertion": "test-access-assertion" }
      : {},
  });
}

describe("admin record Pages proxies", () => {
  it("forwards authenticated finance transaction DELETE requests to the API binding", async () => {
    const path = "/api/v1/admin/finance/transactions/transaction-id";
    const fetch = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 204 }));
    const response = await onDeleteFinanceTransaction({
      env: { CONTENT_API: { fetch } },
      params: { id: "transaction-id" },
      request: new Request(`https://ren-rental.pages.dev${path}`, {
        method: "DELETE",
        headers: {
          "Cf-Access-Jwt-Assertion": "test-access-assertion",
        },
      }),
    });
    const [forwarded] = fetch.mock.calls[0];

    expect(response.status).toBe(204);
    expect(new URL(forwarded.url).pathname).toBe(
      "/api/v1/finance/transactions/transaction-id",
    );
    expect(forwarded.method).toBe("DELETE");
    expect(forwarded.headers.get("Cf-Access-Jwt-Assertion")).toBe(
      "test-access-assertion",
    );
  });

  it.each([
    ["status", onCompleteReservation, { status: "COMPLETED" }],
    ["cancellation", onCancelReservation, { reason: "Cancelled by staff" }],
  ])(
    "forwards authenticated reservation PATCH requests to %s",
    async (action, handler, payload) => {
      const path = "/api/v1/admin/reservations/record-id/" + action;
      const fetch = vi.fn().mockResolvedValue(Response.json({ data: payload }));
      const response = await handler({
        env: { CONTENT_API: { fetch } },
        params: { id: "record-id" },
        request: new Request("https://example.test" + path, {
          method: "PATCH",
          headers: {
            "Cf-Access-Jwt-Assertion": "test-access-assertion",
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        }),
      });
      const [forwarded] = fetch.mock.calls[0];
      expect(response.ok).toBe(true);
      expect(new URL(forwarded.url).pathname).toBe(
        "/api/v1/reservations/record-id/" + action,
      );
      expect(forwarded.method).toBe("PATCH");
      expect(forwarded.headers.get("Content-Type")).toBe("application/json");
      expect(forwarded.headers.get("Cf-Access-Jwt-Assertion")).toBe(
        "test-access-assertion",
      );
      expect(await forwarded.json()).toEqual(payload);
    },
  );
  it.each([
    [
      "admin/reservations?page=2&pageSize=100",
      "reservations",
      onGetReservations,
    ],
    ["admin/invoices?page=1&pageSize=100", "invoices", onGetInvoices],
    ["admin/vehicles?page=1&pageSize=100", "vehicles", onGetVehicles],
    ["admin/finance?month=2026-12", "finance", onGetFinance],
  ])(
    "forwards authenticated %s requests to the API binding",
    async (path, upstreamPath, handler) => {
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
        `/api/v1/${upstreamPath}`,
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
      request: request("admin/reservations", false),
    });

    expect(response.status).toBe(401);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("forwards the Cloudflare Access cookie as the API assertion", async () => {
    const token = "signed-access-token";
    const fetch = vi.fn().mockResolvedValue(Response.json({ data: {} }));
    const response = await onGetFinance({
      env: { CONTENT_API: { fetch } },
      request: new Request(
        "https://ren-rental.pages.dev/api/v1/admin/finance",
        {
          headers: {
            Cookie: `CF_AppSession=session; CF_Authorization=${token}`,
          },
        },
      ),
    });

    expect(response.status).toBe(200);
    expect(fetch.mock.calls[0][0].headers.get("Cf-Access-Jwt-Assertion")).toBe(
      token,
    );
  });

  it.each([
    [
      "admin/reservations/intake",
      "reservations/intake",
      onPostReservationIntake,
    ],
    ["admin/invoices/intake", "invoices/intake", onPostInvoiceIntake],
  ])(
    "forwards the authenticated %s POST body to the API intake route",
    async (path, upstreamPath, handler) => {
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
      expect(new URL(forwardedRequest.url).pathname).toBe(
        `/api/v1/${upstreamPath}`,
      );
      expect(forwardedRequest.method).toBe("POST");
      expect(await forwardedRequest.text()).toBe(body);
      expect(forwardedRequest.headers.get("Cf-Access-Jwt-Assertion")).toBe(
        "test-access-assertion",
      );
    },
  );
});
