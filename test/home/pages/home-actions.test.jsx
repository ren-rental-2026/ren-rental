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
  window.sessionStorage.clear();
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockImplementation((_url, options) =>
        options?.method === "POST"
          ? Promise.resolve(
              Response.json(
                { data: { emailSent: true, status: "RECEIVED" } },
                { status: 201 },
              ),
            )
          : Promise.resolve(Response.json({ data: homeContent })),
      ),
  );
  vi.spyOn(window, "open").mockReturnValue({ opener: "parent" });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  Element.prototype.scrollIntoView = vi.fn();
  vi.spyOn(console, "error").mockImplementation(() => {});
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
    "noopener,noreferrer",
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
    "noopener,noreferrer",
  );
  fireEvent.click(document.querySelector(".ed-social-btn"));
  expect(window.open).toHaveBeenCalledWith(
    "https://www.instagram.com/ren.rental",
    "_blank",
    "noopener,noreferrer",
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

it.each([
  "success",
  "blocked",
  "popup throws",
  "email fails",
  "api fails",
  "rate limited",
])("handles callback delivery: %s", async (mode) => {
  fetch.mockImplementation((_url, options) => {
    if (options?.method !== "POST")
      return Promise.resolve(Response.json({ data: homeContent }));
    if (mode === "api fails")
      return Promise.resolve(
        Response.json(
          {
            error: {
              code: "INTERNAL_SERVER_ERROR",
              message: "Callback API unavailable.",
            },
          },
          { status: 500 },
        ),
      );
    if (mode === "rate limited")
      return Promise.resolve(
        Response.json(
          {
            error: {
              code: "RATE_LIMITED",
              message: "Too many requests.",
            },
          },
          { status: 429 },
        ),
      );
    return Promise.resolve(
      Response.json(
        {
          data: {
            emailSent: mode !== "email fails",
            status: "RECEIVED",
          },
        },
        { status: 201 },
      ),
    );
  });
  if (mode === "blocked") window.open.mockReturnValue(null);
  if (mode === "popup throws")
    window.open.mockImplementation(() => {
      throw Error("blocked");
    });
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
  if (mode === "api fails") expect(text).toBe("Callback API unavailable.");
  else if (mode === "rate limited") expect(text).toBe("Too many requests.");
  else {
    expect(JSON.parse(text)).toMatchObject({
      emailSent: mode !== "email fails",
      whatsappPopupOpened: !["blocked", "popup throws"].includes(mode),
    });
    const callbackCall = fetch.mock.calls.find(
      ([, options]) => options?.method === "POST",
    );
    expect(callbackCall).toBeTruthy();
    expect(JSON.parse(callbackCall[1].body)).toMatchObject({
      mobile: "9876543210",
      travelDate: "2035-01-01",
      source: "callback",
    });
    expect(JSON.parse(callbackCall[1].body).requestId).toMatch(
      /^[0-9a-f-]{36}$/i,
    );
  }
});

it("omits optional contact details from an email request", async () => {
  render(
    <>
      <Home />
      <output data-name="" data-email="" />
    </>,
  );
  await screen.findByText("Spacious 7 Seater");
  fireEvent.click(screen.getByText("Send test request"));
  await waitFor(() =>
    expect(
      fetch.mock.calls.some(([, options]) => options?.method === "POST"),
    ).toBe(true),
  );
  const callbackCall = fetch.mock.calls.find(
    ([, options]) => options?.method === "POST",
  );
  expect(JSON.parse(callbackCall[1].body)).toMatchObject({
    name: "",
    email: "",
  });
});

it("reuses a callback request ID only for the same payload", async () => {
  fetch.mockImplementation((_url, options) => {
    if (options?.method !== "POST")
      return Promise.resolve(Response.json({ data: homeContent }));
    return Promise.resolve(
      Response.json(
        { data: { emailSent: false, status: "RECEIVED" } },
        { status: 201 },
      ),
    );
  });
  render(
    <>
      <Home />
      <output data-name="" data-email="" />
    </>,
  );
  await screen.findByText("Spacious 7 Seater");
  const output = document.querySelector("output");
  fireEvent.click(screen.getByText("Send test request"));
  await waitFor(() =>
    expect(
      fetch.mock.calls.filter(([, options]) => options?.method === "POST"),
    ).toHaveLength(1),
  );
  fireEvent.click(screen.getByText("Send test request"));
  await waitFor(() =>
    expect(
      fetch.mock.calls.filter(([, options]) => options?.method === "POST"),
    ).toHaveLength(2),
  );
  const callbackCalls = fetch.mock.calls.filter(
    ([, options]) => options?.method === "POST",
  );
  const firstRequest = JSON.parse(callbackCalls[0][1].body);
  const secondRequest = JSON.parse(callbackCalls[1][1].body);
  expect(secondRequest.requestId).toBe(firstRequest.requestId);

  output.dataset.name = "Edited Guest";
  fireEvent.click(screen.getByText("Send test request"));
  await waitFor(() =>
    expect(
      fetch.mock.calls.filter(([, options]) => options?.method === "POST"),
    ).toHaveLength(3),
  );
  const editedRequest = JSON.parse(
    fetch.mock.calls.filter(([, options]) => options?.method === "POST")[2][1]
      .body,
  );
  expect(editedRequest.requestId).not.toBe(firstRequest.requestId);
});

it.each([
  "legacy",
  "invalid",
  "blocked storage",
  "invalid response",
  "remove blocked",
])("recovers callback state: %s", async (mode) => {
  const key = "ren-rental-pending-callback";
  if (mode === "legacy")
    sessionStorage.setItem(
      key,
      JSON.stringify({
        requestId: "old-id",
        payload: JSON.stringify({
          travelDate: "2035-01-01",
          mobile: "9876543210",
          name: "Guest",
          email: "guest@example.com",
          source: "callback",
        }),
      }),
    );
  if (mode === "invalid") sessionStorage.setItem(key, "{bad");
  if (mode === "blocked storage") {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw Error("blocked");
    });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw Error("blocked");
    });
  }
  if (mode === "remove blocked")
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw Error("blocked");
    });
  if (mode === "invalid response")
    fetch.mockImplementation(async (_url, options) =>
      options?.method === "POST"
        ? Response.json({ data: {} }, { status: 201 })
        : Response.json({ data: homeContent }),
    );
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
  if (mode === "legacy") {
    const call = fetch.mock.calls.find(([, o]) => o?.method === "POST");
    expect(JSON.parse(call[1].body).requestId).toBe("old-id");
  }
  if (mode === "invalid response")
    expect(document.querySelector("output")).toHaveTextContent(
      "could not be confirmed",
    );
});

it.each(["valid", "legacy storage failure", "invalid shape"])(
  "loads %s callback metadata",
  async (mode) => {
    const key = "ren-rental-pending-callback";
    sessionStorage.setItem(
      key,
      JSON.stringify(
        mode === "valid"
          ? {
              requestId: "valid-id",
              salt: "salt",
              fingerprint: "fingerprint",
              expiresAt: Date.now() + 60000,
            }
          : mode === "legacy storage failure"
            ? { requestId: "legacy-id", payload: "old payload" }
            : { unexpected: true },
      ),
    );
    if (mode === "legacy storage failure")
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw Error("blocked");
      });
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
    const call = fetch.mock.calls.find(([, o]) => o?.method === "POST");
    expect(call).toBeTruthy();
    expect(JSON.parse(call[1].body).requestId).toMatch(/^[0-9a-f-]{36}$/i);
  },
);
