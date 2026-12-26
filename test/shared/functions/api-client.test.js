import { afterEach, expect, it, vi } from "vitest";
import { apiRequest } from "../../../src/services/api-client.js";

afterEach(() => vi.unstubAllGlobals());

it("handles numeric and dated retry headers and missing error details", async () => {
  const now = Date.now();
  for (const header of ["3", new Date(now + 60000).toUTCString(), "invalid"]) {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json(
          {},
          {
            status: 429,
            headers: { "Retry-After": header, "X-Request-Id": "req-1" },
          },
        ),
      ),
    );
    await expect(apiRequest("/example")).rejects.toMatchObject({
      status: 429,
      requestId: "req-1",
      retryAfter: header,
      ...(header === "invalid" ? {} : { retryAt: expect.any(Number) }),
    });
  }
});

it("reports non-Error network and JSON failures", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockRejectedValueOnce("offline")
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: () => Promise.reject("bad JSON"),
      }),
  );
  await expect(apiRequest("/example")).rejects.toBe("offline");
  await expect(apiRequest("/example")).rejects.toBe("bad JSON");
});
