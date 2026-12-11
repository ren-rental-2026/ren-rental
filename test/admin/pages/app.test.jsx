/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../../src/App";
import { localAdminContent } from "../../../src/data/admin-content/admin-content-bundle.js";

describe("application routing shell", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/admin/setting");
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    window.history.replaceState({}, "", "/");
  });

  it("renders an admin route, navigates through the sidebar, and responds to browser history", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ data: localAdminContent })),
    );
    render(<App />);
    expect((await screen.findAllByText("Settings")).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("link", { name: /Reservations/i }));
    expect(window.location.pathname).toBe("/admin/reservations");
    window.history.pushState({}, "", "/");
    fireEvent.popState(window);
    expect(screen.getAllByText("Ren Rental").length).toBeGreaterThan(0);
  });
});
