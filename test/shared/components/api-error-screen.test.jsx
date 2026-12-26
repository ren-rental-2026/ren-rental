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
import { afterEach, describe, expect, it, vi } from "vitest";
import ApiErrorScreen from "../../../src/components/ApiErrorScreen/ApiErrorScreen.jsx";

const apiError = {
  code: "INTERNAL_SERVER_ERROR",
  statusCode: 503,
  requestId: "request-123",
};

it("counts down rate limits and displays the pending retry state", async () => {
  vi.useFakeTimers();
  try {
    let finish;
    const retry = vi.fn(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const view = render(
      <ApiErrorScreen
        error={{ status: 429, retryAt: Date.now() + 2000 }}
        onRetry={retry}
      />,
    );
    expect(screen.getByRole("button", { name: /Try again in/ })).toBeDisabled();
    act(() => vi.advanceTimersByTime(3000));
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      screen.getByRole("button", { name: "Reconnecting…" }),
    ).toBeDisabled();
    await act(async () => finish());
    expect(retry).toHaveBeenCalledOnce();
    view.unmount();
  } finally {
    vi.useRealTimers();
  }
});

describe("API error screen", () => {
  afterEach(() => vi.restoreAllMocks());

  it("shows customer contacts, supports retry, details, close and back actions", async () => {
    let finishRetry;
    const onRetry = vi.fn(
      () => new Promise((resolve) => (finishRetry = resolve)),
    );
    const onClose = vi.fn();
    const onBack = vi.fn();
    render(
      <ApiErrorScreen
        customerFacing
        error={apiError}
        message="Check your booking before trying again."
        onBack={onBack}
        onClose={onClose}
        onRetry={onRetry}
      />,
    );

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("open");
    expect(dialog).toHaveTextContent("HTTP 503");
    expect(dialog).toHaveTextContent("Reference: request-123");
    expect(dialog).toHaveTextContent("Check your booking before trying again.");
    expect(
      screen.getByRole("link", { name: "Email Ren Rental" }),
    ).toHaveAttribute("href", "mailto:ren.rental.2026@gmail.com");
    expect(
      screen.getByRole("link", { name: "WhatsApp Ren Rental" }),
    ).toHaveAttribute("href", expect.stringMatching(/^https:\/\/wa\.me\//));
    expect(
      screen.getByRole("link", { name: "Ren Rental on Instagram" }),
    ).toHaveAttribute("href", "https://www.instagram.com/ren.rental");

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(onRetry).toHaveBeenCalledOnce());
    expect(
      screen.getByRole("button", { name: "Reconnecting…" }),
    ).toBeDisabled();
    expect(dialog).toHaveTextContent("Reconnecting…");
    fireEvent.click(screen.getByRole("button", { name: "Close error" }));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent(dialog, new Event("cancel", { bubbles: true, cancelable: true }));
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => finishRetry());
    fireEvent.click(
      screen.getByRole("button", { name: "← Back to public site" }),
    );
    expect(onBack).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Close error" }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.getByRole("status")).toHaveTextContent("Show error details");
    fireEvent.click(screen.getByRole("button", { name: "Show error details" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent(
      screen.getByRole("dialog"),
      new Event("cancel", { bubbles: true, cancelable: true }),
    );
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("shows the network fallback without optional customer or request actions", () => {
    render(<ApiErrorScreen error={new Error("network")} />);
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("We couldn’t reach the service.");
    expect(dialog).toHaveTextContent("Response unavailable");
    expect(dialog).toHaveTextContent("Check before resubmitting");
    expect(screen.queryByText(/Reference:/)).toBeNull();
    expect(
      screen.queryByRole("navigation", { name: "Contact Ren Rental" }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "← Back to public site" }),
    ).toBeNull();
  });

  it("keeps blocking errors open when the user presses Escape", () => {
    const onClose = vi.fn();
    render(<ApiErrorScreen blocking error={apiError} onClose={onClose} />);
    const dialog = screen.getByRole("dialog");
    const cancel = new Event("cancel", { bubbles: true, cancelable: true });
    fireEvent(dialog, cancel);
    expect(cancel.defaultPrevented).toBe(true);
    expect(dialog).toHaveAttribute("open");
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Close error" })).toBeNull();
  });

  it("uses showModal when the browser provides it and closes it on unmount", () => {
    const originalShowModal = HTMLDialogElement.prototype.showModal;
    const originalClose = HTMLDialogElement.prototype.close;
    const showModal = vi.fn(function () {
      this.setAttribute("open", "");
    });
    const close = vi.fn(function () {
      this.removeAttribute("open");
    });
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
      configurable: true,
      value: showModal,
    });
    Object.defineProperty(HTMLDialogElement.prototype, "close", {
      configurable: true,
      value: close,
    });

    try {
      const view = render(<ApiErrorScreen error={apiError} />);
      expect(showModal).toHaveBeenCalledOnce();
      view.unmount();
      expect(close).toHaveBeenCalledOnce();
    } finally {
      if (originalShowModal) {
        Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
          configurable: true,
          value: originalShowModal,
        });
      } else delete HTMLDialogElement.prototype.showModal;
      if (originalClose) {
        Object.defineProperty(HTMLDialogElement.prototype, "close", {
          configurable: true,
          value: originalClose,
        });
      } else delete HTMLDialogElement.prototype.close;
    }
  });

  it("renders nothing when no error exists", () => {
    const { container } = render(<ApiErrorScreen error={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
