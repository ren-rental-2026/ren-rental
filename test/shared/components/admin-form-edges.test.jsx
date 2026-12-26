import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import {
  DropdownField,
  DateTimeField,
} from "../../../src/pages/admin/shared/AdminFormComponents.jsx";

it("navigates dropdown options with keyboard and dismisses outside", () => {
  const change = vi.fn();
  render(
    <DropdownField
      label="Choice"
      value="a"
      onChange={change}
      options={[
        { value: "a", label: "First" },
        { value: "b", label: "Disabled", disabled: true },
        { value: "c", label: "Last" },
      ]}
    />,
  );
  const trigger = screen.getByRole("button", { name: "Choice" });
  fireEvent.keyDown(trigger, { key: "ArrowDown" });
  const first = screen.getByRole("option", { name: "First" });
  const last = screen.getByRole("option", { name: "Last" });
  fireEvent.keyDown(first, { key: "ArrowDown" });
  expect(last).toHaveFocus();
  fireEvent.keyDown(last, { key: "ArrowUp" });
  expect(first).toHaveFocus();
  fireEvent.keyDown(first, { key: "End" });
  expect(last).toHaveFocus();
  fireEvent.keyDown(last, { key: "Home" });
  fireEvent.keyDown(first, { key: "Escape" });
  expect(trigger).toHaveFocus();
  fireEvent.keyDown(trigger, { key: "Escape" });
  fireEvent.keyDown(trigger, { key: "Tab" });
  fireEvent.click(trigger);
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole("option", { name: "Last" }));
  expect(change).toHaveBeenCalledWith("c");
});

it("selects, cancels and dismisses time changes", () => {
  const change = vi.fn();
  render(
    <DateTimeField
      label="Pickup"
      date="2026-12-23"
      time="09:17"
      onDateChange={vi.fn()}
      onTimeChange={change}
    />,
  );
  const trigger = screen.getByRole("button", {
    name: /pick.*time|time.*pick/i,
  });
  fireEvent.click(trigger);
  let dialog = screen.getByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "12" }));
  fireEvent.click(within(dialog).getByRole("button", { name: "45" }));
  fireEvent.click(within(dialog).getByRole("button", { name: "PM" }));
  fireEvent.click(within(dialog).getByRole("button", { name: /done|apply/i }));
  expect(change).toHaveBeenCalledWith("12:45");
  fireEvent.click(trigger);
  dialog = screen.getByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: /cancel/i }));
  fireEvent.click(trigger);
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  fireEvent.click(trigger);
  fireEvent.pointerDown(document.body);
  fireEvent.click(trigger);
  fireEvent.click(trigger);
});

it("handles a dropdown with no enabled options", () => {
  render(
    <DropdownField
      label="Unavailable"
      value=""
      onChange={vi.fn()}
      options={[{ value: "x", label: "Disabled", disabled: true }]}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Unavailable" }));
  fireEvent.keyDown(screen.getByRole("option", { name: "Disabled" }), {
    key: "Home",
  });
  fireEvent.keyDown(screen.getByRole("option", { name: "Disabled" }), {
    key: "Tab",
  });
});
