/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { localAdminContent } from "../../../src/data/admin/content/admin-content-bundle.js";
import {
  getAdminContext,
  getAdminContent,
} from "../../../src/services/admin/content.js";
import {
  clearPageContent,
  usePageContent,
} from "../../../src/pages/admin/shared/admin-page-content.js";
import { apiRequest } from "../../../src/services/api-client.js";
import AdminDashboard from "../../../src/pages/admin/AdminDashboard.jsx";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  clearPageContent();
});

it("loads shared context and publishes page labels with the page response", async () => {
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        content: localAdminContent.content,
        data: { theme: { id: "gold" } },
      }),
    )
    .mockResolvedValueOnce(
      Response.json({
        content: { screens: { dashboard: { heading: "Live" } } },
        data: {},
      }),
    )
    .mockResolvedValueOnce(
      Response.json({
        content: { pages: { reservations: { title: "Bookings" } } },
        data: [],
      }),
    );
  vi.stubGlobal("fetch", fetch);
  const context = await getAdminContext();
  expect(context.contextPreferences.theme.id).toBe("gold");
  function Probe() {
    const pages = usePageContent();
    return (
      <div>
        {pages.screens?.dashboard?.heading} {pages.pages?.reservations?.title}
      </div>
    );
  }
  render(<Probe />);
  await apiRequest("/admin/dashboard");
  await apiRequest("/admin/reservations");
  await waitFor(() =>
    expect(screen.getByText("Live Bookings")).toBeInTheDocument(),
  );
  expect(fetch).toHaveBeenCalledTimes(3);
});

it("rejects an invalid context response", async () => {
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(Response.json({ content: {} })),
  );
  await expect(getAdminContext()).rejects.toThrow(
    "Invalid admin context response",
  );
});

it("normalizes legacy navigation labels in the legacy content endpoint", async () => {
  const bundle = structuredClone(localAdminContent);
  bundle.content.navigationItems.find(
    (item) => item.id === "all-reservations",
  ).label = "Old label";
  bundle.content.navigationItems = bundle.content.navigationItems.filter(
    (item) => item.id !== "billing-history",
  );
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(Response.json({ data: bundle })),
  );
  expect(
    (await getAdminContent()).navigationItems.find(
      (item) => item.id === "all-reservations",
    ).label,
  ).not.toBe("Old label");
});

it("retries failed form content and applies vehicle content from the API", async () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  const content = structuredClone(localAdminContent.content);
  let attempts = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url) => {
      if (url.endsWith("/admin/context"))
        return Response.json({
          content,
          data: { theme: { id: "gold", tokens: {} }, display: {} },
        });
      if (url.endsWith("/admin/forms/reservation")) {
        attempts++;
        return attempts === 1
          ? Response.json(
              { error: { message: "Unavailable" } },
              { status: 500 },
            )
          : Response.json({
              content: { vehicles: content.vehicles, screens: content.screens },
              data: {},
            });
      }
      return Response.json({ data: [], pagination: { totalPages: 0 } });
    }),
  );
  const { rerender } = render(
    <AdminDashboard activePage="reservation-intake" />,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
  await screen.findByRole(
    "heading",
    {
      name: content.screens.reservation.displayText.page.createTitle,
    },
    { timeout: 10000 },
  );
  expect(attempts).toBe(2);
  rerender(<AdminDashboard activePage="dashboard" />);
});

it.each(["resolve", "reject"])(
  "ignores a form request that %s after leaving",
  async (outcome) => {
    vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
    let finish;
    let started = false;
    const pending = new Promise((resolve, reject) => {
      finish =
        outcome === "resolve"
          ? () => resolve(Response.json({ data: {} }))
          : () => reject(new Error("Aborted"));
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url) => {
        if (url.endsWith("/admin/context"))
          return Response.json({
            content: localAdminContent.content,
            data: { theme: { id: "gold", tokens: {} }, display: {} },
          });
        if (url.endsWith("/admin/forms/reservation")) {
          started = true;
          return pending;
        }
        return Response.json({ data: [] });
      }),
    );
    const { unmount } = render(
      <AdminDashboard activePage="reservation-intake" />,
    );
    await waitFor(() => expect(started).toBe(true));
    unmount();
    finish();
    await pending.catch(() => {});
  },
);
