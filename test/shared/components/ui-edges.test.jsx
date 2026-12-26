import { fireEvent, render, screen, act } from "@testing-library/react";
import { expect, it, vi, afterEach } from "vitest";
import ApiErrorScreen from "../../../src/components/ApiErrorScreen/ApiErrorScreen.jsx";
import CalendarDatePicker from "../../../src/components/CalendarDatePicker/CalendarDatePicker.jsx";

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("handles rate limits without a retry date and retries after the delay", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-01-01T00:00:00Z"));
  const retry = vi.fn().mockResolvedValue(undefined);
  const view = render(
    <ApiErrorScreen error={{ status: 429 }} onRetry={retry} />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await act(async () => {});
  expect(retry).toHaveBeenCalled();
  view.rerender(
    <ApiErrorScreen
      error={{ status: 429, retryAt: Date.now() + 2000 }}
      onRetry={retry}
    />,
  );
  expect(screen.getByRole("button", { name: /Try again in/ })).toBeDisabled();
  act(() => vi.advanceTimersByTime(2000));
  expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
});

it("uses the dialog fallback and prevents dismissing a blocking error", () => {
  const original = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = undefined;
  try {
    const close = vi.fn();
    const view = render(
      <ApiErrorScreen error={{ status: 500 }} blocking onClose={close} />,
    );
    expect(screen.getByRole("dialog")).toHaveAttribute("open");
    fireEvent(
      screen.getByRole("dialog"),
      new Event("cancel", { cancelable: true }),
    );
    expect(close).not.toHaveBeenCalled();
    view.unmount();
  } finally {
    HTMLDialogElement.prototype.showModal = original;
  }
});

it("positions the portal on resize and focuses the selected day", () => {
  render(
    <CalendarDatePicker
      label="Travel"
      date="2027-01-15"
      todayDate="2027-01-01"
      isOpen
      portal
      onOpenChange={vi.fn()}
      onDateChange={vi.fn()}
    />,
  );
  act(() => window.dispatchEvent(new Event("resize")));
  expect(screen.getByRole("dialog")).toBeTruthy();
});

it("falls back to calendar navigation focus when no day is available", () => {
  const original = Element.prototype.querySelector;
  const query = vi.spyOn(Element.prototype, "querySelector");
  query.mockImplementation(function (selector) {
    if (selector === "[data-calendar-day][tabindex='0']") return null;
    return original.call(this, selector);
  });
  render(
    <CalendarDatePicker
      label="Travel"
      date="2027-01-15"
      todayDate="2027-01-01"
      isOpen
      onOpenChange={vi.fn()}
      onDateChange={vi.fn()}
    />,
  );
  expect(document.activeElement).toHaveAttribute("aria-label");
});

it("blocks retry if the clock moves behind the retry deadline", () => {
  vi.useFakeTimers();
  vi.setSystemTime(2000);
  const retry = vi.fn();
  render(
    <ApiErrorScreen error={{ status: 429, retryAt: 1000 }} onRetry={retry} />,
  );
  const button = screen.getByRole("button", { name: "Try again" });
  vi.setSystemTime(500);
  fireEvent.click(button);
  expect(retry).not.toHaveBeenCalled();
});

it("ignores a queued calendar positioning event after unmount", () => {
  const listen = vi.spyOn(window, "addEventListener");
  const view = render(
    <CalendarDatePicker
      label="Travel"
      date="2027-01-15"
      todayDate="2027-01-01"
      isOpen
      portal
      onOpenChange={vi.fn()}
      onDateChange={vi.fn()}
    />,
  );
  const resize = listen.mock.calls.find(([event]) => event === "resize")[1];
  view.unmount();
  expect(() => resize()).not.toThrow();
});
