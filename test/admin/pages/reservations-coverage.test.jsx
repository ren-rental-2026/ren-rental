import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { expect, it, vi } from "vitest";
import AllReservations from "../../../src/pages/admin/reservations/Reservations.jsx";

it("filters, sorts, changes periods and exports reservations", async () => {
  apiMode.local = true;
  URL.createObjectURL = vi.fn(() => "blob:reservations");
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  const navigate = vi.fn();
  render(<AllReservations onNavigate={navigate} />);
  await screen.findByRole("button", { name: /Confirmed \(/ });
  fireEvent.click(screen.getByRole("button", { name: /Confirmed \(/ }));
  fireEvent.click(screen.getByRole("button", { name: /Sort reservations/ }));
  fireEvent.click(screen.getByRole("option", { name: /Departure/ }));
  fireEvent.click(screen.getByRole("button", { name: /Sort reservations/ }));
  fireEvent.click(screen.getByRole("option", { name: /Amount/ }));
  fireEvent.click(
    screen.getByRole("button", { name: /Choose reservation period/ }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Previous year" }));
  fireEvent.click(screen.getByRole("button", { name: "All Months" }));
  fireEvent.click(screen.getByRole("button", { name: /Export/ }));
  await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalled());
});
import * as records from "../../../src/services/admin/records.js";

it("prevents simultaneous reservation exports", async () => {
  let finish;
  const exportRequest = vi.spyOn(records, "exportHistory").mockImplementation(
    () =>
      new Promise((_, reject) => {
        finish = reject;
      }),
  );
  render(<AllReservations onNavigate={vi.fn()} />);
  await screen.findByText("REN-8843");
  const button = screen.getByRole("button", { name: /Export/ });
  act(() => {
    button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  expect(exportRequest).toHaveBeenCalledTimes(1);
  await act(async () => finish(new Error("Export cancelled")));
});

it("reports reservation export timeouts", async () => {
  vi.spyOn(records, "exportHistory").mockRejectedValue(
    Object.assign(new Error("timeout"), { name: "TimeoutError" }),
  );
  render(<AllReservations onNavigate={vi.fn()} />);
  await screen.findByText("REN-8843");
  fireEvent.click(screen.getByRole("button", { name: /Export/ }));
  expect(
    await screen.findByRole("button", { name: "Close error" }),
  ).toBeVisible();
});
import { AdminContentContext } from "../../../src/pages/admin/shared/admin-content-context.js";
import { localAdminContent } from "../../../src/data/admin/content/admin-content-bundle.js";
import { createAdminRecordsResponse } from "../helpers/admin-records-api-mock.js";
import { afterEach, beforeEach } from "vitest";
const apiMode = vi.hoisted(() => ({ local: false }));
vi.mock("../../../src/services/admin/records-mode.js", () => ({
  isLocalMockAdminRecords: () => apiMode.local,
}));
beforeEach(() => {
  apiMode.local = false;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url) => createAdminRecordsResponse(url)),
  );
  URL.createObjectURL = vi.fn(() => "blob:reservations");
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  vi.spyOn(window, "print").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("loads server history and opens reservation details", async () => {
  const navigate = vi.fn();
  render(<AllReservations onNavigate={navigate} />);
  await screen.findByText("REN-8843");
  fireEvent.click(screen.getByRole("button", { name: /Confirmed \(/ }));
  await waitFor(() => expect(fetch).toHaveBeenCalled());
  fireEvent.click(
    await screen.findByRole("button", { name: /View reservation REN-8843/ }),
  );
  await waitFor(() => expect(navigate).toHaveBeenCalled());
  expect(
    await screen.findByRole("dialog", { name: /Trip Pass Preview/i }),
  ).toBeVisible();
});

it("reports export failures", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url) => {
      if (
        new URL(String(url), "http://localhost").searchParams.get(
          "pageSize",
        ) === "100"
      )
        throw new Error("Export unavailable");
      return createAdminRecordsResponse(url);
    }),
  );
  render(<AllReservations onNavigate={vi.fn()} />);
  await screen.findByText("REN-8843");
  fireEvent.click(screen.getByRole("button", { name: /Export/ }));
  expect(
    await screen.findByRole("button", { name: "Close error" }),
  ).toBeVisible();
});

it("renders custom summary cards and handles unavailable permissions", async () => {
  apiMode.local = true;
  const content = structuredClone(localAdminContent.content);
  content.screens.reservationHistory.cards.push({
    key: "other",
    label: "Other",
    value: "0",
  });
  content.contextPreferences = {
    ...content.contextPreferences,
    permissions: [],
  };
  render(
    <AdminContentContext.Provider value={content}>
      <AllReservations onNavigate={vi.fn()} />
    </AdminContentContext.Provider>,
  );
  await screen.findByText("REN-8843");
  expect(
    screen.queryByRole("button", { name: /Cancel reservation REN-8843/ }),
  ).not.toBeInTheDocument();
});

it("opens creation and closes preview through navigation", async () => {
  const navigate = vi.fn();
  render(
    <AllReservations initialReservationId="REN-8843" onNavigate={navigate} />,
  );
  const preview = await screen.findByRole("dialog", {
    name: /Trip Pass Preview/i,
  });
  fireEvent.click(within(preview).getByRole("button", { name: "Close" }));
  expect(navigate).toHaveBeenCalledWith("/admin/reservations");
  fireEvent.click(screen.getByRole("button", { name: /New Reservation/ }));
  expect(navigate).toHaveBeenCalledWith("/admin/reservations/new");
});

it("handles a cancellation whose row disappears after filtering", async () => {
  render(<AllReservations onNavigate={vi.fn()} />);
  fireEvent.click(
    await screen.findByRole("button", { name: /Cancel reservation REN-8843/ }),
  );
  const search = screen.getByPlaceholderText(/Filter by/);
  fireEvent.change(search, { target: { value: "no-matching-reservation" } });
  await screen.findByText("No matching records found.");
  fireEvent.click(
    within(document.getElementById("cancel-confirm-modal")).getByText(
      /Confirm Cancellation/,
    ),
  );
  expect(
    fetch.mock.calls.filter(([, options]) => options?.method === "PATCH"),
  ).toHaveLength(0);
});

it("handles a completion after the selected reservation changes", async () => {
  const navigate = vi.fn();
  render(<AllReservations onNavigate={navigate} />);
  fireEvent.click(
    await screen.findByRole("button", { name: /View reservation REN-8843/ }),
  );
  const preview = await screen.findByRole("dialog", {
    name: /Trip Pass Preview/i,
  });
  fireEvent.click(
    within(preview).getByRole("button", { name: "Mark as completed" }),
  );
  fireEvent.click(within(preview).getByRole("button", { name: "Close" }));
  fireEvent.change(screen.getByPlaceholderText(/Filter by/), {
    target: { value: "REN-8842" },
  });
  await waitFor(() =>
    expect(
      screen.queryByRole("button", { name: /View reservation REN-8843/ }),
    ).not.toBeInTheDocument(),
  );
  fireEvent.click(
    within(document.getElementById("complete-confirm-modal")).getByText(
      /Mark as Completed/,
    ),
  );
  expect(
    fetch.mock.calls.filter(([, options]) => options?.method === "PATCH"),
  ).toHaveLength(0);
});

it("shows completed trips without billing permission", async () => {
  const content = structuredClone(localAdminContent.content);
  content.contextPreferences = {
    ...content.contextPreferences,
    permissions: ["reservations:read"],
  };
  render(
    <AdminContentContext.Provider value={content}>
      <AllReservations initialReservationId="REN-8842" onNavigate={vi.fn()} />
    </AdminContentContext.Provider>,
  );
  const preview = await screen.findByRole("dialog", {
    name: /Trip Pass Preview/i,
  });
  expect(
    within(preview).queryByRole("button", {
      name: /View bill|Create bill|Checking bill/,
    }),
  ).not.toBeInTheDocument();
});

it("shows and dismisses local loading failures", async () => {
  apiMode.local = true;
  vi.spyOn(records, "getAdminReservations").mockRejectedValue(
    new Error("Unavailable"),
  );
  render(<AllReservations onNavigate={vi.fn()} />);
  expect(
    await screen.findByRole("button", { name: "Close error" }),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Close error" }));
});

it("edits a row directly and cancels a row from the table", async () => {
  const navigate = vi.fn();
  render(<AllReservations onNavigate={navigate} />);
  fireEvent.click(
    await screen.findByRole("button", { name: /Edit reservation REN-8843/ }),
  );
  expect(navigate).toHaveBeenCalledWith("/admin/reservations/db-REN-8843/edit");
  fireEvent.click(
    screen.getByRole("button", { name: /Cancel reservation REN-8843/ }),
  );
  fireEvent.click(
    within(document.getElementById("cancel-confirm-modal")).getByText(
      /Confirm Cancellation/,
    ),
  );
  await waitFor(() =>
    expect(
      fetch.mock.calls.some(([, options]) => options?.method === "PATCH"),
    ).toBe(true),
  );
});

it("accepts local array responses", async () => {
  apiMode.local = true;
  vi.spyOn(records, "getAdminReservations").mockImplementation(async () => {
    const { localAdminRecords } =
      await import("../../../src/services/admin/records-mock.js");
    return localAdminRecords.reservations();
  });
  render(<AllReservations onNavigate={vi.fn()} />);
  await screen.findByText("REN-8843");
});

it("shows a completed trip invoice to a billing reader", async () => {
  const content = structuredClone(localAdminContent.content);
  content.contextPreferences = {
    ...content.contextPreferences,
    permissions: ["reservations:read", "billing:read"],
  };
  render(
    <AdminContentContext.Provider value={content}>
      <AllReservations initialReservationId="REN-8842" onNavigate={vi.fn()} />
    </AdminContentContext.Provider>,
  );
  const preview = await screen.findByRole("dialog", {
    name: /Trip Pass Preview/i,
  });
  expect(
    within(preview).getByRole("button", { name: /View bill/ }),
  ).toBeVisible();
});

it("opens a direct reservation link outside the current page", async () => {
  render(
    <AllReservations initialReservationId="REN-8804" onNavigate={vi.fn()} />,
  );
  expect(
    await screen.findByRole("dialog", { name: /Trip Pass Preview/i }),
  ).toBeVisible();
});

it("matches a detail by reservation reference when the API identifier changes", async () => {
  vi.spyOn(records, "getAdminReservationById").mockImplementation(
    async (id) => {
      const response = createAdminRecordsResponse("/admin/reservations/" + id);
      const { data } = await response.json();
      const { mapReservationRecord } =
        await import("../../../src/services/admin/reservation-record-mapper.js");
      return mapReservationRecord({ ...data, id: "replacement-id" });
    },
  );
  render(
    <AllReservations initialReservationId="db-REN-8843" onNavigate={vi.fn()} />,
  );
  expect(
    await screen.findByRole("dialog", { name: /Trip Pass Preview/i }),
  ).toBeVisible();
});
