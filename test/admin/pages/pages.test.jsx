/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AllReservations from "../../../src/pages/admin/reservations/Reservations";
import BillingHistory from "../../../src/pages/admin/billing/BillingHistory";
import Billing from "../../../src/pages/admin/billing/BillIntake";
import Reservations from "../../../src/pages/admin/reservations/ReservationIntake";
import AdminDashboard from "../../../src/pages/admin/AdminDashboard";
import { AdminContentContext } from "../../../src/pages/admin/shared/admin-content-context.js";
import reservationDataJson from "../../../src/data/admin/fixtures/reservation-details.json";
import reservationUi from "../../../src/data/admin/content/reservation-history-content.json";
import { localAdminContent } from "../../../src/data/admin/content/admin-content-bundle.js";
import settingsContent from "../../../src/data/admin/content/settings-content.json";
import themeCatalog from "../../../src/data/admin/themes/themes.json";
import settingsValues from "../../../src/pages/admin/settings/settings-preview.json";
import { createAdminRecordsResponse } from "../helpers/admin-records-api-mock.js";

function mockDataFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn((url) => Promise.resolve(createAdminRecordsResponse(url))),
  );
}

describe("admin page flows", () => {
  it("finishes the loading transition after switching pages", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url) =>
        url.endsWith("/admin/context")
          ? Response.json({
              content: localAdminContent.content,
              data: {
                theme: themeCatalog.themes[0],
                defaultThemeId: themeCatalog.defaultThemeId,
                display: settingsValues.display,
              },
            })
          : Response.json({
              data: {
                content: settingsContent.content,
                catalog: themeCatalog,
                values: settingsValues,
              },
            }),
      ),
    );
    const { rerender } = render(<AdminDashboard activePage="settings" />);
    await screen.findAllByText("Settings");
    rerender(<AdminDashboard activePage="dashboard" />);
    await waitFor(
      () => expect(document.querySelector(".admin-content-loading")).toBeNull(),
      { timeout: 4000 },
    );
  });

  beforeEach(() => vi.stubEnv("DEV", false));

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("renders local reservation and invoice lists without API requests", async () => {
    vi.stubEnv("DEV", true);
    vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "true");
    const fetchRecords = vi.fn();
    vi.stubGlobal("fetch", fetchRecords);

    const { unmount } = render(<AllReservations onNavigate={vi.fn()} />);
    expect(await screen.findByText("REN-8842")).toBeInTheDocument();
    unmount();

    render(<BillingHistory onNavigate={vi.fn()} />);
    expect(await screen.findAllByText("INV-ED-2026-1049")).not.toHaveLength(0);
    expect(fetchRecords).not.toHaveBeenCalled();
  });

  it("loads reservations, filters, sorts, opens preview, and navigates actions", async () => {
    mockDataFetch();
    const onNavigate = vi.fn();
    render(<AllReservations onNavigate={onNavigate} />);
    expect(
      await screen.findByRole("heading", { name: "Reservation History" }),
    ).toBeInTheDocument();
    expect(screen.getByText("1 Vehicle")).toBeInTheDocument();
    expect(screen.getByText("13")).toBeInTheDocument();
    expect(screen.getByText("Komarapalayam")).toBeInTheDocument();
    expect(screen.getByText("Currently held")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "New Reservation" }));
    expect(onNavigate).toHaveBeenCalledWith("/admin/reservations/new");
    fireEvent.change(screen.getByPlaceholderText(/Filter by reservation/i), {
      target: { value: "REN-8843" },
    });
    expect(await screen.findByText("REN-8843")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sort reservations" }));
    fireEvent.click(screen.getByRole("option", { name: /Amount/i }));
    fireEvent.click(
      screen.getByRole("button", { name: /View reservation REN-8843/i }),
    );
    expect(await screen.findByText("Trip Pass Preview")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: /Edit reservation REN-8843/i }),
    );
    expect(onNavigate).toHaveBeenCalledWith(
      "/admin/reservations/db-REN-8843/edit",
    );
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("/reservations"),
      expect.anything(),
    );
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("/reservations/db-REN-8843"),
      expect.anything(),
    );
  });

  it("keeps unknown summary card configuration unchanged", async () => {
    mockDataFetch();
    const custom = structuredClone(reservationDataJson);
    custom.reservations.forEach((row) => {
      row.status = "COMPLETED";
    });
    reservationUi.ui.cards.push({
      key: "futureCard",
      label: "Other",
      value: "Example",
      icon: "info",
      left: "Note",
      right: "Detail",
    });
    vi.stubGlobal(
      "fetch",
      vi.fn((url) =>
        Promise.resolve(
          createAdminRecordsResponse(url, {
            reservations: custom.reservations,
          }),
        ),
      ),
    );
    render(<AllReservations onNavigate={vi.fn()} />);
    expect(await screen.findByText("Other")).toBeInTheDocument();
    expect(screen.getByText("Example")).toBeInTheDocument();
    reservationUi.ui.cards.pop();
  });

  it("uses the API-provided vehicle display name", async () => {
    const fetchRecords = vi.fn(async (url) => {
      const response = createAdminRecordsResponse(url);
      const payload = await response.json();
      payload.data[0].vehicle.name = "API Vehicle Name";
      payload.data[0].vehicleName = "API Vehicle Name";
      return { ...response, json: async () => payload };
    });
    vi.stubGlobal("fetch", fetchRecords);

    render(<AllReservations onNavigate={vi.fn()} />);

    expect(await screen.findAllByText("API Vehicle Name")).not.toHaveLength(0);
  });

  it("loads billing history and routes invoice viewing to the shared bill page", async () => {
    mockDataFetch();
    const onNavigate = vi.fn();
    render(<BillingHistory onNavigate={onNavigate} />);
    expect(
      (await screen.findAllByText("Billing History")).length,
    ).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Create Invoice" }));
    expect(onNavigate).toHaveBeenCalledWith("/admin/invoices/new");
    expect(screen.getAllByText("INV-ED-2026-1049").length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByTitle("View Invoice")[0]);
    expect(onNavigate).toHaveBeenLastCalledWith(
      "/admin/invoices/INV-ED-2026-1049",
    );
    const monthButton = screen.getByRole("button", {
      name: /Choose billing period/i,
    });
    fireEvent.click(monthButton);
    expect(
      screen.getByRole("dialog", { name: /billing period month picker/i }),
    ).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("preserves additional billing summary cards from admin content", async () => {
    mockDataFetch();
    const adminContent = structuredClone(localAdminContent.content);
    adminContent.screens.billingHistory.cards.push({
      label: "Future metric",
      value: "Configured",
      icon: "info",
      left: "Additional detail",
      right: "Available",
    });

    render(
      <AdminContentContext.Provider value={adminContent}>
        <BillingHistory onNavigate={vi.fn()} />
      </AdminContentContext.Provider>,
    );

    expect(await screen.findByText("Future metric")).toBeInTheDocument();
    expect(screen.getByText("Configured")).toBeInTheDocument();
  });

  it("shows a zero paid percentage when the invoice API returns no records", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url) =>
        Promise.resolve(createAdminRecordsResponse(url, { invoices: [] })),
      ),
    );

    render(<BillingHistory onNavigate={vi.fn()} />);

    expect(await screen.findByText("0.0% paid")).toBeInTheDocument();
  });

  it("renders billing and reservation intake screens and exercises their primary controls", async () => {
    const reservationNavigate = vi.fn();
    const { unmount } = render(
      <Reservations onNavigate={reservationNavigate} />,
    );
    expect(
      await screen.findByRole("heading", { name: "Create Reservation" }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Reservation Created By" }),
    );
    expect(
      screen.getByRole("option", { name: "Sathis Kumar Chandran · 9432" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("option", { name: "Ajith S · 4648" }));
    fireEvent.click(screen.getByRole("button", { name: "Referred By" }));
    expect(
      screen.getByRole("option", { name: "Booked from web" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("option", { name: "Pavish · 8981" }));
    const previewButton = screen
      .getByText("Preview Trip Sheet")
      .closest("button");
    fireEvent.click(previewButton);
    expect(await screen.findByText("Trip Pass Preview")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Close" })[0]);
    unmount();

    render(<Billing />);
    expect(
      await screen.findByRole("heading", { name: "Generate Final Bill" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Bill Created By" }));
    expect(
      screen.getByRole("option", { name: "Gopikannan G · 1901" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("option", { name: "Boopathy K · 6826" }));
    fireEvent.click(screen.getByRole("button", { name: "Referred By" }));
    expect(
      screen.getByRole("option", { name: "Booked from web" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("option", { name: "Booked from web" }));
  });

  it("renders the admin shell and menu transitions", async () => {
    const onNavigate = vi.fn();
    const onBack = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url) =>
        Response.json({
          ...(url.endsWith("/admin/context") && {
            content: localAdminContent.content,
            data: {
              theme: themeCatalog.themes[0],
              defaultThemeId: themeCatalog.defaultThemeId,
              display: settingsValues.display,
            },
          }),
          ...(!url.endsWith("/admin/context") && {
            data: url.endsWith("/admin/settings")
              ? {
                  content: settingsContent.content,
                  catalog: themeCatalog,
                  values: settingsValues,
                }
              : localAdminContent,
          }),
        }),
      ),
    );
    render(
      <AdminDashboard
        activePage="settings"
        onNavigate={onNavigate}
        onBack={onBack}
      />,
    );
    expect((await screen.findAllByText("Settings")).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Hide sidebar" }));
    fireEvent.click(screen.getByRole("button", { name: "Show sidebar" }));
    fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
    expect(
      screen.getAllByRole("button", { name: "Close navigation" }).length,
    ).toBe(2);
    fireEvent.click(
      screen.getAllByRole("button", { name: "Close navigation" })[1],
    );
    fireEvent.click(screen.getByRole("link", { name: /Billing History/i }));
    expect(onNavigate).toHaveBeenCalledWith("/admin/invoices");
    fireEvent.click(screen.getByRole("link", { name: /BACK TO PUBLIC SITE/i }));
    expect(onBack).toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.getAllByText("Settings").length).toBeGreaterThan(0),
    );
  });
});
