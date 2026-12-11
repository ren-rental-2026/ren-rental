/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("API client", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("uses the default API base and returns a successful response body", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "");
    vi.stubEnv("VITE_CONTENT_API_ORIGIN", "");
    const body = { data: { status: "ok" } };
    fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue(body),
    });
    const { apiRequest, CONTENT_API_BASE_URL } =
      await import("../../../src/services/api-client.js");

    await expect(apiRequest("/health")).resolves.toEqual(body);
    expect(CONTENT_API_BASE_URL).toBe("/api/v1");
    expect(fetch).toHaveBeenCalledWith("/api/v1/health", {
      credentials: "include",
      headers: {},
    });
  });

  it("uses the configured content API origin and trims trailing slashes", async () => {
    vi.stubEnv("VITE_CONTENT_API_ORIGIN", "https://content.example.test///");
    const { CONTENT_API_BASE_URL } =
      await import("../../../src/services/api-client.js");

    expect(CONTENT_API_BASE_URL).toBe("https://content.example.test/api/v1");
  });

  it("trims a trailing slash and sends JSON headers and request options", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.example.test/api/v1/");
    fetch.mockResolvedValue({
      ok: true,
      status: 201,
      json: vi.fn().mockResolvedValue({ data: "created" }),
    });
    const { apiRequest } = await import("../../../src/services/api-client.js");
    const options = {
      method: "POST",
      body: JSON.stringify({ name: "Guest" }),
      headers: { "X-Request-Id": "request-1" },
    };

    await apiRequest("/customers", options);
    expect(fetch).toHaveBeenCalledWith(
      "https://api.example.test/api/v1/customers",
      {
        ...options,
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-Request-Id": "request-1",
        },
      },
    );
  });

  it("returns null for a no-content success response", async () => {
    fetch.mockResolvedValue({ ok: true, status: 204 });
    const { apiRequest } = await import("../../../src/services/api-client.js");

    await expect(apiRequest("/customers/1")).resolves.toBeNull();
  });

  it("uses the API error message when the response contains one", async () => {
    fetch.mockResolvedValue({
      ok: false,
      status: 403,
      json: vi.fn().mockResolvedValue({ error: { message: "Access denied" } }),
    });
    const { apiRequest } = await import("../../../src/services/api-client.js");

    await expect(apiRequest("/admin")).rejects.toThrow("Access denied");
  });

  it.each([
    ["missing message", vi.fn().mockResolvedValue({ error: {} })],
    ["invalid JSON", vi.fn().mockRejectedValue(new Error("invalid JSON"))],
  ])("uses the status fallback for %s", async (_label, json) => {
    fetch.mockResolvedValue({ ok: false, status: 502, json });
    const { apiRequest } = await import("../../../src/services/api-client.js");

    await expect(apiRequest("/health")).rejects.toThrow("Request failed (502)");
  });

  it("returns content data and forwards request options", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "/api/v1");
    vi.stubEnv("VITE_CONTENT_API_ORIGIN", "");
    fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({ data: { title: "Home" } }),
    });
    const { getContent } = await import("../../../src/services/api-client.js");
    const options = { headers: { "X-Preview": "yes" } };

    await expect(getContent("home", options)).resolves.toEqual({
      title: "Home",
    });
    expect(fetch).toHaveBeenCalledWith("/api/v1/public/content/home", {
      ...options,
      method: "GET",
      credentials: "include",
      headers: options.headers,
    });
  });

  it("uses the configured content API origin for direct content requests", async () => {
    vi.stubEnv("VITE_CONTENT_API_ORIGIN", "https://content.example.test/");
    fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({ data: { title: "Home" } }),
    });
    const { getContent } = await import("../../../src/services/api-client.js");

    await expect(getContent("home")).resolves.toEqual({ title: "Home" });

    expect(fetch).toHaveBeenCalledWith(
      "https://content.example.test/api/v1/content/home",
      expect.objectContaining({ method: "GET", credentials: "include" }),
    );
  });
});
