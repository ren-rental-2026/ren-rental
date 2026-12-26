/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { render, screen, waitFor, within } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { onRequestGet } from "../../../functions/api/v1/admin/content.js";
import { localAdminContent } from "../../../src/data/admin/content/admin-content-bundle.js";
import AdminDashboard from "../../../src/pages/admin/AdminDashboard.jsx";
import {
  getAdminContent,
  getAdminContext,
} from "../../../src/services/admin/content.js";
import { getLoadingHeader } from "../../../src/pages/admin/shared/admin-loading-header.js";

it("resolves edit and missing loading headers", () => {
  const content = localAdminContent.content;
  expect(getLoadingHeader(content, "reservation-intake", true)?.header).toBe(
    content.pages.editReservation,
  );
  expect(getLoadingHeader(content, "unknown")).toBeNull();
});

it("preserves current content and fills a missing finance breadcrumb", async () => {
  const data = structuredClone(localAdminContent);
  data.content.navigation.labels.pendingQueue = "Pending Queue";
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ data })));
  expect(await getAdminContent()).toEqual(data.content);
  delete data.content.navigation.labels.pendingQueue;
  delete data.content.navigation.breadcrumbTrails.financePending;
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ data })));
  expect(
    (await getAdminContent()).navigation.breadcrumbTrails.financePending,
  ).toEqual(
    localAdminContent.content.navigation.breadcrumbTrails.financePending,
  );
});

vi.mock("../../../src/pages/admin/dashboard/dashboard-data.js", () => ({
  loadDashboard: vi.fn(() => Promise.resolve({})),
  groupDashboardHistory: (history) => history,
  dashboardChartHistory: () => [],
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
});

function contextResponse(bundle = localAdminContent) {
  return Response.json({
    content: bundle.content,
    data: {
      theme: { id: "gold", tokens: {} },
      defaultThemeId: "gold",
      display: {},
    },
  });
}

it("uses explicit local content and validates optional legacy metadata", async () => {
  vi.stubEnv("DEV", true);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_CONTENT", "true");
  expect(await getAdminContent()).toBe(localAdminContent.content);
  expect(
    (await getAdminContext()).contextPreferences.profile.name,
  ).toBeTruthy();
  vi.stubEnv("VITE_USE_MOCK_ADMIN_CONTENT", "false");
  const data = structuredClone(localAdminContent);
  delete data.content.navigation.labels;
  delete data.content.navigation.breadcrumbTrails;
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ data })));
  expect(
    (await getAdminContent()).navigation.labels.reservationHistory,
  ).toBeTruthy();
});

it("handles missing navigation while normalizing legacy content", async () => {
  vi.stubEnv("DEV", true);
  const data = structuredClone(localAdminContent);
  delete data.content.navigation;
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ data })));
  expect(
    (await getAdminContent()).navigation.labels.reservationHistory,
  ).toBeTruthy();
});

it("loads admin text on a direct screen entry and reuses it across navigation", async () => {
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  const data = structuredClone(localAdminContent);
  data.content.pages.dashboard.title = "Live Admin Dashboard";
  data.content.navigationItems.find(({ id }) => id === "dashboard").label =
    "Staff area";
  data.content.navigation.labels.admin = "Staff area";
  data.content.screens.reservation.displayText.page.createTitle =
    "Live reservation";
  data.content.pages["reservation-intake"].title = "Live reservation";
  data.content.screens.reservation.pricing.dailyRate = 4500;
  data.content.screens.billing.displayText.page.title = "Live bill";
  data.content.pages["bill-intake"].title = "Live bill";
  data.content.screens.vehicles.heading = "Live vehicle fleet";
  data.content.pages.vehicles.title = "Live vehicle fleet";
  const fetch = vi
    .fn()
    .mockImplementation(async (url) =>
      url.endsWith("/admin/context")
        ? contextResponse(data)
        : Response.json({ data: [], pagination: { totalPages: 0 } }),
    );
  vi.stubGlobal("fetch", fetch);

  const { rerender } = render(<AdminDashboard activePage="bill-intake" />);
  expect(
    await screen.findByRole(
      "heading",
      { name: "Live bill" },
      { timeout: 5000 },
    ),
  ).toBeInTheDocument();
  expect(fetch).toHaveBeenCalledWith(
    "/api/v1/admin/context",
    expect.objectContaining({ method: "GET", credentials: "include" }),
  );

  rerender(<AdminDashboard activePage="dashboard" />);
  expect(
    await screen.findByRole(
      "heading",
      { name: "Live Admin Dashboard" },
      { timeout: 5000 },
    ),
  ).toBeInTheDocument();
  rerender(<AdminDashboard activePage="reservation-intake" />);
  expect(
    await screen.findByRole("heading", { name: "Live reservation" }),
  ).toBeInTheDocument();
  await waitFor(() =>
    expect(screen.getByLabelText("Daily Rate (₹ / day)")).toHaveValue("4500"),
  );
  expect(
    within(screen.getByRole("navigation", { name: "Breadcrumb" })).getByText(
      "Staff area",
    ),
  ).toBeInTheDocument();
  rerender(<AdminDashboard activePage="dashboard" />);
  expect(
    screen.getByRole("heading", { name: "Live Admin Dashboard" }),
  ).toBeInTheDocument();

  rerender(<AdminDashboard activePage="bill-intake" />);
  await waitFor(
    () =>
      expect(
        screen.getByRole("heading", { name: "Live bill" }),
      ).toBeInTheDocument(),
    { timeout: 5000 },
  );
  expect(
    within(screen.getByRole("navigation", { name: "Breadcrumb" })).getByText(
      "Staff area",
    ),
  ).toBeInTheDocument();
  expect(
    fetch.mock.calls.filter(([url]) => url.endsWith("/admin/context")),
  ).toHaveLength(1);

  await import("../../../src/pages/admin/vehicles/Vehicles");
  rerender(<AdminDashboard activePage="vehicles" />);
  expect(
    await screen.findByRole("heading", { name: "Live vehicle fleet" }),
  ).toBeInTheDocument();
  expect(
    fetch.mock.calls.filter(([url]) => url.endsWith("/admin/context")),
  ).toHaveLength(1);
});

it("uses the Pages Function route for admin content without a direct API origin", async () => {
  vi.stubEnv("VITE_CONTENT_API_ORIGIN", "");
  vi.stubEnv("DEV", false);
  vi.resetModules();
  const { getAdminContent: getConfiguredAdminContent } =
    await import("../../../src/services/admin/content.js");
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(Response.json({ data: localAdminContent })),
  );

  await expect(getConfiguredAdminContent()).resolves.toEqual(
    localAdminContent.content,
  );

  expect(fetch).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/v1\/admin\/content$/),
    expect.objectContaining({ method: "GET", credentials: "same-origin" }),
  );
});

it("renders the Pending Queue admin route", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(contextResponse()));
  window.history.replaceState({}, "", "/admin/finance/pending");

  render(<AdminDashboard activePage="finance-pending" />);

  expect(
    await screen.findByRole(
      "heading",
      { name: "Pending Queue" },
      { timeout: 5000 },
    ),
  ).toBeVisible();
  expect(screen.getByRole("link", { name: /Pending Queue/ })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

it("repairs renamed and missing admin navigation overrides from the local schema", async () => {
  const data = structuredClone(localAdminContent);
  const financeItem = data.content.navigationItems.find(
    ({ id }) => id === "finance",
  );
  financeItem.label = "Old finance label";
  data.content.navigationItems = data.content.navigationItems.filter(
    ({ id }) => id !== "finance-pending",
  );
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(contextResponse(data)));

  const content = await getAdminContent();

  expect(content.navigationItems.find(({ id }) => id === "finance")).toEqual(
    localAdminContent.content.navigationItems.find(
      ({ id }) => id === "finance",
    ),
  );
  expect(
    content.navigationItems.find(({ id }) => id === "finance-pending"),
  ).toEqual(
    localAdminContent.content.navigationItems.find(
      ({ id }) => id === "finance-pending",
    ),
  );
});

it("upgrades legacy reservation titles and fills missing header descriptions", async () => {
  const data = structuredClone(localAdminContent);
  data.content.screens.reservationHistory.header.title = "Reservations";
  data.content.screens.reservationHistory.header.description = "";
  data.content.pages.reservations.title = "Reservations";
  delete data.content.pages.dashboard.description;
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ data })));
  const content = await getAdminContent();
  expect(content.screens.reservationHistory.header.title).toBe(
    "Reservation History",
  );
  expect(content.screens.reservationHistory.header.description).toBeTruthy();
  expect(content.pages.reservations.title).toBe("Reservation History");
  expect(content.pages.dashboard.description).toBeTruthy();
});

it("falls back to the local admin document when navigation metadata is missing", async () => {
  const data = structuredClone(localAdminContent);
  delete data.content.navigation;
  delete data.content.navigationItems;
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ data })));

  expect(await getAdminContent()).toBe(localAdminContent.content);
});

it.each([
  (document) => (document.schemaVersion = 2),
  (document) => (document.content.shared = null),
  (document) => (document.content.screens = []),
  (document) => (document.content.screens = null),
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

it("fills blank reservation and billing history descriptions from bundled content", async () => {
  vi.stubEnv("DEV", false);
  const data = structuredClone(localAdminContent);
  data.content.screens.reservationHistory.header.description = "  ";
  delete data.content.screens.billingHistory.header.description;
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ data })));

  const content = await getAdminContent();
  expect(content.screens.reservationHistory.header.description).toBe(
    localAdminContent.content.screens.reservationHistory.header.description,
  );
  expect(content.screens.billingHistory.header.description).toBe(
    localAdminContent.content.screens.billingHistory.header.description,
  );
});

it("uses bundled content when the API envelope has no content object", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(Response.json({ data: { schemaVersion: 1 } })),
  );
  expect(await getAdminContent()).toBe(localAdminContent.content);
});

it("uses bundled content when the screens collection is absent", async () => {
  const data = structuredClone(localAdminContent);
  data.content.screens = null;
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ data })));
  expect(await getAdminContent()).toBe(localAdminContent.content);
});

it("uses bundled content when the pages collection is absent", async () => {
  const data = structuredClone(localAdminContent);
  data.content.pages = null;
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ data })));

  expect(await getAdminContent()).toBe(localAdminContent.content);
});

it("fills omitted admin page fields from bundled copy", async () => {
  vi.stubEnv("DEV", true);
  const data = structuredClone(localAdminContent);
  delete data.content.pages.settings;
  for (const field of ["description", "headerStatus", "headerIcon"]) {
    data.content.pages.dashboard[field] = "";
  }
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ data })));
  const content = await getAdminContent();
  expect(content.pages.dashboard).toMatchObject({
    description: localAdminContent.content.pages.dashboard.description,
    headerStatus: localAdminContent.content.pages.dashboard.headerStatus,
    headerIcon: localAdminContent.content.pages.dashboard.headerIcon,
  });
});

it("preserves non-empty descriptions supplied by the admin content API", async () => {
  vi.stubEnv("DEV", false);
  const data = structuredClone(localAdminContent);
  data.content.screens.reservationHistory.header.description =
    "API reservation copy";
  data.content.screens.billingHistory.header.description = "API billing copy";
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ data })));

  const content = await getAdminContent();
  expect(content.screens.reservationHistory.header.description).toBe(
    "API reservation copy",
  );
  expect(content.screens.billingHistory.header.description).toBe(
    "API billing copy",
  );
});

it("accepts a finite API rate when the local content reference is nullable", async () => {
  const pricing = localAdminContent.content.screens.reservation.pricing;
  const originalRate = pricing.dailyRate;
  pricing.dailyRate = null;
  try {
    const data = structuredClone(localAdminContent);
    data.content.screens.reservation.pricing.dailyRate = 4500;
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ data })));

    const content = await getAdminContent();
    expect(content.screens.reservation.pricing.dailyRate).toBe(4500);
  } finally {
    pricing.dailyRate = originalRate;
  }
});

it("keeps an incompatible API response invalid when its screens object is absent", async () => {
  const data = structuredClone(localAdminContent);
  data.content.screens = null;
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ data })));

  expect(await getAdminContent()).toBe(localAdminContent.content);
});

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
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(contextResponse()));
  render(
    <StrictMode>
      <AdminDashboard activePage="dashboard" />
    </StrictMode>,
  );
  expect(
    await screen.findByRole("heading", { name: "Admin Dashboard" }),
  ).toBeInTheDocument();
  expect(
    fetch.mock.calls.filter(([url]) => !url.endsWith("/admin/settings")),
  ).toHaveLength(1);
});

it("shows a retry action after deployed admin content fails and recovers on retry", async () => {
  vi.stubEnv("DEV", false);
  const data = structuredClone(localAdminContent);
  data.content.pages.dashboard.title = "Recovered Admin Dashboard";
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({}, { status: 503 }))
    .mockResolvedValueOnce(contextResponse(data));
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
  expect(
    fetch.mock.calls.filter(([url]) => !url.endsWith("/admin/settings")),
  ).toHaveLength(2);
});

it("forwards only the Access assertion to the bound Worker and marks responses no-store", async () => {
  const binding = {
    fetch: vi
      .fn()
      .mockResolvedValue(Response.json({ error: "Denied" }, { status: 403 })),
  };
  const url = "https://ren-rental.pages.dev/api/v1/admin/content";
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
  expect(upstream.url).toBe(
    "https://ren-rental.pages.dev/api/v1/content/admin",
  );
  expect(upstream.headers.get("Cf-Access-Jwt-Assertion")).toBe("assertion");
  expect(upstream.headers.has("Cookie")).toBe(false);
  expect(upstream.redirect).toBe("manual");
});

it("uses the Cloudflare Access cookie when the Pages request has no assertion header", async () => {
  const binding = {
    fetch: vi
      .fn()
      .mockResolvedValue(Response.json({ data: localAdminContent })),
  };
  const response = await onRequestGet({
    env: { CONTENT_API: binding },
    request: new Request("https://ren-rental.pages.dev/api/v1/admin/content", {
      headers: {
        Cookie: "CF_AppSession=session; CF_Authorization=signed-cookie-token",
      },
    }),
  });

  expect(response.status).toBe(200);
  const [upstream] = binding.fetch.mock.calls[0];
  expect(upstream.headers.get("Cf-Access-Jwt-Assertion")).toBe(
    "signed-cookie-token",
  );
  expect(upstream.headers.has("Cookie")).toBe(false);
});
