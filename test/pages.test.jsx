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
import AllReservations from "../src/pages/admin-records/all-reservation";
import BillingHistory from "../src/pages/admin-records/billing-history";
import Billing from "../src/pages/billing/billing";
import Reservations from "../src/pages/reservations/reservations";
import Home from "../src/pages/home/home";
import Founders from "../src/pages/home/founders";
import AdminDashboard from "../src/pages/admin/admin-dashboard";
import { AdminContentContext } from "../src/pages/admin/admin-content-context.js";
import ConciergeWidget from "../src/components/ConciergeWidget";
import reservationDataJson from "../src/data/all-reservation-data.json";
import reservationUi from "../src/data/admin-content/all-reservation-ui.json";
import homeContent from "../src/data/home-content/home-content-bundle.js";
import { localAdminContent } from "../src/data/admin-content/admin-content-bundle.js";
import { createAdminRecordsResponse } from "./adminRecordsApiMock.js";

function mockDataFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn((url) => Promise.resolve(createAdminRecordsResponse(url))),
  );
}

describe("admin and public page flows", () => {
  beforeEach(() => vi.stubEnv("DEV", false));

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("renders local reservation and invoice fixtures without making API requests", async () => {
    vi.stubEnv("DEV", true);
    vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "true");
    const fetchRecords = vi.fn();
    vi.stubGlobal("fetch", fetchRecords);

    const { unmount } = render(<AllReservations onNavigate={vi.fn()} />);
    expect(await screen.findByText("REN-8842")).toBeInTheDocument();
    unmount();

    render(<BillingHistory initialReservationId="REN-8842" />);
    expect(await screen.findAllByText("INV-ED-2026-1049")).not.toHaveLength(0);
    expect(fetchRecords).not.toHaveBeenCalled();
  });

  it("loads reservations, filters, sorts, opens preview, and navigates actions", async () => {
    mockDataFetch();
    const onNavigate = vi.fn();
    render(<AllReservations onNavigate={onNavigate} />);
    expect(
      await screen.findByRole("heading", { name: "Reservations" }),
    ).toBeInTheDocument();
    expect(screen.getByText("1 Vehicle")).toBeInTheDocument();
    expect(screen.getByText("13")).toBeInTheDocument();
    expect(screen.getByText("Komarapalayam")).toBeInTheDocument();
    expect(screen.getByText("Currently held")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "New Reservation" }));
    expect(onNavigate).toHaveBeenCalledWith("/admin/reservations");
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
      "/admin/reservations/edit/REN-8843",
    );
    expect(fetch).toHaveBeenCalledTimes(1);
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

  it("loads billing history, opens a receipt, and supports initial reservation selection", async () => {
    mockDataFetch();
    const onNavigate = vi.fn();
    render(
      <BillingHistory
        initialReservationId="REN-8842"
        onNavigate={onNavigate}
      />,
    );
    expect(
      (await screen.findAllByText("Billing History")).length,
    ).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Create Invoice" }));
    expect(onNavigate).toHaveBeenCalledWith("/admin/billing");
    expect(screen.getAllByText("INV-ED-2026-1049").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByTitle("Close Preview"));
    fireEvent.click(screen.getAllByTitle("View Invoice")[0]);
    expect(await screen.findByText("Invoice")).toBeInTheDocument();
    fireEvent.click(screen.getByTitle("Close Preview"));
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

  it("renders the public pages and concierge entry points", async () => {
    const onAdminOpen = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ data: homeContent })),
    );
    render(<Home onAdminOpen={onAdminOpen} />);
    expect(await screen.findByText("Spacious 7 Seater")).toBeInTheDocument();
    expect(screen.getAllByText("Ren Rental").length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByRole("button", { name: /Enquire/i })[0]);
    expect(screen.getByText("Ren Enquiry")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "×" }));
    render(<Founders content={homeContent.content.founders} />);
    expect(screen.getAllByText(/EXECUTIVE BOARD/i).length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByTitle("Email")[0]);
  });

  it("renders the admin shell and menu transitions", async () => {
    const onNavigate = vi.fn();
    const onBack = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ data: localAdminContent })),
    );
    render(
      <AdminDashboard
        activePage="settings"
        onNavigate={onNavigate}
        onBack={onBack}
      />,
    );
    expect((await screen.findAllByText("Settings")).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
    expect(
      screen.getAllByRole("button", { name: "Close navigation" }).length,
    ).toBe(2);
    fireEvent.click(
      screen.getAllByRole("button", { name: "Close navigation" })[1],
    );
    fireEvent.click(screen.getByRole("link", { name: /Billing History/i }));
    expect(onNavigate).toHaveBeenCalledWith("/admin/billing-history");
    fireEvent.click(screen.getByRole("link", { name: /BACK TO PUBLIC SITE/i }));
    expect(onBack).toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.getAllByText("Settings").length).toBeGreaterThan(0),
    );
  });

  it("validates and submits the callback widget", async () => {
    const onSubmit = vi.fn().mockResolvedValue({
      emailSent: true,
      whatsappPopupOpened: false,
      whatsappUrl: "https://wa.me/919876543210",
    });
    render(
      <ConciergeWidget
        carName={homeContent.content.hero.vehicleName}
        copy={homeContent.content.callbackWidget}
        countryCallingCode={homeContent.content.contact.countryCallingCode}
        onSubmit={onSubmit}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Request a callback" }));
    fireEvent.click(
      screen.getByRole("button", { name: /Request callback now/i }),
    );
    expect(screen.getAllByRole("alert").length).toBeGreaterThan(0);

    fireEvent.change(screen.getByPlaceholderText("Mobile Number"), {
      target: { value: "9876543210" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    fireEvent.click(
      screen.getByRole("button", { name: /Friday, 1 January 2027/i }),
    );
    fireEvent.click(screen.getByText("Additional contact details (optional)"));
    fireEvent.change(screen.getByPlaceholderText("Full name (optional)"), {
      target: { value: "Ren Guest" },
    });
    fireEvent.change(screen.getByPlaceholderText("Email address (optional)"), {
      target: { value: "guest@example.com" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Request callback now/i }),
    );
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        /request email was sent/i,
      ),
    );
    expect(onSubmit).toHaveBeenCalledWith({
      travelDate: "2027-01-01",
      mobile: "9876543210",
      name: "Ren Guest",
      email: "guest@example.com",
    });
    expect(screen.getByRole("link", { name: "Open WhatsApp" })).toHaveAttribute(
      "href",
      "https://wa.me/919876543210",
    );
  });
});
