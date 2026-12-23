/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../../src/App";
import { localAdminContent } from "../../../src/data/admin/content/admin-content-bundle.js";
import themeCatalog from "../../../src/data/admin/themes/themes.json";

function adminContextResponse() {
  return Response.json({
    content: localAdminContent.content,
    data: {
      theme: themeCatalog.themes.find(
        (theme) => theme.id === themeCatalog.defaultThemeId,
      ),
      defaultThemeId: themeCatalog.defaultThemeId,
    },
  });
}

describe("application routing shell", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/admin/setting");
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    window.history.replaceState({}, "", "/");
  });

  it("renders an admin route, navigates through the sidebar, and responds to browser history", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(adminContextResponse()));
    render(<App />);
    expect((await screen.findAllByText("Settings")).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("link", { name: /Reservation History/i }));
    expect(window.location.pathname).toBe("/admin/reservations");
    window.history.pushState({}, "", "/");
    fireEvent.popState(window);
    expect(screen.getAllByText("Ren Rental").length).toBeGreaterThan(0);
  });

  it("replaces a legacy reservation invoice URL and closes to billing history", async () => {
    vi.stubEnv("DEV", true);
    vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "true");
    window.history.replaceState(
      null,
      "",
      "/admin/invoices/reservation/REN-8842",
    );
    const historyBack = vi
      .spyOn(window.history, "back")
      .mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn((url) => {
        const pathname = new URL(String(url), window.location.origin).pathname;
        if (pathname.endsWith("/admin/context"))
          return Promise.resolve(adminContextResponse());
        if (pathname.endsWith("/admin/content")) {
          return Promise.resolve(Response.json({ data: localAdminContent }));
        }
        return Promise.resolve(Response.json({ data: [] }));
      }),
    );

    render(<App />);
    expect(
      await screen.findByRole(
        "dialog",
        { name: /Final Bill Preview/i },
        { timeout: 10000 },
      ),
    ).toBeVisible();
    expect(window.location.pathname).toBe("/admin/invoices/INV-ED-2026-1049");

    window.history.replaceState(
      { adminReturnTo: "/admin/invoices" },
      "",
      window.location.href,
    );
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(historyBack).toHaveBeenCalledOnce();
  });

  it("returns to billing history when a bill is opened directly", async () => {
    vi.stubEnv("DEV", true);
    vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "true");
    window.history.replaceState({}, "", "/admin/invoices/INV-ED-2026-1049");
    vi.stubGlobal(
      "fetch",
      vi.fn(() => adminContextResponse()),
    );
    render(<App />);
    expect(
      await screen.findByRole(
        "dialog",
        { name: /Final Bill Preview/i },
        { timeout: 10000 },
      ),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await screen.findByRole("heading", { name: /Billing History/i });
    expect(window.location.pathname).toBe("/admin/invoices");
  });
});
