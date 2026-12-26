import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import SortPicker from "../../../src/pages/admin/shared/records/AdminRecordsSortPicker.jsx";
it("sorts with pointer and keyboard and dismisses safely", () => {
  const change = vi.fn(),
    options = [
      { value: "a", label: "First" },
      { value: "b", label: "Second" },
    ];
  const page = render(
    <SortPicker options={options} value="a" onChange={change} />,
  );
  const trigger = screen.getByRole("button", { name: "Sort reservations" });
  fireEvent.keyDown(trigger, { key: "Tab" });
  fireEvent.keyDown(trigger, { key: "ArrowDown" });
  fireEvent.pointerDown(trigger);
  const first = screen.getByRole("option", { name: "First" }),
    second = screen.getByRole("option", { name: "Second" });
  expect(first).toHaveFocus();
  fireEvent.keyDown(first, { key: "ArrowDown" });
  expect(second).toHaveFocus();
  fireEvent.keyDown(second, { key: "ArrowUp" });
  expect(first).toHaveFocus();
  fireEvent.keyDown(first, { key: "End" });
  fireEvent.keyDown(second, { key: "Home" });
  fireEvent.keyDown(screen.getByRole("listbox"), { key: "ArrowDown" });
  fireEvent.keyDown(first, { key: "Tab" });
  fireEvent.keyDown(document.body, { key: "Escape" });
  fireEvent.keyDown(first, { key: "Escape" });
  expect(trigger).toHaveFocus();
  fireEvent.keyDown(trigger, { key: "ArrowUp" });
  fireEvent.pointerDown(document.body);
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole("option", { name: "Second" }));
  expect(change).toHaveBeenCalledWith("b");
  page.rerender(
    <SortPicker options={options} value="missing" onChange={change} disabled />,
  );
  expect(trigger).toBeDisabled();
});

it("focuses the first option when the selection is unavailable", () => {
  render(
    <SortPicker
      options={[{ value: "a", label: "First" }]}
      value="missing"
      onChange={vi.fn()}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Sort reservations" }));
  expect(screen.getByRole("option", { name: "First" })).toHaveFocus();
});
