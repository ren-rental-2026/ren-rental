import { expect, it, vi } from "vitest";
import { apiRequest } from "../../../src/services/api-client.js";
it("rejects invalid payloads before sending and reports missing response identifiers", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ error: {} }, { status: 503 }))
    .mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: () => Promise.reject("invalid"),
    });
  vi.stubGlobal("fetch", fetch);
  await expect(
    apiRequest("/admin/customers", {
      method: "POST",
      body: JSON.stringify({ name: "<script>alert(1)</script>" }),
    }),
  ).rejects.toMatchObject({ status: 400, code: "VALIDATION_ERROR" });
  expect(fetch).not.toHaveBeenCalled();
  await expect(
    apiRequest("/public/home", { expectedStatus: 201 }),
  ).rejects.toMatchObject({ status: 503 });
  await expect(apiRequest("/public/home")).rejects.toBe("invalid");
  vi.unstubAllGlobals();
});

it("rejects an unexpected successful status", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(Response.json({ data: {} }, { status: 200 })),
  );
  await expect(
    apiRequest("/public/home", { expectedStatus: 201 }),
  ).rejects.toMatchObject({ status: 200 });
  vi.unstubAllGlobals();
});
