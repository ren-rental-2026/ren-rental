/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { afterEach, expect, it, vi } from "vitest";
import {
  getAdminSettings,
  saveAdminTheme,
  saveAdminSettings,
  isValidThemeCatalog,
} from "../../../src/services/admin/settings.js";
import { apiRequest } from "../../../src/services/api-client.js";
import { isLocalMockAdminRecords } from "../../../src/services/admin/records-mode.js";
import catalog from "../../../src/data/admin/themes/themes.json";

vi.mock("../../../src/services/api-client.js", () => ({ apiRequest: vi.fn() }));
vi.mock("../../../src/services/admin/records-mode.js", () => ({
  isLocalMockAdminRecords: vi.fn(),
}));
afterEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
});

it("saves settings locally and through the API only on request", async () => {
  const values = {
    themes: { selected: "sky" },
    business: { company: "Example" },
  };
  isLocalMockAdminRecords.mockReturnValue(true);
  expect(await saveAdminSettings(values)).toEqual(values);
  expect((await getAdminSettings()).values.business.company).toBe("Example");
  isLocalMockAdminRecords.mockReturnValue(false);
  apiRequest.mockResolvedValue({ data: { values } });
  expect(await saveAdminSettings(values)).toEqual(values);
  expect(apiRequest).toHaveBeenCalledWith(
    "/admin/settings",
    expect.objectContaining({
      method: "PATCH",
      body: JSON.stringify({ settings: values }),
    }),
  );
  apiRequest.mockResolvedValue(null);
  await expect(saveAdminSettings(values)).rejects.toThrow(
    "Invalid saved settings response",
  );
});

it("returns isolated local preview data and persists only explicit saves", async () => {
  isLocalMockAdminRecords.mockReturnValue(true);
  const result = await getAdminSettings();
  expect(result.content.tabs).toHaveLength(8);
  expect(result.catalog.themes).toHaveLength(16);
  expect(result.values.themes.selected).toBe("gold");
  result.values.business.company = "Changed";
  expect((await getAdminSettings()).values.business.company).toBe("Ren Rental");
  await expect(saveAdminTheme("charcoal-emerald")).resolves.toBe(
    "charcoal-emerald",
  );
  expect((await getAdminSettings()).values.themes.selected).toBe(
    "charcoal-emerald",
  );
  await expect(saveAdminTheme("unknown")).rejects.toThrow("Unknown theme");
});

it("persists each newly imported charcoal palette", async () => {
  isLocalMockAdminRecords.mockReturnValue(true);
  const charcoalThemes = catalog.themes.filter((theme) =>
    theme.id.startsWith("charcoal-"),
  );
  expect(charcoalThemes).toHaveLength(6);
  for (const theme of charcoalThemes) {
    await expect(saveAdminTheme(theme.id)).resolves.toBe(theme.id);
    expect((await getAdminSettings()).values.themes.selected).toBe(theme.id);
  }
});

it("restores the default when a previously saved theme has been removed", async () => {
  isLocalMockAdminRecords.mockReturnValue(true);
  for (const id of ["emerald", "rose", "violet"]) {
    localStorage.setItem("ren-rental-admin-theme-v1", id);
    const result = await getAdminSettings();
    expect(result.catalog.themes.some((theme) => theme.id === id)).toBe(false);
    expect(result.values.themes.selected).toBe("gold");
    await expect(saveAdminTheme(id)).rejects.toThrow("Unknown theme");
  }
});

it("loads and validates API settings", async () => {
  const data = {
    content: { tabs: [] },
    catalog,
    values: { themes: { selected: "gold" } },
  };
  apiRequest.mockResolvedValue({ data });
  const signal = new AbortController().signal;
  expect(await getAdminSettings(signal)).toBe(data);
  expect(apiRequest).toHaveBeenCalledWith("/admin/settings", {
    method: "GET",
    expectedStatus: 200,
    signal,
  });
  for (const response of [
    null,
    { data: {} },
    { data: { content: { tabs: [] } } },
    { data: { ...data, values: {} } },
    { data: { ...data, values: { themes: { selected: "unknown" } } } },
  ]) {
    apiRequest.mockResolvedValue(response);
    await expect(getAdminSettings()).rejects.toThrow(
      "Invalid settings response",
    );
  }
});

it("validates unique theme ids and complete, safe color tokens", () => {
  expect(isValidThemeCatalog(catalog)).toBe(true);
  for (const invalid of [
    null,
    { ...catalog, schemaVersion: 2 },
    { ...catalog, themes: null },
    { ...catalog, themes: [catalog.themes[0], catalog.themes[0]] },
    { ...catalog, defaultThemeId: "unknown" },
  ]) {
    expect(isValidThemeCatalog(invalid)).toBe(false);
  }
  for (const patch of [
    { id: "invalid!" },
    { label: 1 },
    { description: 1 },
    { mode: "invalid" },
    { colors: null },
    { colors: ["bad"] },
    { tokens: null },
    { tokens: {} },
    { tokens: { ...catalog.themes[0].tokens, "bad!": "#ffffff" } },
    { tokens: { ...catalog.themes[0].tokens, primary: 1 } },
    { tokens: { ...catalog.themes[0].tokens, primary: "red" } },
  ]) {
    expect(
      isValidThemeCatalog({
        ...catalog,
        themes: [{ ...catalog.themes[0], ...patch }],
      }),
    ).toBe(false);
  }
});

it("saves a theme using the API and rejects mismatched responses", async () => {
  apiRequest.mockResolvedValue({ data: { themeId: "sky" } });
  expect(await saveAdminTheme("sky")).toBe("sky");
  expect(apiRequest).toHaveBeenCalledWith(
    "/admin/settings",
    expect.objectContaining({ method: "PATCH", body: '{"themeId":"sky"}' }),
  );
  apiRequest.mockResolvedValue({ data: { themeId: "gold" } });
  await expect(saveAdminTheme("sky")).rejects.toThrow(
    "Invalid saved theme response",
  );
});
