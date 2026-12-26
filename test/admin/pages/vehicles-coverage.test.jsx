import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi, afterEach } from "vitest";
import Vehicles from "../../../src/pages/admin/vehicles/Vehicles.jsx";
import { AdminContentContext } from "../../../src/pages/admin/shared/admin-content-context.js";
import { localAdminContent } from "../../../src/data/admin/content/admin-content-bundle.js";
Object.defineProperties(HTMLDialogElement.prototype, {
  showModal: {
    configurable: true,
    value() {
      this.open = true;
    },
  },
  close: {
    configurable: true,
    value() {
      this.open = false;
    },
  },
});
const vehicle = {
  id: "v1",
  make: "Renault",
  model: "Triber",
  modelYear: 2026,
  registrationNumber: "TN01",
  availability: "AVAILABLE",
  active: true,
};
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("navigates vehicle pages and restricts editing for readers", async () => {
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url) => {
      const page = Number(
        new URL(String(url), "http://localhost").searchParams.get("page"),
      );
      return Response.json({
        data: [{ ...vehicle, id: "v" + page }],
        pagination: { page, pageSize: 12, total: 13, totalPages: 2 },
        history: { counts: { ALL: 13 }, months: [] },
      });
    }),
  );
  const content = {
    ...localAdminContent.content,
    contextPreferences: { permissions: ["fleet:read"] },
  };
  render(
    <AdminContentContext.Provider value={content}>
      <Vehicles onNavigate={vi.fn()} />
    </AdminContentContext.Provider>,
  );
  await screen.findByRole("heading", { name: /Renault Triber/ });
  expect(
    screen.queryByRole("button", { name: "Add New Car" }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Next page" }));
  await screen.findByText("Page 2 / 2");
  fireEvent.click(screen.getByRole("button", { name: "Previous page" }));
  await screen.findByText("Page 1 / 2");
  fireEvent.click(screen.getByRole("button", { name: "View Details" }));
  expect(
    screen.queryByRole("button", { name: "Edit Vehicle" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Delete Vehicle" }),
  ).not.toBeInTheDocument();
});
it("filters local vehicles by availability", async () => {
  vi.stubEnv("DEV", true);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "true");
  render(<Vehicles onNavigate={vi.fn()} />);
  await screen.findByRole("heading", { name: /Renault Triber/ });
  fireEvent.click(screen.getByRole("button", { name: /On Rent/ }));
  await waitFor(() =>
    expect(
      screen.getAllByText("On Rent", { selector: "[data-availability]" })
        .length,
    ).toBeGreaterThan(0),
  );
  expect(
    screen.queryByText("Available", { selector: "[data-availability]" }),
  ).not.toBeInTheDocument();
});

it("retries a local vehicle loading failure", async () => {
  vi.stubEnv("DEV", true);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "true");
  const records = await import("../../../src/services/admin/records.js");
  const load = vi
    .spyOn(records, "getAdminVehicles")
    .mockRejectedValueOnce(new Error("Unavailable"))
    .mockResolvedValueOnce([vehicle]);
  render(<Vehicles onNavigate={vi.fn()} />);
  await screen.findByRole("button", { name: /Try again/ });
  fireEvent.click(screen.getByRole("button", { name: /Try again/ }));
  await screen.findByRole("heading", { name: /Renault Triber/ });
  load.mockRestore();
});
