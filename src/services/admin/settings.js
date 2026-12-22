/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { apiRequest } from "../api-client.js";
import { isLocalMockAdminRecords } from "./records-mode.js";
import {
  PAGES_FUNCTION_ENDPOINTS,
  ADMIN_RECORDS_REQUEST_TIMEOUT_MS,
} from "../../../config/api-endpoints.js";

const MOCK_THEME_KEY = "ren-rental-admin-theme-v1";
const validColor = /^#[0-9a-f]{6}$/i;
const requiredTokens = [
  "primary",
  "primary-container",
  "primary-fixed",
  "primary-fixed-dim",
  "surface",
  "background",
  "surface-container-lowest",
  "surface-container-low",
  "surface-container",
  "surface-container-high",
  "surface-container-highest",
  "on-primary",
  "on-surface",
  "on-surface-variant",
  "outline",
  "outline-variant",
  "success",
  "danger",
  "warning",
  "info",
  "violet",
];

export function isValidThemeCatalog(catalog) {
  if (!catalog || catalog.schemaVersion !== 1 || !Array.isArray(catalog.themes))
    return false;
  const ids = new Set(catalog.themes.map((theme) => theme.id));
  return (
    ids.size === catalog.themes.length &&
    ids.has(catalog.defaultThemeId) &&
    catalog.themes.every(
      (theme) =>
        /^[a-z][a-z0-9-]*$/.test(theme.id) &&
        typeof theme.label === "string" &&
        typeof theme.description === "string" &&
        ["dark", "light"].includes(theme.mode) &&
        Array.isArray(theme.colors) &&
        theme.colors.every((value) => validColor.test(value)) &&
        theme.tokens &&
        requiredTokens.every((name) => Object.hasOwn(theme.tokens, name)) &&
        Object.entries(theme.tokens).every(
          ([name, value]) =>
            /^[a-z][a-z0-9-]*$/.test(name) &&
            typeof value === "string" &&
            validColor.test(value),
        ),
    )
  );
}

export async function getAdminSettings(signal) {
  if (isLocalMockAdminRecords()) {
    const { default: preview } =
      await import("../../pages/admin/settings/settings-preview.json");
    const { default: content } =
      await import("../../data/admin/content/settings-content.json");
    const { default: catalog } =
      await import("../../data/admin/themes/themes.json");
    const values = structuredClone(preview);
    const savedSettings = localStorage.getItem("ren-rental-admin-settings-v1");
    if (savedSettings) Object.assign(values, JSON.parse(savedSettings));
    const savedId = localStorage.getItem(MOCK_THEME_KEY);
    values.themes.selected = catalog.themes.some(
      (theme) => theme.id === savedId,
    )
      ? savedId
      : catalog.defaultThemeId;
    return {
      content: structuredClone(content.content),
      values,
      catalog: structuredClone(catalog),
    };
  }

  const response = await apiRequest(PAGES_FUNCTION_ENDPOINTS.settings, {
    method: "GET",
    expectedStatus: 200,
    signal,
  });
  const data = response?.data;
  if (
    !Array.isArray(data?.content?.tabs) ||
    !isValidThemeCatalog(data.catalog) ||
    !data.values?.themes ||
    !data.catalog.themes.some(
      (theme) => theme.id === data.values.themes.selected,
    )
  ) {
    throw new Error("Invalid settings response.");
  }
  return data;
}

export async function saveAdminTheme(themeId) {
  if (isLocalMockAdminRecords()) {
    const { default: catalog } =
      await import("../../data/admin/themes/themes.json");
    if (!catalog.themes.some((theme) => theme.id === themeId))
      throw new Error("Unknown theme.");
    localStorage.setItem(MOCK_THEME_KEY, themeId);
    return themeId;
  }
  const response = await apiRequest(PAGES_FUNCTION_ENDPOINTS.settings, {
    method: "PATCH",
    expectedStatus: 200,
    body: JSON.stringify({ themeId }),
    signal: AbortSignal.timeout(ADMIN_RECORDS_REQUEST_TIMEOUT_MS),
  });
  if (response?.data?.themeId !== themeId)
    throw new Error("Invalid saved theme response.");
  return themeId;
}

export async function saveAdminSettings(values) {
  const themeId = values.themes.selected;
  if (isLocalMockAdminRecords()) {
    await saveAdminTheme(themeId);
    localStorage.setItem(
      "ren-rental-admin-settings-v1",
      JSON.stringify(values),
    );
    return values;
  }
  const response = await apiRequest(PAGES_FUNCTION_ENDPOINTS.settings, {
    method: "PATCH",
    expectedStatus: 200,
    body: JSON.stringify({ settings: values }),
    signal: AbortSignal.timeout(ADMIN_RECORDS_REQUEST_TIMEOUT_MS),
  });
  if (!response?.data?.values?.themes)
    throw new Error("Invalid saved settings response.");
  return response.data.values;
}
