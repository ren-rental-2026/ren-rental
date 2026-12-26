/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import App from "../../../src/App.jsx";
vi.mock("../../../src/pages/home/Home.jsx", () => ({
  default: ({ onAdminOpen }) => (
    <button onClick={onAdminOpen}>Open admin</button>
  ),
}));
vi.mock("../../../src/pages/admin/AdminDashboard.jsx", () => ({
  default: ({ onNavigate, onBack, onReturn }) => (
    <div>
      <button onClick={() => onNavigate("/admin/settings")}>
        Settings route
      </button>
      <button onClick={() => onNavigate("/admin/vehicles", { replace: true })}>
        Replace route
      </button>
      <button onClick={() => onNavigate("/admin/settings")}>Same route</button>
      <button onClick={() => onReturn()}>Return</button>
      <button onClick={onBack}>Back to public</button>
    </div>
  ),
}));
afterEach(() => {
  vi.useRealTimers();
  window.history.replaceState({}, "", "/");
});
it("handles unknown admin paths and public navigation", () => {
  vi.useFakeTimers();
  window.history.replaceState({}, "", "/admin/unknown");
  render(<App />);
  expect(window.location.pathname).toBe("/admin/unknown");
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Back to public site/ }));
  expect(window.location.pathname).toBe("/admin/dashboard");
  fireEvent.click(screen.getByRole("button", { name: "Back to public" }));
  expect(window.location.pathname).toBe("/");
  vi.advanceTimersByTime(1250);
  expect(
    screen.getByRole("button", { name: "Open admin" }),
  ).toBeInTheDocument();
});
it("handles same-route, replacement, history return and fallback navigation", () => {
  window.history.replaceState(null, "", "/admin/settings");
  render(<App />);
  const push = vi.spyOn(window.history, "pushState");
  const replace = vi.spyOn(window.history, "replaceState");
  const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
  fireEvent.click(screen.getByText("Same route"));
  expect(push).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Replace route"));
  expect(replace).toHaveBeenCalled();
  fireEvent.click(screen.getByText("Return"));
  expect(window.location.pathname).toBe("/admin/invoices");
  fireEvent.click(screen.getByText("Settings route"));
  fireEvent.click(screen.getByText("Return"));
  expect(back).toHaveBeenCalledOnce();
  vi.restoreAllMocks();
});

it("canonicalizes legacy paths and opens admin from the public page", () => {
  window.history.replaceState({}, "", "/admin/setting");
  const view = render(<App />);
  expect(window.location.pathname).toBe("/admin/settings");
  view.unmount();
  window.history.replaceState({}, "", "/");
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Open admin" }));
});
it.each(["/admin", "/admin/"])("opens the dashboard at %s", (path) => {
  window.history.replaceState({}, "", path);
  render(<App />);
  expect(window.location.pathname).toBe("/admin/dashboard");
});
