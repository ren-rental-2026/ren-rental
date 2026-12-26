/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import AdminSettings from "../../../src/pages/admin/settings/AdminSettings.jsx";
import {
  getAdminSettings,
  saveAdminSettings,
} from "../../../src/services/admin/settings.js";
import { AdminThemeContext } from "../../../src/pages/admin/shared/admin-theme-context.js";
import { useAdminTheme } from "../../../src/pages/admin/shared/use-admin-theme.js";
import catalog from "../../../src/data/admin/themes/themes.json";
import settingsDocument from "../../../src/data/admin/content/settings-content.json";
import values from "../../../src/pages/admin/settings/settings-preview.json";

vi.mock("../../../src/services/admin/settings.js", () => ({
  getAdminSettings: vi.fn(),
  saveAdminTheme: vi.fn(),
  saveAdminSettings: vi.fn(),
}));

const header = { title: "Settings", description: "Workspace settings" };
const content = settingsDocument.content;
function SettingsHarness({ header }) {
  const theme = useAdminTheme();
  return (
    <AdminThemeContext.Provider value={theme}>
      <AdminSettings header={header} />
    </AdminThemeContext.Provider>
  );
}
const mockSettings = (value = values) => ({
  content,
  values: { ...value, themes: value.themes ?? values.themes },
  catalog,
});

it("shows enabled switches and missing select values in the preview", async () => {
  getAdminSettings.mockResolvedValue(
    mockSettings({ notifications: { enquiry: true } }),
  );
  render(<SettingsHarness header={header} />);
  fireEvent.click(await screen.findByRole("tab", { name: "Notifications" }));
  expect(
    screen.getByRole("switch", { name: "Enquiry alerts" }),
  ).toHaveAttribute("aria-checked", "true");
  fireEvent.click(screen.getByRole("tab", { name: "Billing & Invoices" }));
  expect(screen.getAllByText("—").length).toBeGreaterThan(0);
});
afterEach(() => vi.resetAllMocks());

it("opens the security tab from the profile link", async () => {
  window.location.hash = "security";
  try {
    getAdminSettings.mockResolvedValue(mockSettings());
    render(<SettingsHarness header={header} />);
    expect(
      await screen.findByRole("tab", { name: "Security & Access" }),
    ).toHaveAttribute("aria-selected", "true");
  } finally {
    window.history.replaceState(null, "", window.location.pathname);
  }
});

it("cancels changes across tabs and restores the saved theme without a request", async () => {
  getAdminSettings.mockResolvedValue(mockSettings());
  render(<SettingsHarness header={header} />);
  const company = await screen.findByDisplayValue("Ren Rental");
  expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
  fireEvent.change(company, { target: { value: "Example Rental" } });
  fireEvent.click(screen.getByRole("tab", { name: "Themes" }));
  fireEvent.click(screen.getByRole("button", { name: "Charcoal & Emerald" }));
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(
    screen.getByRole("button", { name: "Obsidian & Gold" }),
  ).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "Save Changes" })).toBeDisabled();
  fireEvent.click(screen.getByRole("tab", { name: "Business Profile" }));
  expect(screen.getByDisplayValue("Ren Rental")).toBeInTheDocument();
  expect(saveAdminSettings).not.toHaveBeenCalled();
});

it("keeps edits across tabs until explicitly saved", async () => {
  getAdminSettings.mockResolvedValue(mockSettings());
  saveAdminSettings.mockImplementation(async (draft) => draft);
  render(<SettingsHarness header={header} />);
  const company = await screen.findByDisplayValue("Ren Rental");
  fireEvent.change(company, { target: { value: "Example Rental" } });
  fireEvent.click(screen.getByRole("tab", { name: "Display" }));
  fireEvent.click(screen.getByRole("switch", { name: "Show sidebar toggle" }));
  expect(saveAdminSettings).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
  expect(await screen.findByText("Settings saved.")).toBeInTheDocument();
  expect(saveAdminSettings).toHaveBeenCalledWith(
    expect.objectContaining({
      business: expect.objectContaining({ company: "Example Rental" }),
      display: expect.objectContaining({ showSidebarToggle: false }),
    }),
  );
});

it("updates an editable dropdown in the settings draft", async () => {
  getAdminSettings.mockResolvedValue(mockSettings());
  render(<SettingsHarness header={header} />);
  fireEvent.click(
    await screen.findByRole("tab", { name: "Billing & Invoices" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Default GST rate" }));
  fireEvent.click(screen.getByRole("option", { name: "12%" }));
  expect(
    screen.getByRole("button", { name: "Default GST rate" }),
  ).toHaveTextContent("12%");
  expect(screen.getByRole("button", { name: "Save Changes" })).toBeEnabled();
});

it("renders every settings tab and its controls", async () => {
  getAdminSettings.mockResolvedValue(mockSettings());
  const { unmount } = render(<SettingsHarness header={header} />);
  await screen.findByRole("heading", { name: "Business & Brand Profile" });
  expect(screen.getByDisplayValue("Ren Rental")).not.toHaveAttribute(
    "readonly",
  );
  for (const tab of content.tabs.slice(1)) {
    fireEvent.click(screen.getByRole("tab", { name: tab.label }));
    expect(screen.getByRole("tab", { name: tab.label })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(
      screen.getByRole("heading", { name: tab.title }),
    ).toBeInTheDocument();
    if (tab.id === "themes")
      expect(
        screen.getByRole("button", { name: catalog.themes[0].label }),
      ).toBeEnabled();
    if (tab.id === "security") {
      expect(screen.getByRole("link", { name: "Log out" })).toHaveAttribute(
        "href",
        `/cdn-cgi/access/logout?returnTo=${encodeURIComponent(window.location.origin + "/")}`,
      );
      expect(screen.queryByText("Session timeout")).not.toBeInTheDocument();
    }
    for (const field of tab.fields) {
      if (field.type === "switch") {
        const control = screen.getByRole("switch", { name: field.label });
        if (!field.disabled) {
          expect(control).toBeEnabled();
          const initial = control.getAttribute("aria-checked");
          fireEvent.click(control);
          expect(control).toHaveAttribute(
            "aria-checked",
            String(initial !== "true"),
          );
          fireEvent.click(control);
          expect(control).toHaveAttribute("aria-checked", initial);
        } else {
          expect(control).toBeDisabled();
        }
      } else if (field.type === "select") {
        fireEvent.click(screen.getByRole("button", { name: field.label }));
        expect(screen.getAllByRole("option")[0].disabled).toBe(
          Boolean(field.disabled),
        );
        fireEvent.keyDown(document, { key: "Escape" });
      }
    }
  }
  unmount();
});

it("shows loading and handles request failures", async () => {
  let reject;
  getAdminSettings.mockReturnValue(
    new Promise((_, fail) => {
      reject = fail;
    }),
  );
  render(<SettingsHarness header={header} />);
  expect(screen.getByText("Loading settings…")).toBeInTheDocument();
  reject(new Error("failed"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Settings could not be loaded.",
  );
});

it("handles missing values and ignores errors after unmount", async () => {
  getAdminSettings.mockResolvedValue(mockSettings({}));
  const view = render(<SettingsHarness header={header} />);
  await screen.findByRole("heading", { name: content.tabs[0].title });
  fireEvent.click(screen.getByRole("tab", { name: "Notifications" }));
  expect(screen.getAllByRole("switch")[0]).toHaveAttribute(
    "aria-checked",
    "false",
  );
  view.unmount();
  let reject;
  getAdminSettings.mockReturnValue(
    new Promise((_, fail) => {
      reject = fail;
    }),
  );
  const next = render(<SettingsHarness header={header} />);
  next.unmount();
  reject(new Error("aborted"));
  await waitFor(() => expect(getAdminSettings).toHaveBeenCalled());
});

it("previews without saving, restores on remount, persists a saved theme and resets", async () => {
  getAdminSettings.mockResolvedValue(mockSettings());
  saveAdminSettings.mockImplementation(async (draft) => draft);
  const view = render(<SettingsHarness header={header} />);
  fireEvent.click(await screen.findByRole("tab", { name: "Themes" }));
  expect(screen.getByRole("button", { name: "Save Changes" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Charcoal & Emerald" }));
  expect(
    document.documentElement.style.getPropertyValue("--admin-primary"),
  ).toBe(
    catalog.themes.find((theme) => theme.id === "charcoal-emerald").tokens
      .primary,
  );
  expect(screen.queryByText("Unsaved changes")).not.toBeInTheDocument();
  expect(saveAdminSettings).not.toHaveBeenCalled();
  view.unmount();
  expect(
    document.documentElement.style.getPropertyValue("--admin-primary"),
  ).toBe("");
  const next = render(<SettingsHarness header={header} />);
  fireEvent.click(await screen.findByRole("tab", { name: "Themes" }));
  expect(
    screen.getByRole("button", { name: "Obsidian & Gold" }),
  ).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: "Charcoal & Emerald" }));
  fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
  expect(await screen.findByText("Settings saved.")).toBeInTheDocument();
  expect(saveAdminSettings).toHaveBeenCalledWith(
    expect.objectContaining({
      themes: expect.objectContaining({ selected: "charcoal-emerald" }),
    }),
  );
  expect(screen.getByRole("button", { name: "Save Changes" })).toBeDisabled();
  next.unmount();
  getAdminSettings.mockResolvedValue(
    mockSettings({
      ...values,
      themes: { ...values.themes, selected: "charcoal-emerald" },
    }),
  );
  render(<SettingsHarness header={header} />);
  fireEvent.click(await screen.findByRole("tab", { name: "Themes" }));
  expect(
    screen.getByRole("button", { name: "Charcoal & Emerald" }),
  ).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: "Reset Theme" }));
  expect(
    document.documentElement.style.getPropertyValue("--admin-primary"),
  ).toBe("");
  saveAdminSettings.mockRejectedValue(new Error("failed"));
  fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Could not save settings",
  );
  expect(screen.getByRole("button", { name: "Save Changes" })).toBeEnabled();
});

it("retries a failed settings request", async () => {
  getAdminSettings
    .mockRejectedValueOnce(new Error("failed"))
    .mockResolvedValue(mockSettings());
  render(<SettingsHarness header={header} />);
  fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
  expect(
    await screen.findByRole("tab", { name: "Themes" }),
  ).toBeInTheDocument();
});

it("ignores a settings response after unmounting", async () => {
  let resolve;
  getAdminSettings.mockImplementation(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  const view = render(<SettingsHarness header={header} />);
  view.unmount();
  await act(async () => {
    resolve(mockSettings());
  });
});

it("rejects unsafe settings input before saving", async () => {
  getAdminSettings.mockResolvedValue(mockSettings());
  render(<SettingsHarness header={header} />);
  fireEvent.change(await screen.findByDisplayValue("Ren Rental"), {
    target: { value: "<script>" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("HTML");
  expect(saveAdminSettings).not.toHaveBeenCalled();
});

it("supports keyboard navigation across settings tabs", async () => {
  getAdminSettings.mockResolvedValue(mockSettings());
  render(<SettingsHarness header={header} />);
  const first = await screen.findByRole("tab", { name: "Business Profile" });
  fireEvent.keyDown(first, { key: "ArrowLeft" });
  const last = screen.getByRole("tab", { name: "Display" });
  expect(last).toHaveAttribute("aria-selected", "true");
  fireEvent.keyDown(last, { key: "ArrowRight" });
  expect(first).toHaveAttribute("aria-selected", "true");
  fireEvent.keyDown(first, { key: "End" });
  fireEvent.keyDown(last, { key: "Home" });
  fireEvent.keyDown(first, { key: "Tab" });
  fireEvent.keyDown(screen.getByRole("tablist"), { key: "ArrowRight" });
  expect(first).toHaveAttribute("aria-selected", "true");
});

it("offers retry when settings fail to load", async () => {
  getAdminSettings
    .mockRejectedValueOnce(new Error("Unavailable"))
    .mockResolvedValue(mockSettings());
  render(<SettingsHarness header={header} />);
  fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
  expect(
    await screen.findByRole("heading", { name: "Business & Brand Profile" }),
  ).toBeVisible();
});
