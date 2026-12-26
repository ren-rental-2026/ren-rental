import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AdminProfilePopover from "../../../src/pages/admin/layout/AdminProfilePopover.jsx";

const preferences = {
  profile: { name: "Ren Team", email: "admin@example.com" },
  session: {
    startedAt: new Date(Date.now() - 3600000).toISOString(),
    lastLoginAt: new Date().toISOString(),
  },
  allowedPages: ["settings", "activity-history"],
  theme: { id: "gold", label: "Gold" },
};
const catalog = {
  themes: [
    { id: "gold", label: "Gold", colors: ["#111111", "#ffffff"] },
    { id: "slate", label: "Slate", colors: ["#111111"] },
    { id: "unused", label: "Unused", colors: [] },
  ],
};

describe("profile popover", () => {
  it("navigates, closes and changes themes", async () => {
    const onNavigate = vi.fn();
    const themeState = {
      quickCatalog: catalog,
      applyQuickTheme: vi.fn().mockResolvedValue(undefined),
    };
    render(
      <AdminProfilePopover
        preferences={preferences}
        themeState={themeState}
        onNavigate={onNavigate}
      />,
    );
    const trigger = screen.getByRole("button", { name: "Profile" });
    fireEvent.click(trigger);
    expect(screen.getByText("Active Session")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Midnight Slate" }));
    await waitFor(() =>
      expect(themeState.applyQuickTheme).toHaveBeenCalledWith("slate"),
    );
    fireEvent.keyDown(document, { key: "Escape" });
    expect(trigger).toHaveFocus();
    fireEvent.click(trigger);
    fireEvent.pointerDown(document.body);
    expect(screen.queryByLabelText("Account and profile")).toBeNull();
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("button", { name: "Security Settings" }));
    expect(onNavigate).toHaveBeenCalledWith("/admin/settings#security");
  });
  it("handles missing data and theme failures", async () => {
    const themeState = {
      quickCatalog: catalog,
      applyQuickTheme: vi.fn().mockRejectedValue(new Error("failed")),
    };
    render(
      <AdminProfilePopover preferences={preferences} themeState={themeState} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Profile" }));
    fireEvent.click(screen.getByRole("button", { name: "Gold" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
  });
  it("handles restricted access and missing profile data", () => {
    render(<AdminProfilePopover label="Admin" preferences={{}} />);
    fireEvent.click(screen.getByRole("button", { name: "Profile" }));
    expect(screen.getByText("Admin")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Security Settings" }),
    ).toBeDisabled();
  });
  it("handles catalog loading failures", async () => {
    const themeState = {
      loadQuickCatalog: vi.fn().mockRejectedValue(new Error("failed")),
    };
    render(
      <AdminProfilePopover preferences={preferences} themeState={themeState} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Profile" }));
    await waitFor(() => expect(themeState.loadQuickCatalog).toHaveBeenCalled());
  });
});
