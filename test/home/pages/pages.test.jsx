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
import ConciergeWidget from "../../../src/pages/home/components/ConciergeWidget/ConciergeWidget.jsx";
import Founders from "../../../src/pages/home/components/FoundersSection/FoundersSection";
import Home from "../../../src/pages/home/Home";
import homeContent from "../../../src/data/home/content/home-content-bundle.js";

describe("public home pages", () => {
  beforeEach(() => vi.stubEnv("DEV", false));

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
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
