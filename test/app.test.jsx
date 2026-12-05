/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";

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
    render(<App />);
    expect(screen.getAllByText("Settings").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("link", { name: /All Reservations/i }));
    expect(window.location.pathname).toBe("/admin/all-reservations");
    window.history.pushState({}, "", "/");
    fireEvent.popState(window);
    expect(screen.getAllByText("Ren Rental").length).toBeGreaterThan(0);
  });
});
