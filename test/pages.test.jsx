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
import { afterEach, describe, expect, it, vi } from "vitest";
import AllReservations from "../src/pages/admin-records/all-reservation";
import BillingHistory from "../src/pages/admin-records/billing-history";
import Billing from "../src/pages/billing/billing";
import Reservations from "../src/pages/reservations/reservations";
import Home from "../src/pages/home/home";
import Founders from "../src/pages/home/founders";
import AdminDashboard from "../src/pages/admin/admin-dashboard";
import ConciergeWidget from "../src/components/ConciergeWidget";
import reservationData from "../src/data/all-reservation-data.json";
import billingData from "../src/data/billing-history-data.json";
import reservationDataJson from "../src/data/all-reservation-data.json";
import reservationUi from "../src/data/admin-content/all-reservation-ui.json";
import homeContent from "../src/data/home-content/home-content-bundle.js";

function mockDataFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn((url) => {
      const payload = String(url).includes("billing-history")
        ? billingData
        : reservationData;
      return Promise.resolve({ ok: true, json: async () => payload });
    }),
  );
}

describe("admin and public page flows", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("loads reservations, filters, sorts, opens preview, and navigates actions", async () => {
    mockDataFetch();
    const onNavigate = vi.fn();
    render(<AllReservations onNavigate={onNavigate} />);
    expect(
      await screen.findByRole("heading", { name: "All Reservations" }),
    ).toBeInTheDocument();
    expect(screen.getByText("1 Vehicle")).toBeInTheDocument();
    expect(screen.getByText("13")).toBeInTheDocument();
    expect(screen.getByText("Komarapalayam")).toBeInTheDocument();
    expect(screen.getByText("Currently held")).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText(/Filter by reservation/i), {
      target: { value: "REN-8842" },
    });
    expect(await screen.findByText("REN-8842")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sort reservations" }));
    fireEvent.click(screen.getByRole("option", { name: /Amount/i }));
    fireEvent.click(
      screen.getByRole("button", { name: /View reservation REN-8842/i }),
    );
    expect(await screen.findByText("Reservation Details")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: /Edit reservation REN-8842/i }),
    );
    expect(onNavigate).toHaveBeenCalledWith(
      "/admin/reservations/edit/REN-8842",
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
      vi.fn(() => Promise.resolve({ ok: true, json: async () => custom })),
    );
    render(<AllReservations onNavigate={vi.fn()} />);
    expect(await screen.findByText("Other")).toBeInTheDocument();
    expect(screen.getByText("Example")).toBeInTheDocument();
    reservationUi.ui.cards.pop();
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

  it("renders billing and reservation intake screens and exercises their primary controls", async () => {
    const reservationNavigate = vi.fn();
    const { unmount } = render(
      <Reservations onNavigate={reservationNavigate} />,
    );
    expect(
      await screen.findByRole("heading", { name: "Create Reservation" }),
    ).toBeInTheDocument();
    const previewButton = screen
      .getByText("Preview Trip Sheet")
      .closest("button");
    fireEvent.click(previewButton);
    expect(await screen.findByText("Trip Pass Preview")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Close" })[0]);
    unmount();

    render(<Billing />);
    expect(await screen.findByText(/Billing/i)).toBeInTheDocument();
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
    render(
      <AdminDashboard
        activePage="settings"
        onNavigate={onNavigate}
        onBack={onBack}
      />,
    );
    expect(screen.getAllByText("Settings").length).toBeGreaterThan(0);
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
