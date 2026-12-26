import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { expect, it, vi } from "vitest";
import CalendarDatePicker from "../../../src/components/CalendarDatePicker/CalendarDatePicker.jsx";

it("moves keyboard focus across days and months within bounds", () => {
  const onOpenChange = vi.fn();
  const onDateChange = vi.fn();
  render(
    <CalendarDatePicker
      label="Travel"
      date="2027-01-31"
      todayDate="2027-01-15"
      minDate="2027-01-10"
      maxDate="2027-02-20"
      isOpen
      portal
      onOpenChange={onOpenChange}
      onDateChange={onDateChange}
    />,
  );
  const focused = document.activeElement;
  fireEvent.keyDown(focused, { key: "ArrowRight" });
  expect(
    screen.getByRole("heading", { name: "February 2027" }),
  ).toBeInTheDocument();
  for (const key of [
    "ArrowDown",
    "ArrowUp",
    "ArrowLeft",
    "Home",
    "End",
    "Enter",
  ]) {
    fireEvent.keyDown(document.activeElement, { key });
  }
  fireEvent.keyDown(document.activeElement, { key: "Escape" });
  expect(onOpenChange).toHaveBeenCalledWith(false);
  expect(
    screen.getByRole("button", { name: "Choose travel date" }),
  ).toHaveFocus();
});

function Picker({ portal = false }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState("2027-01-15");
  return (
    <CalendarDatePicker
      label="Travel"
      date={date}
      onDateChange={setDate}
      isOpen={open}
      onOpenChange={setOpen}
      portal={portal}
      minDate="2027-01-10"
      maxDate="2027-02-20"
    />
  );
}

it("navigates months, selects and clears a date", () => {
  render(<Picker />);
  fireEvent.click(screen.getByRole("button", { name: "Choose travel date" }));
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
  fireEvent.click(screen.getByRole("button", { name: "Next month" }));
  const day = screen.getByRole("button", { name: /Friday, 15 January 2027/ });
  expect(day).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(day);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Choose travel date" }));
  fireEvent.click(screen.getByRole("button", { name: "Clear" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("positions the portal and closes on escape and outside clicks", () => {
  render(<Picker portal />);
  fireEvent.click(screen.getByRole("button", { name: "Choose travel date" }));
  expect(screen.getByRole("dialog").style.top).toBeTruthy();
  fireEvent(window, new Event("resize"));
  fireEvent(window, new Event("scroll"));
  fireEvent.keyDown(document, { key: "Escape" });
  fireEvent.click(screen.getByRole("button", { name: "Choose travel date" }));
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("selects today and honors date bounds and custom labels", () => {
  const onDateChange = vi.fn();
  const onOpenChange = vi.fn();
  const view = render(
    <CalendarDatePicker
      label="Pickup"
      date=""
      onDateChange={onDateChange}
      isOpen
      onOpenChange={onOpenChange}
      labels={{ today: "Current day" }}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Current day" }));
  expect(onDateChange).toHaveBeenCalledOnce();
  expect(onOpenChange).toHaveBeenCalledWith(false);
  view.rerender(
    <CalendarDatePicker
      label="Pickup"
      date="2027-01-15"
      onDateChange={onDateChange}
      isOpen
      onOpenChange={onOpenChange}
      labels={{ today: "Current day" }}
      minDate="2099-01-10"
      maxDate="2099-01-20"
    />,
  );
  expect(screen.getByRole("button", { name: "Current day" })).toBeDisabled();
});

it("keeps the calendar open for internal interactions and respects maximum dates", () => {
  const onOpenChange = vi.fn();
  const view = render(
    <CalendarDatePicker
      label="Pickup"
      date=""
      onDateChange={vi.fn()}
      isOpen
      onOpenChange={onOpenChange}
      portal
      maxDate="2000-01-01"
    />,
  );
  fireEvent.pointerDown(screen.getByRole("dialog"));
  fireEvent.keyDown(document, { key: "Enter" });
  expect(onOpenChange).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Today" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Choose pickup date" }));
  expect(onOpenChange).toHaveBeenCalledWith(false);
  view.unmount();
});

it("opens an empty picker at the current month", () => {
  const onOpenChange = vi.fn();
  render(
    <CalendarDatePicker
      label="Return"
      date=""
      onDateChange={vi.fn()}
      isOpen={false}
      onOpenChange={onOpenChange}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Choose return date" }));
  expect(onOpenChange).toHaveBeenCalledWith(true);
});
