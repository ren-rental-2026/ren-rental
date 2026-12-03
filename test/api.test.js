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
    const body = { data: { status: "ok" } };
    fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue(body),
    });
    const { apiRequest } = await import("../src/lib/api.js");

    await expect(apiRequest("/health")).resolves.toEqual(body);
    expect(fetch).toHaveBeenCalledWith("/api/v1/health", {
      credentials: "include",
      headers: {},
    });
  });

  it("trims a trailing slash and sends JSON headers and request options", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.example.test/api/v1/");
    fetch.mockResolvedValue({
      ok: true,
      status: 201,
      json: vi.fn().mockResolvedValue({ data: "created" }),
    });
    const { apiRequest } = await import("../src/lib/api.js");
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
    const { apiRequest } = await import("../src/lib/api.js");

    await expect(apiRequest("/customers/1")).resolves.toBeNull();
  });

  it("uses the API error message when the response contains one", async () => {
    fetch.mockResolvedValue({
      ok: false,
      status: 403,
      json: vi.fn().mockResolvedValue({ error: { message: "Access denied" } }),
    });
    const { apiRequest } = await import("../src/lib/api.js");

    await expect(apiRequest("/admin")).rejects.toThrow("Access denied");
  });

  it.each([
    ["missing message", vi.fn().mockResolvedValue({ error: {} })],
    ["invalid JSON", vi.fn().mockRejectedValue(new Error("invalid JSON"))],
  ])("uses the status fallback for %s", async (_label, json) => {
    fetch.mockResolvedValue({ ok: false, status: 502, json });
    const { apiRequest } = await import("../src/lib/api.js");

    await expect(apiRequest("/health")).rejects.toThrow("Request failed (502)");
  });

  it("returns content data and forwards request options", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "/api/v1");
    fetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({ data: { title: "Home" } }),
    });
    const { getContent } = await import("../src/lib/api.js");
    const options = { headers: { "X-Preview": "yes" } };

    await expect(getContent("home", options)).resolves.toEqual({
      title: "Home",
    });
    expect(fetch).toHaveBeenCalledWith("/api/v1/content/home", {
      ...options,
      credentials: "include",
      headers: options.headers,
    });
  });
});
