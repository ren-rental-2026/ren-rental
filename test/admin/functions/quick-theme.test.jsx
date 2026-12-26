import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useAdminTheme } from "../../../src/pages/admin/shared/use-admin-theme.js";
import {
  getAdminSettings,
  saveAdminTheme,
} from "../../../src/services/admin/settings.js";

vi.mock("../../../src/services/admin/settings.js", () => ({
  getAdminSettings: vi.fn(),
  saveAdminTheme: vi.fn(),
  saveAdminSettings: vi.fn(),
}));

it("loads and saves quick themes and rejects unknown themes", async () => {
  const catalog = {
    defaultThemeId: "gold",
    themes: [
      { id: "gold", label: "Gold", tokens: {} },
      { id: "slate", label: "Slate", tokens: {} },
    ],
  };
  getAdminSettings.mockResolvedValue({ catalog });
  saveAdminTheme.mockResolvedValue("slate");
  const { result } = renderHook(() =>
    useAdminTheme(false, "dashboard", { theme: catalog.themes[0] }),
  );
  await act(async () => {
    await result.current.loadQuickCatalog();
  });
  await waitFor(() => expect(result.current.quickCatalog).toEqual(catalog));
  await act(async () => {
    await result.current.applyQuickTheme("slate");
  });
  expect(result.current.preferences.theme.id).toBe("slate");
  await act(async () => {
    await expect(result.current.applyQuickTheme("unknown")).rejects.toThrow(
      "Unknown theme",
    );
  });
  expect(saveAdminTheme).toHaveBeenCalledWith("slate");
});
