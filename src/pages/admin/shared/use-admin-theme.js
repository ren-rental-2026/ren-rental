/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { settingsError } from "../../../utils/input-validation.js";
import { useEffect, useLayoutEffect, useState } from "react";
import {
  getAdminSettings,
  saveAdminTheme,
  saveAdminSettings,
} from "../../../services/admin/settings.js";

export function useAdminTheme(
  enabled = true,
  activePage = "settings",
  contextPreferences,
) {
  const [settings, setSettings] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [requestError, setRequestError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [savedPreferences, setSavedPreferences] = useState(null);
  const [quickCatalog, setQuickCatalog] = useState(null);

  async function loadQuickCatalog() {
    const result = await getAdminSettings();
    setQuickCatalog(result.catalog);
  }

  async function applyQuickTheme(id) {
    const catalog = quickCatalog;
    const selected = catalog?.themes.find((item) => item.id === id);
    if (!selected) throw new Error("Unknown theme.");
    await saveAdminTheme(id);
    setSavedPreferences((previous) => ({
      ...contextPreferences,
      ...previous,
      theme: { ...selected, name: selected.label },
      defaultThemeId: catalog.defaultThemeId,
    }));
  }

  useEffect(() => {
    if (!enabled || activePage !== "settings") return;
    const controller = new AbortController();
    getAdminSettings(controller.signal).then(
      (result) => {
        if (controller.signal.aborted) return;
        setSettings(result);
        setDraft(result.values);
        setSelectedId(result.values.themes.selected);
        setRequestError(false);
      },
      () => {
        if (!controller.signal.aborted) setRequestError(true);
      },
    );
    return () => controller.abort();
  }, [attempt, enabled, activePage]);

  const catalog = settings?.catalog;
  const preferences = savedPreferences ?? contextPreferences;
  const current =
    catalog?.themes.find((theme) => theme.id === selectedId) ??
    preferences?.theme;

  useLayoutEffect(() => {
    // Document-level variables include admin dialogs and pickers rendered in body portals.
    if (
      !current ||
      current.id === (catalog?.defaultThemeId ?? preferences?.defaultThemeId)
    )
      return;
    const root = document.documentElement;
    const properties = Object.entries(current.tokens).flatMap(
      ([name, value]) => [
        ["--admin-" + name, value],
        ["--color-" + name, value],
      ],
    );
    const previous = properties.map(([name]) => [
      name,
      root.style.getPropertyValue(name),
    ]);
    for (const [name, value] of properties) root.style.setProperty(name, value);
    root.dataset.adminTheme = current.mode;
    return () => {
      for (const [name, value] of previous) root.style.setProperty(name, value);
      delete root.dataset.adminTheme;
    };
  }, [current, catalog, preferences]);

  function selectTheme(id) {
    setSelectedId(id);
    setDraft((previous) => ({
      ...previous,
      themes: { ...previous.themes, selected: id },
    }));
    setSaveStatus(null);
  }

  function updateField(tab, key, value) {
    setDraft((previous) => ({
      ...previous,
      [tab]: { ...previous[tab], [key]: value },
    }));
    setSaveStatus(null);
  }

  function cancel() {
    setDraft(settings.values);
    setSelectedId(settings.values.themes.selected);
    setSaveStatus(null);
  }

  async function save() {
    const validation = settingsError(draft);
    if (validation) {
      setSaveStatus(validation);
      return;
    }
    setSaving(true);
    setSaveStatus(null);
    try {
      const values = await saveAdminSettings(draft);
      setSettings((previous) => ({ ...previous, values }));
      setDraft(values);
      setSelectedId(values.themes.selected);
      setSavedPreferences({
        ...contextPreferences,
        theme: catalog.themes.find(
          (theme) => theme.id === values.themes.selected,
        ),
        defaultThemeId: catalog.defaultThemeId,
        display: values.display,
      });
      setSaveStatus("saved");
    } catch {
      setSaveStatus("failed");
    } finally {
      setSaving(false);
    }
  }

  return {
    quickCatalog,
    loadQuickCatalog,
    applyQuickTheme,
    settings,
    preferences,
    draft,
    updateField,
    catalog,
    selectedId,
    requestError,
    saving,
    saveStatus,
    dirty: Boolean(
      settings && JSON.stringify(draft) !== JSON.stringify(settings.values),
    ),
    selectTheme,
    cancel,
    save,
    reset: () => selectTheme(catalog.defaultThemeId),
    retry: () => {
      setRequestError(false);
      setAttempt((value) => value + 1);
    },
  };
}
