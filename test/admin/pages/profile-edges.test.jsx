import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import AdminProfilePopover from "../../../src/pages/admin/layout/AdminProfilePopover.jsx";

it("supports fallback profile labels and settings navigation", async () => {
  const navigate = vi.fn();
  const themeState = {
    preferences: { theme: { id: "gold", name: "Gold" } },
    loadQuickCatalog: vi.fn().mockResolvedValue(undefined),
  };
  const preferences = {
    profile: { name: "Team" },
    allowedPages: ["settings"],
    session: { startedAt: new Date(Date.now() + 3600000).toISOString() },
  };
  render(
    <AdminProfilePopover
      preferences={preferences}
      themeState={themeState}
      onNavigate={navigate}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Profile" }));
  await waitFor(() => expect(themeState.loadQuickCatalog).toHaveBeenCalled());
  fireEvent.keyDown(document, { key: "Tab" });
  fireEvent.pointerDown(screen.getByText("Team"));
  fireEvent.click(screen.getByRole("button", { name: "Settings" }));
  expect(navigate).toHaveBeenCalledWith("/admin/settings");
});

it("shows only supported themes and handles the activity link", () => {
  const navigate = vi.fn();
  const themeState = {
    catalog: { themes: [{ id: "gold", label: "Gold", colors: [] }] },
    preferences: { theme: { id: "gold" } },
  };
  render(
    <AdminProfilePopover
      preferences={{
        allowedPages: ["settings", "activity-history"],
        theme: { name: "Gold" },
      }}
      themeState={themeState}
      label="Admin"
      onNavigate={navigate}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Profile" }));
  expect(screen.getByRole("button", { name: "Gold" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  fireEvent.click(screen.getByRole("button", { name: "Activity History" }));
  expect(navigate).toHaveBeenCalledWith("/admin/activity");
});
