import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { localAdminContent } from "../../../src/data/admin/content/admin-content-bundle.js";
import AdminDashboard from "../../../src/pages/admin/AdminDashboard.jsx";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

it("redirects a restricted dashboard to the first permitted screen", async () => {
  vi.stubEnv("VITE_USE_MOCK_ADMIN_CONTENT", "false");
  const content = structuredClone(localAdminContent.content);
  const navigate = vi.fn();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({
        content,
        data: { allowedPages: ["vehicles"], theme: { id: "gold", tokens: {} } },
      }),
    ),
  );
  render(<AdminDashboard activePage="dashboard" onNavigate={navigate} />);
  await waitFor(() =>
    expect(navigate).toHaveBeenCalledWith("/admin/vehicles", { replace: true }),
  );
  expect(screen.getByRole("dialog")).toBeInTheDocument();
});

it("ignores a rejected context after unmount", async () => {
  vi.stubEnv("VITE_USE_MOCK_ADMIN_CONTENT", "false");
  let reject;
  const pending = new Promise((_resolve, fail) => {
    reject = fail;
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(() => pending),
  );
  const view = render(<AdminDashboard activePage="dashboard" />);
  view.unmount();
  await act(async () => {
    reject(Error("offline"));
    await pending.catch(() => {});
  });
});

it("handles context failure and retries", async () => {
  vi.stubEnv("VITE_USE_MOCK_ADMIN_CONTENT", "false");
  const fetch = vi
    .fn()
    .mockRejectedValueOnce(Error("offline"))
    .mockImplementation(async () =>
      Response.json({
        content: localAdminContent.content,
        data: { theme: { id: "gold", tokens: {} } },
      }),
    );
  vi.stubGlobal("fetch", fetch);
  render(<AdminDashboard activePage="dashboard" onNavigate={vi.fn()} />);
  fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
  await screen.findByRole("button", { name: "Open navigation" });
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("handles a restricted dashboard without a navigation callback", async () => {
  vi.stubEnv("VITE_USE_MOCK_ADMIN_CONTENT", "false");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({
        content: localAdminContent.content,
        data: { allowedPages: ["vehicles"], theme: { id: "gold", tokens: {} } },
      }),
    ),
  );
  render(<AdminDashboard activePage="dashboard" />);
  expect(await screen.findByRole("dialog")).toBeInTheDocument();
});

it("switches sections and restores the sidebar", async () => {
  vi.stubEnv("VITE_USE_MOCK_ADMIN_CONTENT", "false");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({
        content: localAdminContent.content,
        data: { theme: { id: "gold", tokens: {} } },
      }),
    ),
  );
  const view = render(
    <AdminDashboard activePage="dashboard" onNavigate={vi.fn()} />,
  );
  await screen.findByRole("button", { name: "Open navigation" });
  fireEvent.click(screen.getByRole("button", { name: /hide sidebar/i }));
  fireEvent.click(screen.getByRole("button", { name: "Show sidebar" }));
  view.rerender(<AdminDashboard activePage="vehicles" onNavigate={vi.fn()} />);
  await waitFor(
    () => expect(document.querySelector(".admin-content-loading")).toBeNull(),
    { timeout: 5000 },
  );
  view.unmount();
});

it("closes the menu from its backdrop and returns to the public site", async () => {
  vi.stubEnv("VITE_USE_MOCK_ADMIN_CONTENT", "false");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({
        content: localAdminContent.content,
        data: { theme: { id: "gold", tokens: {} } },
      }),
    ),
  );
  const onBack = vi.fn();
  render(
    <AdminDashboard
      activePage="dashboard"
      onBack={onBack}
      onNavigate={vi.fn()}
    />,
  );
  await screen.findByRole("button", { name: "Open navigation" });
  fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
  fireEvent.click(document.querySelector(".admin-menu-backdrop"));
  fireEvent.click(screen.getByRole("link", { name: /Back to public site/i }));
  expect(onBack).toHaveBeenCalledOnce();
  await waitFor(
    () =>
      expect(document.querySelector(".billing-page")).not.toHaveAttribute(
        "inert",
      ),
    { timeout: 5000 },
  );
});
