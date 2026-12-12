/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import Calendar from "../../../src/components/CalendarDatePicker/CalendarDatePicker.jsx";
import { DateTimeField } from "../../../src/pages/admin/shared/AdminFormComponents";
import Month from "../../../src/pages/admin/shared/records/AdminRecordsMonthPicker";
import Sort from "../../../src/pages/admin/shared/records/AdminRecordsSortPicker";
import { AdminRecordsTable } from "../../../src/pages/admin/shared/records/AdminRecordsComponents";
afterEach(() => vi.restoreAllMocks());
const click = (name) => fireEvent.click(screen.getByRole("button", { name }));
it("opens the calendar at the selected date, navigates back and chooses today", () => {
  const onOpenChange = vi.fn(),
    onDateChange = vi.fn();
  const props = { label: "Pickup", onOpenChange, onDateChange };
  const { rerender } = render(
    <Calendar {...props} date="2035-01-01" isOpen={false} />,
  );
  click(/Choose pickup/);
  expect(onOpenChange).toHaveBeenLastCalledWith(true);
  rerender(<Calendar {...props} date="2035-01-01" isOpen />);
  click("Previous month");
  expect(screen.getByText("December 2034")).toBeInTheDocument();
  fireEvent.pointerDown(screen.getByRole("dialog"));
  fireEvent.keyDown(document, { key: "Tab" });
  click("Today");
  expect(onDateChange).toHaveBeenCalledWith(
    expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
  );
  click(/Choose pickup/);
  expect(onOpenChange).toHaveBeenLastCalledWith(false);
  rerender(<Calendar {...props} date="" isOpen={false} />);
  click(/Choose pickup/);
});
it("supports midnight, cancelling time selection, switching pickers and outside dismissal", () => {
  const change = vi.fn();
  render(
    <DateTimeField
      label="Pickup"
      date=""
      time=""
      onDateChange={vi.fn()}
      onTimeChange={change}
    />,
  );
  click("Choose pickup time");
  click("Choose pickup time");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  click("Choose pickup time");
  click("Done");
  expect(change).toHaveBeenCalledWith("00:00");
  click("Choose pickup time");
  click("Cancel");
  click("Choose pickup time");
  fireEvent.pointerDown(screen.getByRole("dialog"));
  fireEvent.keyDown(document, { key: "Tab" });
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  click("Choose pickup date");
  click("Today");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
it("keeps the month picker in the viewport and handles year navigation, empty data and dismissal", () => {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
    left: 10000,
  });
  const props = {
    title: "Period",
    onChange: vi.fn(),
    value: "UNKNOWN",
    options: [
      { value: "2025-01", label: "January 2025" },
      { value: "2026-01", label: "January 2026" },
    ],
  };
  const { rerender } = render(<Month {...props} value="ALL" />);
  click("Choose period");
  expect(screen.getByRole("dialog")).toHaveClass("is-align-right");
  fireEvent.pointerDown(screen.getByRole("dialog"));
  fireEvent.keyDown(document, { key: "Tab" });
  click("Previous year");
  click("Next year");
  expect(screen.getByRole("option", { name: "January 2026" })).toBeEnabled();
  click("Choose period");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  click("Choose period");
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  click("Choose period");
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  rerender(<Month {...props} options={[]} value="ALL" />);
  click("Choose period");
  expect(screen.getByRole("button", { name: "Next year" })).toBeDisabled();
});
it("dismisses sort options only for outside clicks or Escape", () => {
  render(<Sort options={[]} value="missing" onChange={vi.fn()} />);
  expect(screen.getByText("Sort records")).toBeInTheDocument();
  click("Sort reservations");
  fireEvent.pointerDown(screen.getByRole("listbox"));
  fireEvent.keyDown(document, { key: "Tab" });
  expect(screen.getByRole("listbox")).toBeInTheDocument();
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
});
it("requests first, previous, next and last pagination pages", () => {
  const setPage = vi.fn();
  const pagination = {
    rangeStart: 6,
    rangeEnd: 10,
    total: 20,
    pageSizeOptions: [5],
    pageSize: 5,
    currentPage: 2,
    pageCount: 4,
    setPage,
    setPageSize: vi.fn(),
  };
  render(
    <AdminRecordsTable
      table={{ id: "list", columns: ["Name"] }}
      visibleRows={[]}
      pagination={pagination}
      renderRow={() => null}
    />,
  );
  click("First page");
  click("Previous page");
  click("Next page");
  click("Last page");
  expect(setPage.mock.calls.map((args) => args[0])).toEqual([1, 1, 3, 4]);
});
