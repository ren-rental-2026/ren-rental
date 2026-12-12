/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Home from "../../../src/pages/home/Home";
import homeContent from "../../../src/data/home/content/home-content-bundle.js";
import emailjs from "@emailjs/browser";

vi.mock("@emailjs/browser", () => ({ default: { send: vi.fn() } }));
// Delivery integration is tested here; real widget validation is tested separately.
vi.mock(
  "../../../src/pages/home/components/ConciergeWidget/ConciergeWidget.jsx",
  () => ({
    default: ({ onSubmit }) => (
      <button
        onClick={async () => {
          try {
            const result = await onSubmit({
              travelDate: "2035-01-01",
              mobile: "9876543210",
              name: document.querySelector("output")?.dataset.name ?? "Guest",
              email:
                document.querySelector("output")?.dataset.email ??
                "guest@example.com",
            });
            document.querySelector("output").textContent =
              JSON.stringify(result);
          } catch (error) {
            document.querySelector("output").textContent = error.message;
          }
        }}
      >
        Send test request
      </button>
    ),
  }),
);
beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(Response.json({ data: homeContent })),
  );
  vi.spyOn(window, "open").mockReturnValue({ opener: "parent" });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  Element.prototype.scrollIntoView = vi.fn();
  vi.spyOn(console, "error").mockImplementation(() => {});
  emailjs.send.mockResolvedValue({ status: 200 });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

it("waits for Home API content before opening the booking message", async () => {
  let resolveResponse;
  fetch.mockImplementation(
    () => new Promise((resolve) => (resolveResponse = resolve)),
  );
  render(<Home />);
  expect(
    screen.getByRole("status", { name: "Loading screen" }),
  ).toBeInTheDocument();
  expect(window.open).not.toHaveBeenCalled();

  await act(async () => resolveResponse(Response.json({ data: homeContent })));
  await screen.findByText("Spacious 7 Seater");
  fireEvent.click(document.querySelectorAll(".ed-social-btn")[1]);
  expect(window.open).toHaveBeenCalledWith(
    expect.stringContaining("https://wa.me/919498059432?text="),
    "_blank",
  );
});

it("navigates sections, opens contacts, downloads the brochure and handles the admin gesture", async () => {
  const admin = vi.fn();
  render(<Home onAdminOpen={admin} />);
  expect(await screen.findByText("Spacious 7 Seater")).toBeInTheDocument();
  for (const link of document.querySelectorAll(".ed-nav-link")) {
    fireEvent.click(link);
    expect(link).toHaveClass("ed-nav-link--active");
  }
  expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(4);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
    top: 0,
    bottom: 200,
  });
  fireEvent.scroll(window);
  expect(document.querySelector(".ed-nav-link")).toHaveClass(
    "ed-nav-link--active",
  );
  vi.spyOn(window, "scrollY", "get").mockReturnValue(100);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
    top: 300,
    bottom: 500,
  });
  fireEvent.scroll(window);
  expect(document.querySelector(".ed-navbar")).toHaveClass(
    "ed-navbar--scrolled",
  );
  for (let i = 0; i < 5; i++)
    fireEvent.click(document.querySelector(".ed-logo"));
  expect(admin).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole("button", { name: /Explore/i }));
  fireEvent.click(screen.getByRole("button", { name: /Brochure/i }));
  expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();
  for (const button of document.querySelectorAll(
    ".ed-btn-call,.ed-btn-whatsapp,.ed-btn-instagram[title='Instagram']",
  ))
    fireEvent.click(button);
  expect(window.open).toHaveBeenCalledWith(
    expect.stringContaining("wa.me/"),
    "_blank",
  );
  fireEvent.click(document.querySelector(".ed-social-btn"));
  expect(window.open).toHaveBeenCalledWith(
    "https://www.instagram.com/ren.rental",
    "_blank",
  );
  fireEvent.click(document.querySelectorAll(".ed-social-btn")[1]);
  fireEvent.click(document.querySelectorAll(".ed-social-btn")[2]);
  fireEvent.click(screen.getAllByRole("button", { name: /Enquire/i })[0]);
  fireEvent.click(document.querySelector(".ed-popup-content"));
  expect(screen.getByText("Ren Enquiry")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Call 9498059432/ }));
  expect(window.open).toHaveBeenCalledWith("tel:+919498059432");
  fireEvent.click(screen.getByRole("button", { name: /Chat on WhatsApp/ }));
  fireEvent.click(document.querySelector(".ed-popup-overlay"));
  expect(screen.queryByText("Ren Enquiry")).not.toBeInTheDocument();
});

it.each(["unconfigured", "success", "blocked", "popup throws", "email fails"])(
  "handles callback delivery: %s",
  async (mode) => {
    if (mode !== "unconfigured")
      for (const key of ["SERVICE_ID", "TEMPLATE_ID", "PUBLIC_KEY"])
        vi.stubEnv(`VITE_EMAILJS_${key}`, key);
    else
      for (const key of ["SERVICE_ID", "TEMPLATE_ID", "PUBLIC_KEY"])
        vi.stubEnv(`VITE_EMAILJS_${key}`, "");
    if (mode === "blocked") window.open.mockReturnValue(null);
    if (mode === "popup throws")
      window.open.mockImplementation(() => {
        throw Error("blocked");
      });
    if (mode === "email fails")
      emailjs.send.mockRejectedValue(Error("network"));
    render(
      <>
        <Home />
        <output />
      </>,
    );
    await screen.findByText("Spacious 7 Seater");
    fireEvent.click(screen.getByText("Send test request"));
    await waitFor(() =>
      expect(document.querySelector("output").textContent).not.toBe(""),
    );
    const text = document.querySelector("output").textContent;
    if (mode === "unconfigured") expect(text).toBe("EMAILJS_NOT_CONFIGURED");
    else {
      expect(JSON.parse(text)).toMatchObject({
        emailSent: mode !== "email fails",
        whatsappPopupOpened: !["blocked", "popup throws"].includes(mode),
      });
      expect(emailjs.send).toHaveBeenCalledWith(
        "SERVICE_ID",
        "TEMPLATE_ID",
        expect.objectContaining({
          customer_mobile: "9876543210",
          preferred_travel_date: "2035-01-01",
        }),
        expect.objectContaining({ publicKey: "PUBLIC_KEY" }),
      );
    }
  },
);

it("omits optional contact details from an email request", async () => {
  for (const key of ["SERVICE_ID", "TEMPLATE_ID", "PUBLIC_KEY"])
    vi.stubEnv(`VITE_EMAILJS_${key}`, key);
  render(
    <>
      <Home />
      <output data-name="" data-email="" />
    </>,
  );
  await screen.findByText("Spacious 7 Seater");
  fireEvent.click(screen.getByText("Send test request"));
  await waitFor(() => expect(emailjs.send).toHaveBeenCalled());
  expect(emailjs.send.mock.calls[0][2]).toMatchObject({
    customer_name: "Not provided",
    customer_email: "Not provided",
  });
});
