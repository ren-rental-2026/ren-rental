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
import { afterEach, expect, it, vi } from "vitest";
import ConciergeWidget from "../../../src/pages/home/components/ConciergeWidget/ConciergeWidget.jsx";
import homeContent from "../../../src/data/home/content/home-content-bundle.js";
const callbackCopy = homeContent.content.callbackWidget;
const vehicleName = homeContent.content.hero.vehicleName;
const countryCallingCode = homeContent.content.contact.countryCallingCode;
vi.mock(
  "../../../src/components/CalendarDatePicker/CalendarDatePicker.jsx",
  () => ({
    default: ({ date, onDateChange, onOpenChange }) => (
      <>
        <input
          aria-label="Travel date"
          value={date}
          onChange={(e) => onDateChange(e.target.value)}
        />
        <button onClick={() => onOpenChange(true)}>Open date</button>
      </>
    ),
  }),
);
afterEach(() => vi.restoreAllMocks());
it("updates the countdown while waiting for a rate limit", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    fill(
      vi.fn().mockRejectedValue(
        Object.assign(new Error("limited"), {
          status: 429,
          retryAt: Date.now() + 60000,
        }),
      ),
    );
    submit();
    await act(async () => {});
    expect(screen.getByRole("button", { name: /Try again in/ })).toBeDisabled();
    act(() => vi.advanceTimersByTime(1000));
  } finally {
    vi.useRealTimers();
  }
});
function fill(onSubmit) {
  render(
    <ConciergeWidget
      carName={vehicleName}
      copy={callbackCopy}
      countryCallingCode={countryCallingCode}
      onSubmit={onSubmit}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Request a callback" }));
  fireEvent.change(screen.getByLabelText("Travel date"), {
    target: { value: "2035-01-01" },
  });
  fireEvent.change(screen.getByPlaceholderText("Mobile Number"), {
    target: { value: "9876543210" },
  });
}
const submit = () => fireEvent.submit(document.querySelector("form"));
it("honors the retry delay after a rate-limited request", async () => {
  const error = Object.assign(new Error("rate limited"), {
    status: 429,
    retryAt: Date.now() + 60000,
  });
  fill(vi.fn().mockRejectedValue(error));
  submit();
  const button = await screen.findByRole("button", { name: /Try again in/ });
  expect(button).toBeDisabled();
});
it.each([
  [true, true],
  [true, false],
  [false, true],
  [false, false],
])(
  "reports actual email=%s and WhatsApp=%s delivery",
  async (emailSent, whatsappPopupOpened) => {
    const handler = vi.fn().mockResolvedValue({
      emailSent,
      whatsappPopupOpened,
      whatsappUrl: "https://wa.me/123",
    });
    fill(handler);
    submit();
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        emailSent
          ? "Your request email was sent"
          : "Email delivery is unconfirmed",
      ),
    );
    expect(handler).toHaveBeenCalledOnce();
    expect(screen.getByRole("link", { name: "Open WhatsApp" })).toHaveAttribute(
      "href",
      "https://wa.me/123",
    );
    expect(screen.getByPlaceholderText("Mobile Number")).toBeInTheDocument();
  },
);
it.each(["EMAILJS_NOT_CONFIGURED", "network"])(
  "recovers from a synchronous submission error: %s",
  async (message) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fill(() => {
      throw Error(message);
    });
    submit();
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        message === "network" ? "couldn't process" : "not configured",
      ),
    );
    expect(
      screen.getByRole("button", { name: /Request callback now/ }),
    ).toBeEnabled();
  },
);
it("keeps a pending request open, prevents duplicate sends and resets on close", async () => {
  let resolve;
  const handler = vi.fn(
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  fill(handler);
  submit();
  fireEvent.keyDown(window, { key: "Escape" });
  submit();
  expect(handler).toHaveBeenCalledOnce();
  expect(screen.getByPlaceholderText("Mobile Number")).toBeInTheDocument();
  await act(async () => resolve(undefined));
  fireEvent.click(
    screen.getAllByRole("button", { name: /Close callback form/ })[1],
  );
  fireEvent.click(screen.getByRole("button", { name: "Request a callback" }));
  expect(screen.getByPlaceholderText("Mobile Number")).toHaveValue("");
});

it("ignores non-Escape keys while the callback form is open", () => {
  fill(vi.fn());
  fireEvent.keyDown(window, { key: "Tab" });
  expect(screen.getByPlaceholderText("Mobile Number")).toBeInTheDocument();
});
it("validates dates, mobile, name and email without sending invalid requests", () => {
  const handler = vi.fn();
  fill(handler);
  fireEvent.change(screen.getByPlaceholderText("Mobile Number"), {
    target: { value: "letters" },
  });
  expect(screen.getByPlaceholderText("Mobile Number")).toHaveValue(
    "9876543210",
  );
  fireEvent.click(screen.getByText("Additional contact details (optional)"));
  fireEvent.change(screen.getByPlaceholderText("Full name (optional)"), {
    target: { value: "@invalid" },
  });
  fireEvent.change(screen.getByPlaceholderText("Email address (optional)"), {
    target: { value: "bad" },
  });
  for (const date of ["", "2020-01-01", "2035-02-31", "2035-13-01"]) {
    fireEvent.change(screen.getByLabelText("Travel date"), {
      target: { value: date },
    });
    submit();
    expect(screen.getAllByRole("alert").length).toBeGreaterThan(0);
  }
  expect(handler).not.toHaveBeenCalled();
});
