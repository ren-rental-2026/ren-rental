/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { render, screen, within } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { onRequestGet } from "../functions/api/v1/content/admin.js";
import { localAdminContent } from "../src/data/admin-content/admin-content-bundle.js";
import { CONTENT_API_BASE_URL } from "../src/lib/api.js";
import AdminDashboard from "../src/pages/admin/admin-dashboard.jsx";
import { getAdminContent } from "../src/services/getAdminContent.js";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("loads admin text on a direct screen entry and reuses it across navigation", async () => {
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  const data = structuredClone(localAdminContent);
  data.content.pages.dashboard.title = "Live Admin Dashboard";
  data.content.navigationItems.find(({ id }) => id === "dashboard").label =
    "Staff area";
  data.content.screens.reservation.displayText.page.createTitle =
    "Live reservation";
  data.content.screens.reservation.pricing.dailyRate = 4500;
  data.content.screens.billing.displayText.page.title = "Live bill";
  data.content.screens.vehicles.heading = "Live vehicle fleet";
  const fetch = vi
    .fn()
    .mockImplementation(async (url) =>
      url.endsWith("/content/admin")
        ? Response.json({ data })
        : Response.json({ data: [], pagination: { totalPages: 0 } }),
    );
  vi.stubGlobal("fetch", fetch);

  const { rerender } = render(<AdminDashboard activePage="billing" />);
  expect(
    await screen.findByRole("heading", { name: "Live bill" }),
  ).toBeInTheDocument();
  expect(fetch).toHaveBeenCalledExactlyOnceWith(
    `${CONTENT_API_BASE_URL}/content/admin`,
    expect.objectContaining({ method: "GET", credentials: "same-origin" }),
  );

  rerender(<AdminDashboard activePage="dashboard" />);
  expect(
    await screen.findByRole("heading", { name: "Live Admin Dashboard" }),
  ).toBeInTheDocument();
  rerender(<AdminDashboard activePage="reservations" />);
  expect(
    await screen.findByRole("heading", { name: "Live reservation" }),
  ).toBeInTheDocument();
  expect(screen.getByLabelText("Daily Rate (₹ / day)")).toHaveValue("4500");
  expect(
    within(screen.getByRole("navigation", { name: "Breadcrumb" })).getByText(
      "Staff area",
    ),
  ).toBeInTheDocument();
  rerender(<AdminDashboard activePage="dashboard" />);
  expect(
    screen.getByRole("heading", { name: "Live Admin Dashboard" }),
  ).toBeInTheDocument();

  rerender(<AdminDashboard activePage="billing" />);
  expect(
    await screen.findByRole("heading", { name: "Live bill" }),
  ).toBeInTheDocument();
  expect(
    within(screen.getByRole("navigation", { name: "Breadcrumb" })).getByText(
      "Staff area",
    ),
  ).toBeInTheDocument();
  expect(
    fetch.mock.calls.filter(([url]) => url.endsWith("/content/admin")),
  ).toHaveLength(1);

  await import("../src/pages/vehicles/vehicles");
  rerender(<AdminDashboard activePage="vehicles" />);
  expect(
    await screen.findByRole("heading", { name: "Live vehicle fleet" }),
  ).toBeInTheDocument();
  expect(
    fetch.mock.calls.filter(([url]) => url.endsWith("/content/admin")),
  ).toHaveLength(1);
});

it.each([
  (document) => (document.schemaVersion = 2),
  (document) => (document.content.shared = null),
  (document) => (document.content.screens = []),
  (document) => (document.content.navigationItems = {}),
  (document) => (document.content.navigationItems = []),
  (document) => (document.content.navigationItems[0].label = false),
  (document) =>
    (document.content.screens.reservation.pricing.dailyRate = "4500"),
])(
  "uses local development content when the API document is incompatible",
  async (change) => {
    const data = structuredClone(localAdminContent);
    change(data);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ data })));
    expect(await getAdminContent()).toBe(localAdminContent.content);
  },
);

it("uses bundled text if the API refuses access or returns an error envelope", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({}, { status: 401 }))
    .mockResolvedValueOnce(
      Response.json({
        data: localAdminContent,
        error: { message: "Unavailable" },
      }),
    );
  vi.stubGlobal("fetch", fetch);
  expect(await getAdminContent()).toEqual(localAdminContent.content);
  expect(await getAdminContent()).toEqual(localAdminContent.content);
});

it("does not use bundled content after an API failure outside local development", async () => {
  vi.stubEnv("DEV", false);
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(Response.json({}, { status: 503 })),
  );
  await expect(getAdminContent()).rejects.toThrow("Request failed (503)");
});

it("requests admin content once when React StrictMode replays the loading effect", async () => {
  const data = structuredClone(localAdminContent);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ data })));
  render(
    <StrictMode>
      <AdminDashboard activePage="dashboard" />
    </StrictMode>,
  );
  expect(
    await screen.findByRole("heading", { name: "Admin Dashboard" }),
  ).toBeInTheDocument();
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("shows a retry action after deployed admin content fails and recovers on retry", async () => {
  vi.stubEnv("DEV", false);
  const data = structuredClone(localAdminContent);
  data.content.pages.dashboard.title = "Recovered Admin Dashboard";
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({}, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ data }));
  vi.stubGlobal("fetch", fetch);

  render(
    <StrictMode>
      <AdminDashboard activePage="dashboard" />
    </StrictMode>,
  );
  expect(
    await screen.findByRole("dialog", {
      name: "We couldn’t complete that request.",
    }),
  ).toBeInTheDocument();
  screen.getByRole("button", { name: "Try again" }).click();
  expect(
    await screen.findByRole("heading", { name: "Recovered Admin Dashboard" }),
  ).toBeInTheDocument();
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("forwards only the Access assertion to the bound Worker and marks responses no-store", async () => {
  const binding = {
    fetch: vi
      .fn()
      .mockResolvedValue(Response.json({ error: "Denied" }, { status: 403 })),
  };
  const url = "https://ren-rental.pages.dev/api/v1/content/admin";
  const env = { CONTENT_API: binding };
  const unauthenticated = await onRequestGet({
    env,
    request: new Request(url),
  });
  expect(unauthenticated.status).toBe(401);
  expect(binding.fetch).not.toHaveBeenCalled();

  const request = new Request(url, {
    headers: { "Cf-Access-Jwt-Assertion": "assertion", Cookie: "unused=1" },
  });
  const response = await onRequestGet({ env, request });
  expect(response.status).toBe(403);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  const [upstream] = binding.fetch.mock.calls[0];
  expect(upstream.url).toBe(url);
  expect(upstream.headers.get("Cf-Access-Jwt-Assertion")).toBe("assertion");
  expect(upstream.headers.has("Cookie")).toBe(false);
  expect(upstream.redirect).toBe("manual");
});
