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
  within,
} from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import ActivityHistory from "../../../src/pages/admin/activity/ActivityHistory.jsx";
const mocks = vi.hoisted(() => ({ list: vi.fn(), years: vi.fn() }));
vi.mock("../../../src/services/admin/activity.js", () => ({
  listActivity: mocks.list,
  listActivityYears: mocks.years,
}));

Object.defineProperties(HTMLDialogElement.prototype, {
  showModal: {
    configurable: true,
    value() {
      this.setAttribute("open", "");
    },
  },
  close: {
    configurable: true,
    value() {
      this.removeAttribute("open");
    },
  },
});
const base = {
  id: "a",
  module: "billing",
  action: "issued",
  createdAt: "2026-12-23T12:00:00Z",
  reference: "INV-1",
  entityId: "id-1",
  actorId: "staff",
  details: {},
};
beforeEach(() => {
  mocks.years.mockReset().mockResolvedValue(["2026", "invalid", 3]);
  mocks.list.mockReset();
  mocks.list.mockResolvedValue({ data: [], nextCursor: null });
});

it("filters by year and month, resets selections and retries year loading", async () => {
  mocks.years.mockResolvedValueOnce(null).mockResolvedValueOnce(["2026"]);
  render(<ActivityHistory />);
  fireEvent.click(await screen.findByRole("button", { name: "Retry years" }));
  fireEvent.click(screen.getByRole("button", { name: "Filter by module" }));
  fireEvent.click(screen.getByRole("option", { name: "All modules" }));
  fireEvent.click(screen.getByRole("button", { name: "Filter by year" }));
  fireEvent.click(await screen.findByRole("option", { name: "2026" }));
  fireEvent.click(screen.getByRole("button", { name: "Filter by year" }));
  fireEvent.click(screen.getByRole("option", { name: "2026" }));
  fireEvent.click(screen.getByRole("button", { name: "Filter by month" }));
  fireEvent.click(screen.getByRole("option", { name: "December" }));
  await waitFor(() =>
    expect(mocks.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ year: "2026", month: "12" }),
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: "Filter by month" }));
  fireEvent.click(screen.getByRole("option", { name: "December" }));
  fireEvent.click(screen.getByRole("button", { name: "Filter by year" }));
  fireEvent.click(screen.getByRole("option", { name: "All years" }));
  expect(
    screen.getByRole("button", { name: "Filter by month" }),
  ).toBeDisabled();
});

it("ignores a year request rejection after unmount and handles missing actor", async () => {
  let reject;
  mocks.years.mockReturnValueOnce(
    new Promise((_, r) => {
      reject = r;
    }),
  );
  mocks.list.mockResolvedValueOnce({
    data: [{ ...base, actorId: null }],
    nextCursor: null,
  });
  const view = render(<ActivityHistory />);
  await screen.findByText("Invoice issued");
  view.unmount();
  await act(async () => reject(new Error("aborted")));
});
it("filters, pages, and opens financial details", async () => {
  mocks.list.mockResolvedValueOnce({
    data: [
      {
        ...base,
        details: {
          previous: { totalRupees: 900 },
          current: { totalRupees: 1000, status: "PAID" },
          changedFields: ["amount"],
          advancePaidRupees: 10,
          securityDepositRupees: 20,
          amount: 5,
          reason: "Correction",
        },
      },
      {
        ...base,
        id: "b",
        module: "finance",
        action: "month closed",
        reference: null,
      },
      {
        ...base,
        id: "c",
        module: "finance",
        action: "marked paid",
        reference: null,
      },
      {
        ...base,
        id: "d",
        module: "reservations",
        action: "updated",
        createdAt: "invalid",
      },
      { ...base, id: "e", module: "vehicles", action: "created" },
      { ...base, id: "f", module: "customers", action: "created" },
      { ...base, id: "g", module: "settings", action: "updated" },
      { ...base, id: "h", module: "finance", action: "created" },
      { ...base, id: "i", action: "payment recorded", details: null },
    ],
    nextCursor: "next",
  });
  render(<ActivityHistory />);
  expect(await screen.findByText("Invoice issued")).toBeInTheDocument();
  expect(screen.getByText("Finance month closed")).toBeInTheDocument();
  expect(screen.getByText("Pending entry marked paid")).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "View Invoice issued details" }),
  );
  const dialog = screen.getByRole("dialog", { name: "Activity Details" });
  expect(within(dialog).getByText("₹900")).toBeInTheDocument();
  expect(within(dialog).getByText("₹1,000")).toBeInTheDocument();
  expect(within(dialog).getByText("Correction")).toBeInTheDocument();
  fireEvent.mouseDown(dialog, { clientX: 0, clientY: 0 });
  expect(dialog).toBeInTheDocument();
  fireEvent.mouseDown(dialog, { clientX: -10, clientY: -10 });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "View Payment recorded details" }),
  );
  fireEvent(
    screen.getByRole("dialog"),
    new Event("cancel", { cancelable: true }),
  );
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Next page" }));
  await waitFor(() =>
    expect(mocks.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ cursor: "next" }),
    ),
  );
  await screen.findByText("No activity recorded yet.");
  fireEvent.click(screen.getByRole("button", { name: "Previous page" }));
  await waitFor(() =>
    expect(mocks.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ cursor: null }),
    ),
  );
  fireEvent.click(screen.getByRole("tab", { name: "Financial Activity" }));
  await waitFor(() =>
    expect(mocks.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ tab: "financial" }),
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: "Filter by module" }));
  fireEvent.click(screen.getByRole("option", { name: "Billing" }));
  await waitFor(() =>
    expect(mocks.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ module: "billing" }),
    ),
  );
});
it("supports keyboard tabs and retrying failed or malformed responses", async () => {
  mocks.list
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce({ data: null });
  render(<ActivityHistory />);
  await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByText("No activity recorded yet.");
  const all = screen.getByRole("tab", { name: "All Activity" });
  fireEvent.click(all);
  all.focus();
  fireEvent.keyDown(all, { key: "Tab" });
  fireEvent.keyDown(all, { key: "ArrowRight" });
  expect(
    screen.getByRole("tab", { name: "Financial Activity" }),
  ).toHaveAttribute("aria-selected", "true");
  fireEvent.keyDown(document.activeElement, { key: "ArrowLeft" });
  fireEvent.keyDown(document.activeElement, { key: "End" });
  fireEvent.keyDown(document.activeElement, { key: "Home" });
  expect(all).toHaveAttribute("aria-selected", "true");
});
it("ignores results and errors after cancellation", async () => {
  let resolve, reject;
  mocks.list
    .mockReturnValueOnce(
      new Promise((r) => {
        resolve = r;
      }),
    )
    .mockReturnValueOnce(
      new Promise((_, r) => {
        reject = r;
      }),
    );
  const view = render(<ActivityHistory />);
  fireEvent.click(screen.getByRole("tab", { name: "Financial Activity" }));
  view.unmount();
  await act(async () => {
    resolve({ data: [] });
    reject(new Error("aborted"));
  });
});

it("renders incomplete and extended details safely", async () => {
  mocks.list.mockResolvedValue({
    data: [
      {
        ...base,
        id: "x",
        reference: null,
        entityId: null,
        details: {
          previous: { unknown: "old", amountRupees: 1 },
          current: {
            totalAmountRupees: 2,
            advancePaidRupees: 3,
            securityDepositRupees: 4,
            type: "CREDIT",
          },
          changedFields: [],
          type: "CREDIT",
          status: "PAID",
          ignored: true,
          amountRupees: "invalid",
        },
      },
      { ...base, id: "y", action: "updated", details: "invalid" },
      { ...base, id: "z", module: null, action: "created", details: null },
    ],
    nextCursor: null,
  });
  render(<ActivityHistory />);
  await screen.findByText("Invoice issued");
  fireEvent.click(
    screen.getByRole("button", { name: "View Invoice issued details" }),
  );
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByText("Old")).toBeInTheDocument();
  expect(within(dialog).getAllByText("CREDIT")).toHaveLength(2);
  fireEvent.mouseDown(within(dialog).getByText("Old"));
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Close details" }),
  );
  fireEvent.click(
    screen.getByRole("button", {
      name: "View Finance transaction created details",
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Close details" }));
  fireEvent.click(
    screen.getByRole("button", { name: "View Invoice updated details" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Close details" }));
});
