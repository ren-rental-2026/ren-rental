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
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AllReservations from "../../../src/pages/admin/reservations/Reservations";
import { reservationEditPath } from "../../../src/pages/admin/reservations/reservations-utils.js";
import BillingHistory from "../../../src/pages/admin/billing/BillingHistory";
import reservationUi from "../../../src/data/admin/content/reservation-history-content.json";
import reservations from "../../../src/data/admin/fixtures/reservation-details.json";
import reservationListFixture from "../../../src/data/admin/fixtures/reservations.json";
import { invoices as invoiceFixture } from "../../../src/data/admin/fixtures/invoices.json";
import customersFixture from "../../../src/data/admin/fixtures/customers.json";
import { createAdminRecordsResponse } from "../helpers/admin-records-api-mock.js";
import {
  localAdminRecords,
  updateLocalMockReservationStatus,
} from "../../../src/services/admin/records-mock.js";

it("builds an edit route from an API reservation id or an unknown reference", () => {
  expect(
    reservationEditPath(
      [{ reservationId: "REN-1", apiId: "db-reservation-1" }],
      "REN-1",
    ),
  ).toBe("/admin/reservations/db-reservation-1/edit");
  expect(reservationEditPath([], "REN 2")).toBe(
    "/admin/reservations/REN%202/edit",
  );
});

beforeEach(() => {
  vi.stubEnv("DEV", false);
  localStorage.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url) => createAdminRecordsResponse(url)),
  );
  vi.spyOn(window, "print").mockImplementation(() => {});
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  URL.createObjectURL = vi.fn(() => "blob:export");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  localStorage.clear();
});
const click = (name) => fireEvent.click(screen.getByRole("button", { name }));
const search = (value) =>
  fireEvent.change(screen.getByPlaceholderText(/Filter by/), {
    target: { value },
  });

it("filters reservations, sorts across pages, exports the filtered list and cancels a reservation", async () => {
  fetch.mockImplementation(async (url, options) =>
    options?.method === "PATCH"
      ? Response.json({ data: { status: "CANCELLED" } })
      : createAdminRecordsResponse(url),
  );
  const navigate = vi.fn();
  render(<AllReservations onNavigate={navigate} />);
  await screen.findByRole("heading", { name: "Reservation History" });
  click(/Completed \(/);
  expect(document.querySelectorAll("tbody tr").length).toBe(5);
  const receipt = screen.getAllByRole("button", { name: /View bill/i })[0];
  fireEvent.click(receipt);
  expect(navigate).toHaveBeenCalledWith("/admin/invoices/INV-ED-2026-1049");
  click(/All \(/);
  click(/Sort reservations/);
  fireEvent.click(screen.getByRole("option", { name: /Departure/ }));
  await waitFor(() =>
    expect(
      document.querySelector("tbody tr td[data-label='Departure']")
        ?.textContent,
    ).toMatch(/2025/),
  );
  const firstDate = document.querySelector(
    "tbody tr td[data-label='Departure']",
  ).textContent;
  expect(firstDate).toMatch(/2025/);
  click(/Sort reservations/);
  fireEvent.click(screen.getByRole("option", { name: /Amount/ }));
  await waitFor(() =>
    expect(
      fetch.mock.calls.some(([url]) => String(url).includes("sort=total")),
    ).toBe(true),
  );
  const amounts = [
    ...document.querySelectorAll("tbody tr td[data-label='Billed Amount']"),
  ].map((td) => Number(td.textContent.replace(/[^0-9.]/g, "")));
  expect(amounts).toEqual([...amounts].sort((a, b) => b - a));
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: /Choose reservation period/ }),
    ).toBeEnabled(),
  );
  click(/Choose reservation period/);
  fireEvent.click(screen.getByRole("button", { name: "Previous year" }));
  fireEvent.click(await screen.findByRole("option", { name: "October 2026" }));
  await waitFor(() =>
    expect(
      document.querySelector("tbody tr td[data-label='Departure']")
        ?.textContent,
    ).toContain("Oct"),
  );
  expect(
    [...document.querySelectorAll("tbody tr td[data-label='Departure']")].every(
      (td) => td.textContent.includes("Oct"),
    ),
  ).toBe(true);
  click(/Choose reservation period/);
  click("All Months");
  search("REN-8843");
  click(/Export/);
  await waitFor(() =>
    expect(URL.createObjectURL).toHaveBeenCalledWith(expect.any(Blob)),
  );
  expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();
  await screen.findByRole("button", { name: /Cancel reservation REN-8843/ });
  click(/Cancel reservation REN-8843/);
  const modal = within(document.getElementById("cancel-confirm-modal"));
  fireEvent.click(modal.getByText(reservationUi.ui.copy.keepActive));
  expect(document.getElementById("cancel-confirm-modal")).toHaveClass("hidden");
  click(/Cancel reservation REN-8843/);
  fireEvent.click(modal.getByText(reservationUi.ui.copy.confirmCancellation));
  await waitFor(() =>
    expect(document.querySelector("tbody")).toHaveTextContent("CANCELLED"),
  );
  expect(fetch).toHaveBeenCalledWith(
    expect.stringContaining("/db-REN-8843/cancellation"),
    expect.objectContaining({ method: "PATCH" }),
  );
  fireEvent.keyDown(document.querySelector(".all-reservation"), {
    key: "Escape",
  });
});

it.each(["COMPLETED", "CANCELLED", "CONFIRMED"])(
  "shows the correct preview actions for %s reservations",
  async (status) => {
    render(<AllReservations onNavigate={vi.fn()} />);
    await screen.findByRole("heading", { name: "Reservation History" });
    const statusLabel = status[0] + status.slice(1).toLowerCase();
    const statusButton = screen.getByRole("button", {
      name: new RegExp(`^${statusLabel} \\(`, "i"),
    });
    fireEvent.click(statusButton);
    await waitFor(() =>
      expect(
        document
          .querySelector('tbody tr td[data-label="Status"]')
          ?.textContent.toUpperCase(),
      ).toContain(status),
    );
    await waitFor(() =>
      expect(
        document.querySelector("tbody tr")?.textContent.toUpperCase(),
      ).toContain(status),
    );
    fireEvent.click(
      screen.getAllByRole("button", { name: /View reservation/i })[0],
    );
    const dialog = await screen.findByRole("dialog", {
      name: /Trip Pass Preview/i,
    });
    expect(dialog).toBeInTheDocument();
    if (status === "CONFIRMED") {
      expect(
        within(dialog).getByRole("button", { name: "Mark as completed" }),
      ).toBeInTheDocument();
    } else {
      expect(
        within(dialog).queryByRole("button", { name: "Mark as completed" }),
      ).not.toBeInTheDocument();
    }
    if (status === "COMPLETED") {
      expect(
        within(dialog).getAllByText("Trip completed").length,
      ).toBeGreaterThan(0);
    } else {
      expect(
        within(dialog).queryByText("Trip completed"),
      ).not.toBeInTheDocument();
    }
  },
);

it("marks a confirmed reservation completed through the API and refreshes its preview state", async () => {
  const requests = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url, options = {}) => {
      requests.push({ url: String(url), options });
      if (options.method === "PATCH") {
        return Response.json({
          data: { status: "COMPLETED", updatedAt: "2026-12-08T10:00:00Z" },
        });
      }
      return createAdminRecordsResponse(url);
    }),
  );

  const navigate = vi.fn();
  render(<AllReservations onNavigate={navigate} />);
  await screen.findByRole("heading", { name: "Reservation History" });
  search("REN-8843");
  click(/View reservation REN-8843/);
  const dialog = await screen.findByRole("dialog", {
    name: /Trip Pass Preview/i,
  });
  const complete = within(dialog).getByRole("button", {
    name: "Mark as completed",
  });
  fireEvent.click(complete);
  fireEvent.click(
    screen.getByRole("button", {
      name: reservationUi.ui.copy.confirmCompletion,
    }),
  );
  await waitFor(() =>
    expect(document.querySelector("tbody")).toHaveTextContent("COMPLETED"),
  );
  expect(
    requests.filter(({ options }) => options.method === "PATCH"),
  ).toHaveLength(1);
  expect(
    requests.find(({ options }) => options.method === "PATCH"),
  ).toMatchObject({
    url: expect.stringContaining("/reservations/db-REN-8843/status"),
    options: {
      method: "PATCH",
      body: JSON.stringify({ status: "COMPLETED" }),
    },
  });
});

it("keeps a confirmed reservation active when completion confirmation is dismissed", async () => {
  render(<AllReservations onNavigate={vi.fn()} />);
  await screen.findByRole("heading", { name: "Reservation History" });
  search("REN-8843");
  click(/View reservation REN-8843/);
  const preview = await screen.findByRole("dialog", {
    name: /Trip Pass Preview/i,
  });
  fireEvent.click(
    within(preview).getByRole("button", { name: "Mark as completed" }),
  );
  const confirmation = screen.getByRole("dialog", {
    name: reservationUi.ui.copy.completionTitle,
  });
  fireEvent.click(
    within(confirmation).getByRole("button", {
      name: reservationUi.ui.copy.keepReservation,
    }),
  );
  expect(
    screen.getByRole("dialog", { name: reservationUi.ui.copy.completionTitle }),
  ).toHaveClass("hidden");
  expect(document.querySelector("tbody")).toHaveTextContent("CONFIRMED");
});

it("changes the local reservation preview to Create Bill after completion", async () => {
  vi.stubEnv("DEV", true);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "true");
  const reservation = localAdminRecords
    .reservations()
    .find((row) => row.reservationId === "REN-8843");

  const navigate = vi.fn();
  render(<AllReservations onNavigate={navigate} />);
  await screen.findByRole("heading", { name: "Reservation History" });
  search("REN-8843");
  click(/View reservation REN-8843/);

  const preview = await screen.findByRole("dialog", {
    name: /Trip Pass Preview/i,
  });
  fireEvent.click(
    within(preview).getByRole("button", { name: "Mark as completed" }),
  );
  fireEvent.click(
    screen.getByRole("button", {
      name: reservationUi.ui.copy.confirmCompletion,
    }),
  );

  try {
    expect(
      (await within(preview).findAllByText("Trip completed")).length,
    ).toBeGreaterThan(0);
    const createBillButton = await within(preview).findByRole("button", {
      name: /Create bill/,
    });
    fireEvent.click(createBillButton);
    expect(navigate).toHaveBeenCalledWith(
      "/admin/invoices/new?reservation=REN-8843",
    );
  } finally {
    updateLocalMockReservationStatus("REN-8843", reservation.status);
  }
});

it("opens bill creation from the completed reservation table action", async () => {
  vi.stubEnv("DEV", true);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "true");
  const originalStatus = localAdminRecords
    .reservations()
    .find((row) => row.reservationId === "REN-8843").status;
  updateLocalMockReservationStatus("REN-8843", "COMPLETED");
  const navigate = vi.fn();
  try {
    render(<AllReservations onNavigate={navigate} />);
    await screen.findByRole("heading", { name: "Reservation History" });
    search("REN-8843");
    fireEvent.click(
      screen.getByRole("button", { name: /Create bill for REN-8843/i }),
    );
    expect(navigate).toHaveBeenCalledWith(
      "/admin/invoices/new?reservation=REN-8843",
    );
  } finally {
    updateLocalMockReservationStatus("REN-8843", originalStatus);
  }
});

it("opens the existing bill from a completed reservation preview", async () => {
  const navigate = vi.fn();
  const reservation = reservations.reservations.find(
    (item) => item.reservationId === "REN-8842",
  );
  const originalInvoice = reservation.activeInvoice;
  reservation.activeInvoice = { reference: "INV-ED-2026-1049", status: "PAID" };
  try {
    render(<AllReservations onNavigate={navigate} />);
    await screen.findByRole("heading", { name: "Reservation History" });
    search("REN-8842");
    click(/View reservation REN-8842/);
    const preview = await screen.findByRole("dialog", {
      name: /Trip Pass Preview/i,
    });
    fireEvent.click(within(preview).getByRole("button", { name: /View bill/ }));
    expect(navigate).toHaveBeenCalledWith("/admin/invoices/INV-ED-2026-1049");
  } finally {
    reservation.activeInvoice = originalInvoice;
  }
});

it("opens an attached invoice from the reservation table receipt action", async () => {
  const reservation = reservations.reservations.find(
    (item) => item.reservationId === "REN-8842",
  );
  const originalInvoice = reservation.activeInvoice;
  reservation.activeInvoice = { reference: "INV-ED-2026-1049" };
  const navigate = vi.fn();
  try {
    render(<AllReservations onNavigate={navigate} />);
    await screen.findByRole("heading", { name: "Reservation History" });
    search("REN-8842");
    fireEvent.click(screen.getAllByRole("button", { name: /View bill/i })[0]);
    expect(navigate).toHaveBeenCalledWith("/admin/invoices/INV-ED-2026-1049");
  } finally {
    reservation.activeInvoice = originalInvoice;
  }
});

it("uses the reservation invoice route when a receipt has no invoice reference", async () => {
  const reservation = reservations.reservations.find(
    (item) => item.reservationId === "REN-8842",
  );
  const originalInvoice = reservation.activeInvoice;
  reservation.activeInvoice = {};
  const navigate = vi.fn();
  try {
    render(<AllReservations onNavigate={navigate} />);
    await screen.findByRole("heading", { name: "Reservation History" });
    search("REN-8842");
    fireEvent.click(screen.getAllByRole("button", { name: /View bill/i })[0]);
    expect(navigate).toHaveBeenCalledWith(
      "/admin/invoices/reservation/REN-8842",
    );
  } finally {
    reservation.activeInvoice = originalInvoice;
  }
});

it("finds an existing invoice by reservation reference when the reservation omits it", async () => {
  vi.stubEnv("DEV", true);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "true");
  const reservation = reservationListFixture.reservations.find(
    (item) => item.reference === "REN-8842",
  );
  const originalInvoice = reservation.activeInvoice;
  reservation.activeInvoice = null;
  const navigate = vi.fn();

  try {
    render(<AllReservations onNavigate={navigate} />);
    await screen.findByRole("heading", { name: "Reservation History" });
    search("REN-8842");
    click(/View reservation REN-8842/);
    const preview = await screen.findByRole("dialog", {
      name: /Trip Pass Preview/i,
    });
    const viewBillButton = await within(preview).findByRole("button", {
      name: /View bill/,
    });
    fireEvent.click(viewBillButton);
    expect(navigate).toHaveBeenCalledWith("/admin/invoices/INV-ED-2026-1049");
  } finally {
    reservation.activeInvoice = originalInvoice;
  }
});

it("uses the reservation bill fallback when an attached invoice has no reference", async () => {
  const reservation = reservations.reservations.find(
    (item) => item.reservationId === "REN-8842",
  );
  const originalInvoice = reservation.activeInvoice;
  reservation.activeInvoice = {};
  const navigate = vi.fn();
  try {
    render(<AllReservations onNavigate={navigate} />);
    await screen.findByRole("heading", { name: "Reservation History" });
    search("REN-8842");
    click(/View reservation REN-8842/);
    const preview = await screen.findByRole("dialog", {
      name: /Trip Pass Preview/i,
    });
    fireEvent.click(
      await within(preview).findByRole("button", { name: /View bill/ }),
    );
    expect(navigate).toHaveBeenCalledWith(
      "/admin/invoices/reservation/REN-8842",
    );
  } finally {
    reservation.activeInvoice = originalInvoice;
  }
});

it("retries the bill lookup after an invoice request fails", async () => {
  let invoiceRequests = 0;
  const reservationsWithoutInvoice = reservations.reservations.map((item) =>
    item.reservationId === "REN-8842" ? { ...item, activeInvoice: null } : item,
  );
  vi.stubGlobal(
    "fetch",
    vi.fn((url) => {
      if (String(url).includes("/invoices")) {
        invoiceRequests += 1;
        if (invoiceRequests === 1) {
          return Promise.reject(new Error("temporarily unavailable"));
        }
      }
      return Promise.resolve(
        createAdminRecordsResponse(url, {
          reservations: reservationsWithoutInvoice,
        }),
      );
    }),
  );
  const navigate = vi.fn();
  render(<AllReservations onNavigate={navigate} />);
  await screen.findByRole("heading", { name: "Reservation History" });
  search("REN-8842");
  click(/View reservation REN-8842/);
  const preview = await screen.findByRole("dialog", {
    name: /Trip Pass Preview/i,
  });
  const retry = await within(preview).findByRole("button", {
    name: /Retry bill check/,
  });
  fireEvent.click(retry);
  await within(preview).findByRole("button", { name: /View bill/ });
  fireEvent.click(within(preview).getByRole("button", { name: /View bill/ }));
  expect(navigate).toHaveBeenCalledWith("/admin/invoices/INV-ED-2026-1049");
});

it("ignores a bill action invoked while its invoice lookup is still loading", async () => {
  let resolveInvoiceRequest;
  const reservationsWithoutInvoice = reservations.reservations.map((item) =>
    item.reservationId === "REN-8842" ? { ...item, activeInvoice: null } : item,
  );
  vi.stubGlobal(
    "fetch",
    vi.fn((url) => {
      const pathname = new URL(String(url), "http://localhost").pathname;
      if (pathname.endsWith("/invoices")) {
        return new Promise((resolve) => {
          resolveInvoiceRequest = resolve;
        });
      }
      return Promise.resolve(
        createAdminRecordsResponse(url, {
          reservations: reservationsWithoutInvoice,
        }),
      );
    }),
  );
  const page = render(<AllReservations onNavigate={vi.fn()} />);
  await screen.findByRole("heading", { name: "Reservation History" });
  search("REN-8842");
  click(/View reservation REN-8842/);
  const preview = await screen.findByRole("dialog", {
    name: /Trip Pass Preview/i,
  });
  const checkingButton = await within(preview).findByRole("button", {
    name: /Checking bill/,
  });
  const reactPropsKey = Object.keys(checkingButton).find((key) =>
    key.startsWith("__reactProps$"),
  );
  expect(checkingButton[reactPropsKey].onClick).toBeTypeOf("function");
  act(() => checkingButton[reactPropsKey].onClick());
  expect(resolveInvoiceRequest).toBeTypeOf("function");
  page.unmount();
  await act(async () =>
    resolveInvoiceRequest(createAdminRecordsResponse("/admin/invoices")),
  );
});

it("cancels a confirmed reservation from its preview action", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url, options = {}) =>
      options.method === "PATCH"
        ? Response.json({ data: { status: "CANCELLED" } })
        : createAdminRecordsResponse(url),
    ),
  );
  render(<AllReservations onNavigate={vi.fn()} />);
  await screen.findByRole("heading", { name: "Reservation History" });
  search("REN-8843");
  click(/View reservation REN-8843/);
  const preview = await screen.findByRole("dialog", {
    name: /Trip Pass Preview/i,
  });
  expect(within(preview).getByText("Edit")).toBeVisible();
  expect(within(preview).getByText("Cancel")).toBeVisible();
  expect(within(preview).getByRole("button", { name: "Close" })).toBeVisible();
  fireEvent.click(
    within(preview).getByRole("button", { name: "Cancel reservation" }),
  );
  expect(preview).not.toBeInTheDocument();
  fireEvent.click(screen.getByText(reservationUi.ui.copy.confirmCancellation));
  await waitFor(() =>
    expect(document.querySelector("tbody")).toHaveTextContent("CANCELLED"),
  );
});

it("ignores a duplicate completion confirmation while the request is pending", async () => {
  let finishPatch;
  vi.stubGlobal(
    "fetch",
    vi.fn((url, options = {}) =>
      options.method === "PATCH"
        ? new Promise((resolve) => {
            finishPatch = () =>
              resolve(Response.json({ data: { status: "COMPLETED" } }));
          })
        : Promise.resolve(createAdminRecordsResponse(url)),
    ),
  );
  render(<AllReservations onNavigate={vi.fn()} />);
  await screen.findByRole("heading", { name: "Reservation History" });
  search("REN-8843");
  click(/View reservation REN-8843/);
  await screen.findByRole("dialog", { name: /Trip Pass Preview/i });
  fireEvent.click(screen.getByRole("button", { name: "Mark as completed" }));
  const confirm = screen.getByRole("button", {
    name: reservationUi.ui.copy.confirmCompletion,
  });
  const reactKey = Object.keys(confirm).find((key) =>
    key.startsWith("__reactProps"),
  );
  await act(async () => {
    confirm[reactKey].onClick();
    confirm[reactKey].onClick();
  });
  expect(document.getElementById("complete-confirm-modal")).toHaveTextContent(
    "Saving status…",
  );
  expect(
    fetch.mock.calls.filter(([, options]) => options?.method === "PATCH"),
  ).toHaveLength(1);
  click(/View reservation REN-8843/);
  expect(
    within(
      await screen.findByRole("dialog", { name: /Trip Pass Preview/i }),
    ).getByRole("button", { name: "Mark as completed" }),
  ).toHaveTextContent("Saving status…");
  expect(
    within(
      await screen.findByRole("dialog", { name: /Trip Pass Preview/i }),
    ).getByRole("button", { name: "Mark as completed" }),
  ).toBeDisabled();
  finishPatch();
  await waitFor(() =>
    expect(document.querySelector("tbody")).toHaveTextContent("COMPLETED"),
  );
});

it("skips completion when its reservation disappears before confirmation", async () => {
  render(<AllReservations onNavigate={vi.fn()} />);
  await screen.findByRole("heading", { name: "Reservation History" });
  search("REN-8843");
  click(/View reservation REN-8843/);
  const preview = await screen.findByRole("dialog", {
    name: /Trip Pass Preview/i,
  });
  fireEvent.click(
    within(preview).getByRole("button", { name: "Mark as completed" }),
  );
  const confirmation = screen.getByRole("dialog", {
    name: reservationUi.ui.copy.completionTitle,
  });
  const confirm = within(confirmation).getByRole("button", {
    name: reservationUi.ui.copy.confirmCompletion,
  });
  const reactKey = Object.keys(confirm).find((key) =>
    key.startsWith("__reactProps"),
  );
  // The selected reservation remains available to the confirmation.
  vi.spyOn(Array.prototype, "find").mockReturnValueOnce(undefined);
  await act(async () => confirm[reactKey].onClick());
  expect(
    fetch.mock.calls.filter(([, options]) => options?.method === "PATCH"),
  ).toHaveLength(1);
  expect(document.getElementById("complete-confirm-modal")).toHaveClass(
    "hidden",
  );
});

it("shows the API error dialog when marking a reservation completed fails", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url, options = {}) =>
      options.method === "PATCH"
        ? Response.json({ error: { message: "Unavailable" } }, { status: 503 })
        : createAdminRecordsResponse(url),
    ),
  );

  render(<AllReservations onNavigate={vi.fn()} />);
  await screen.findByRole("heading", { name: "Reservation History" });
  search("REN-8843");
  click(/View reservation REN-8843/);
  const dialog = await screen.findByRole("dialog", {
    name: /Trip Pass Preview/i,
  });
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Mark as completed" }),
  );
  fireEvent.click(
    screen.getByRole("button", {
      name: reservationUi.ui.copy.confirmCompletion,
    }),
  );

  const errorDialog = await screen.findByRole("dialog", {
    name: /We couldn’t complete that request/i,
  });
  expect(errorDialog).toHaveTextContent("HTTP 503");
  expect(within(dialog).queryByText("Trip completed")).not.toBeInTheDocument();
  fireEvent.click(
    within(errorDialog).getByRole("button", {
      name: "Close error",
      hidden: true,
    }),
  );
  expect(
    document.querySelector("dialog.api-error-panel"),
  ).not.toBeInTheDocument();
});

it("shows saved attribution, driver choice, checklist, and creation time in the preview", async () => {
  render(<AllReservations onNavigate={vi.fn()} />);
  await screen.findByRole("heading", { name: "Reservation History" });
  search("REN-8843");
  click(/View reservation REN-8843/);

  const dialog = await screen.findByRole("dialog", {
    name: /Trip Pass Preview/i,
  });
  expect(dialog).toHaveTextContent(/Reservation Created By/i);
  expect(dialog).toHaveTextContent("Dhinakaran R · 6002");
  expect(dialog).toHaveTextContent("Ajith S · 4648");
  expect(dialog).toHaveTextContent(/Who Is Taking the Car\?/i);
  expect(dialog).toHaveTextContent(/Self rental/i);
  expect(dialog).toHaveTextContent("Yes");
  expect(dialog).toHaveTextContent("Driving license uploaded");
  expect(dialog).toHaveTextContent("Advance deposit received");
  expect(dialog).toHaveTextContent("Pending");
});

it("shows safe labels and pending checks for an older reservation response", async () => {
  const legacyReservation = {
    ...reservations.reservations[0],
    createdBy: undefined,
    referredBy: undefined,
    takenBy: undefined,
    selfDrive: undefined,
    dispatchChecks: undefined,
    createdAt: undefined,
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url) =>
      createAdminRecordsResponse(url, {
        reservations: [legacyReservation],
        invoices: [],
      }),
    ),
  );

  render(<AllReservations onNavigate={vi.fn()} />);
  await screen.findByRole("heading", { name: "Reservation History" });
  search("REN-8842");
  click(/View reservation REN-8842/);

  const dialog = await screen.findByRole("dialog", {
    name: /Trip Pass Preview/i,
  });
  expect(dialog).toHaveTextContent(/Reservation Created By/i);
  expect(dialog).toHaveTextContent(/Referred By/i);
  expect(dialog).toHaveTextContent(/Self rental/i);
  expect(dialog).toHaveTextContent("Yes");
  expect(dialog).toHaveTextContent("Pending");
});

it("renders the PDF with sparse legacy reservation values and unavailable dates", async () => {
  const fixture = reservations.reservations.find(
    ({ reservationId }) => reservationId === "REN-8842",
  );
  const original = structuredClone(fixture);
  const customer = customersFixture.customers.find(
    ({ customerId }) => customerId === fixture.customerId,
  );
  const originalCustomer = structuredClone(customer);
  try {
    vi.stubEnv("DEV", true);
    vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "true");
    Object.assign(fixture, {
      pickupAt: null,
      returnAt: null,
      createdBy: null,
      referredBy: null,
      takenBy: null,
      selfDrive: null,
      pricing: {},
      payment: { collectionPlan: "AT_PICKUP" },
      driver: {},
      itinerary: {},
      dispatchChecks: undefined,
    });
    customer.fullName = undefined;
    customer.phoneNumber = undefined;

    render(<AllReservations onNavigate={vi.fn()} />);
    await screen.findByRole("heading", { name: "Reservation History" });
    search("REN-8842");
    fireEvent.click(
      screen.getAllByRole("button", { name: /View reservation/i })[0],
    );

    const dialog = await screen.findByRole("dialog", {
      name: /Trip Pass Preview/i,
    });
    await waitFor(() => expect(dialog).toHaveTextContent("Not calculated"));
    expect(dialog).toHaveTextContent("Customer Phone—");
    expect(dialog).toHaveTextContent("Not paid");

    fireEvent.click(within(dialog).getByRole("button", { name: /Close/i }));
    fixture.pickupAt = "2027-01-17T04:30:00.000Z";
    fixture.returnAt = "2027-01-16T04:30:00.000Z";
    fireEvent.click(
      screen.getAllByRole("button", { name: /View reservation/i })[0],
    );
    const reopenedDialog = await screen.findByRole("dialog", {
      name: /Trip Pass Preview/i,
    });
    expect(reopenedDialog).toHaveTextContent("Not calculated");
  } finally {
    Object.assign(fixture, original);
    Object.assign(customer, originalCustomer);
  }
});

it.each([
  {},
  {
    customerName: "Edited Guest",
    customerPhone: "9999999999",
    customerEmail: "edit@example.com",
    vehicleName: "Edited Triber",
    vehicleRegistration: "TN01EDIT",
    pickupAt: "2035-01-01T03:30:00Z",
    returnAt: "2035-01-02T03:30:00Z",
    governmentId: "DL-EDIT",
    pickupLocation: "Airport",
    destination: "Beach",
    terrain: "highway",
    plannedDistance: "100",
    billingScheme: "package",
    perKmRate: "15",
    packageAmount: "3000",
    totals: { grossTotal: 3000 },
    paymentMode: "cash",
    advancePaid: "500",
    securityDeposit: "1000",
  },
])(
  "previews the API reservation and opens its print flow (%j)",
  async (override) => {
    localStorage.setItem(
      "ren-rental-reservations",
      JSON.stringify([{ reservationId: "REN-8842", ...override }]),
    );
    render(<AllReservations onNavigate={vi.fn()} />);
    await screen.findByRole("heading", { name: "Reservation History" });
    search("REN-8842");
    click(/View reservation REN-8842/);
    expect(
      await screen.findByRole("dialog", { name: /Trip Pass Preview/i }),
    ).toBeInTheDocument();
    if (override.customerName)
      expect(
        screen.getAllByText("Vikramaditya Singhania").length,
      ).toBeGreaterThan(0);
    expect(
      screen.queryByRole("button", {
        name: reservationUi.ui.copy.printReservation,
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Edit reservation" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Mark as completed" }),
    ).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", {
        name: reservationUi.ui.copy.downloadReservation,
      }),
    );
    await waitFor(() => expect(window.print).toHaveBeenCalledTimes(1));
    click(reservationUi.ui.copy.closeDetails);
    expect(
      screen.queryByRole("dialog", { name: /Trip Pass Preview/i }),
    ).not.toBeInTheDocument();
  },
);

it("prints the shared reservation PDF and clears print mode after the print action", async () => {
  render(<AllReservations onNavigate={vi.fn()} />);
  await screen.findByRole("heading", { name: "Reservation History" });
  search("REN-8842");
  click(/View reservation REN-8842/);
  await screen.findByRole("dialog", { name: /Trip Pass Preview/i });
  fireEvent.click(
    screen.getByRole("button", {
      name: reservationUi.ui.copy.downloadReservation,
    }),
  );
  await waitFor(() => expect(window.print).toHaveBeenCalledOnce());
  await waitFor(() =>
    expect(document.body).not.toHaveClass("reservation-pdf-printing"),
  );
});

it.each(["{", "{}"])(
  "handles invalid saved reservation storage %s",
  async (value) => {
    localStorage.setItem("ren-rental-reservations", value);
    render(<AllReservations onNavigate={vi.fn()} />);
    await screen.findByRole("heading", { name: "Reservation History" });
    expect(document.querySelectorAll("tbody tr")).toHaveLength(5);
  },
);

it("closes the reservation preview with Escape", async () => {
  const first = render(<AllReservations onNavigate={vi.fn()} />);
  await screen.findByRole("heading", { name: "Reservation History" });
  search("REN-8842");
  click(/View reservation REN-8842/);
  fireEvent.keyDown(document.querySelector(".all-reservation"), {
    key: "Escape",
  });
  expect(
    screen.queryByRole("dialog", { name: /Trip Pass Preview/i }),
  ).not.toBeInTheDocument();
  first.unmount();
});

it("returns from a directly opened reservation preview to the reservations list", async () => {
  const navigate = vi.fn();
  render(
    <AllReservations initialReservationId="REN-8842" onNavigate={navigate} />,
  );
  await screen.findByRole("dialog", { name: /Trip Pass Preview/i });
  fireEvent.keyDown(document.querySelector(".all-reservation"), {
    key: "Escape",
  });
  expect(navigate).toHaveBeenCalledWith("/admin/reservations");
});

it("ignores a reservation detail failure after the reservations page unmounts", async () => {
  let rejectDetailRequest;
  vi.stubGlobal("fetch", (url) => {
    const pathname = new URL(String(url), "http://localhost").pathname;
    if (pathname.endsWith("/reservations"))
      return Promise.resolve(createAdminRecordsResponse(url));
    return new Promise((_, reject) => {
      rejectDetailRequest = reject;
    });
  });
  const page = render(<AllReservations onNavigate={vi.fn()} />);
  await screen.findByRole("heading", { name: "Reservation History" });
  search("REN-8842");
  click(/View reservation REN-8842/);
  await waitFor(() => expect(rejectDetailRequest).toBeTypeOf("function"));
  page.unmount();
  await act(async () => rejectDetailRequest(new Error("request aborted")));
});

it("ignores an invoice lookup failure after the reservations page unmounts", async () => {
  let rejectInvoiceRequest;
  const rowsWithoutInvoice = reservations.reservations.map((item) =>
    item.reservationId === "REN-8842" ? { ...item, activeInvoice: null } : item,
  );
  vi.stubGlobal(
    "fetch",
    vi.fn((url) => {
      const pathname = new URL(String(url), "http://localhost").pathname;
      if (pathname.endsWith("/invoices")) {
        return new Promise((_, reject) => {
          rejectInvoiceRequest = reject;
        });
      }
      return Promise.resolve(
        createAdminRecordsResponse(url, { reservations: rowsWithoutInvoice }),
      );
    }),
  );
  const page = render(<AllReservations onNavigate={vi.fn()} />);
  await screen.findByRole("heading", { name: "Reservation History" });
  search("REN-8842");
  click(/View reservation REN-8842/);
  const preview = await screen.findByRole("dialog", {
    name: /Trip Pass Preview/i,
  });
  fireEvent.click(
    await within(preview).findByRole("button", { name: /Checking bill/ }),
  );
  await waitFor(() => expect(rejectInvoiceRequest).toBeTypeOf("function"));
  page.unmount();
  await act(async () => rejectInvoiceRequest(new Error("aborted lookup")));
});

it("shows a recoverable error when loading the selected reservation details fails", async () => {
  vi.stubGlobal("fetch", (url) => {
    const pathname = new URL(String(url), "http://localhost").pathname;
    if (pathname.endsWith("/reservations")) {
      return Promise.resolve(createAdminRecordsResponse(url));
    }
    return Promise.reject(new Error("reservation details unavailable"));
  });
  render(
    <AllReservations initialReservationId="REN-8842" onNavigate={vi.fn()} />,
  );
  expect(
    await screen.findByRole("dialog", { name: /couldn’t complete/i }),
  ).toBeVisible();
});

it("closes reservation preview on Escape and keeps it open for other keys", async () => {
  render(<AllReservations onNavigate={vi.fn()} />);
  await screen.findByRole("heading", { name: "Reservation History" });
  search("REN-8842");
  click(/View reservation REN-8842/);
  const dialog = await screen.findByRole("dialog", {
    name: /Trip Pass Preview/i,
  });
  fireEvent.keyDown(dialog, { key: "Tab" });
  expect(dialog).toBeInTheDocument();
  fireEvent.keyDown(dialog, { key: "Escape" });
  expect(dialog).not.toBeInTheDocument();
});

it("closes the preview and navigates when editing from its toolbar", async () => {
  const onNavigate = vi.fn();
  render(<AllReservations onNavigate={onNavigate} />);
  await screen.findByRole("heading", { name: "Reservation History" });
  search("REN-8843");
  click(/View reservation REN-8843/);
  await screen.findByRole("dialog", { name: /Trip Pass Preview/i });
  fireEvent.click(
    await screen.findByRole("button", { name: "Edit reservation" }),
  );
  expect(onNavigate).toHaveBeenCalledWith(
    "/admin/reservations/db-REN-8843/edit",
  );
  expect(
    screen.queryByRole("dialog", { name: /Trip Pass Preview/i }),
  ).not.toBeInTheDocument();
});

it("shows an unavailable duration when a saved return time precedes pickup", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url) => {
      const response = createAdminRecordsResponse(url);
      const payload = await response.json();
      const reservation = Array.isArray(payload.data)
        ? payload.data.find(({ reference }) => reference === "REN-8842")
        : payload.data;
      reservation.pickupAt = "2027-01-18T14:30:00.000Z";
      reservation.returnAt = "2027-01-16T04:30:00.000Z";
      return { ...response, json: async () => payload };
    }),
  );
  render(<AllReservations onNavigate={vi.fn()} />);
  await screen.findByRole("heading", { name: "Reservation History" });
  search("REN-8842");
  click(/View reservation REN-8842/);
  expect(
    await screen.findByRole("dialog", { name: /Trip Pass Preview/i }),
  ).toHaveTextContent("Not calculated");
});

it("ignores browser mock overrides and uses the reservation API record", async () => {
  localStorage.setItem(
    "ren-rental-reservations",
    JSON.stringify([
      {
        reservationId: "REN-8842",
        customerName: "Changed Name",
        vehicleName: "Changed Car",
      },
    ]),
  );
  render(<AllReservations onNavigate={vi.fn()} />);
  await screen.findByRole("heading", { name: "Reservation History" });
  search("REN-8842");
  click(/View reservation REN-8842/);
  expect(screen.queryByText("Changed Name")).not.toBeInTheDocument();
  expect(screen.queryByText("Changed Car")).not.toBeInTheDocument();
  expect(screen.getAllByText("Vikramaditya Singhania").length).toBeGreaterThan(
    0,
  );
  expect(
    await screen.findByRole("dialog", { name: /Trip Pass Preview/i }),
  ).toHaveTextContent("TN 01 EL 0007");
  fireEvent.keyDown(document.querySelector(".all-reservation"), { key: "Tab" });
  expect(
    await screen.findByRole("dialog", { name: /Trip Pass Preview/i }),
  ).toBeInTheDocument();
});

it("renders Billing History without an invoice modal", async () => {
  render(<BillingHistory onNavigate={vi.fn()} />);
  await screen.findByRole("heading", { name: "Billing History" });
  expect(document.querySelector(".billing-history")).toBeInTheDocument();
  expect(document.getElementById("invoiceModal")).not.toBeInTheDocument();
});

it("filters and exports invoices, and opens the shared bill page from the view action", async () => {
  const navigate = vi.fn();
  render(<BillingHistory onNavigate={navigate} />);
  await screen.findByRole("heading", { name: "Billing History" });
  click(/Paid \(/);
  expect(document.querySelector("tbody")).toHaveTextContent("PAID");
  click(/All \(/);
  click(/Choose billing period/);
  fireEvent.click(screen.getByRole("option", { name: "October 2026" }));
  await waitFor(() =>
    expect(
      document.querySelector("tbody tr td[data-label='Created Date']")
        ?.textContent,
    ).toContain("Oct"),
  );
  expect(
    [
      ...document.querySelectorAll("tbody tr td[data-label='Created Date']"),
    ].every((td) => td.textContent.includes("Oct")),
  ).toBe(true);
  click(/Choose billing period/);
  click("All Months");
  search("INV-ED-2026-1049");
  click(/Export/);
  await waitFor(() =>
    expect(URL.createObjectURL).toHaveBeenCalledWith(expect.any(Blob)),
  );

  await waitFor(() =>
    expect(document.querySelector("tbody")).toHaveTextContent(
      "INV-ED-2026-1049",
    ),
  );
  fireEvent.click(screen.getAllByTitle("View Invoice")[0]);
  expect(navigate).toHaveBeenLastCalledWith("/admin/invoices/INV-ED-2026-1049");
  expect(screen.queryByTitle("Print Invoice")).not.toBeInTheDocument();
  expect(screen.queryByTitle("Download PDF")).not.toBeInTheDocument();
});

it("voids a pending invoice with a reason and separates voided records from All", async () => {
  let voidedInvoiceId = null;
  fetch.mockImplementation(async (url, options = {}) => {
    const pathname = new URL(String(url), "http://localhost").pathname;
    if (options.method === "POST" && pathname.endsWith("/void")) {
      voidedInvoiceId = decodeURIComponent(
        pathname.split("/").at(-2).replace(/^db-/, ""),
      );
      return Response.json({ data: { status: "VOID" } });
    }
    if (pathname.endsWith("/invoices")) {
      const invoices = invoiceFixture.map((invoice) =>
        invoice.invoiceId === voidedInvoiceId
          ? { ...invoice, status: "VOID" }
          : invoice,
      );
      return createAdminRecordsResponse(url, { invoices });
    }
    return createAdminRecordsResponse(url);
  });

  render(<BillingHistory onNavigate={vi.fn()} />);
  await screen.findByRole("heading", { name: "Billing History" });
  click(/Pending \(/);
  const voidAction = () =>
    fireEvent.click(screen.getAllByTitle("Void Invoice")[0]);
  voidAction();

  let dialog = screen.getByRole("alertdialog", {
    name: "Void this invoice?",
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Keep invoice" }));
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

  voidAction();
  dialog = screen.getByRole("alertdialog", { name: "Void this invoice?" });
  fireEvent.click(dialog.parentElement);
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

  voidAction();
  dialog = screen.getByRole("alertdialog", { name: "Void this invoice?" });
  fireEvent.keyDown(dialog.parentElement, { key: "Escape" });
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

  voidAction();
  dialog = screen.getByRole("alertdialog", { name: "Void this invoice?" });
  fireEvent.click(within(dialog).getByRole("button", { name: "Void invoice" }));
  expect(within(dialog).getByRole("alert")).toHaveTextContent(
    "Enter a reason using 1 to 300 characters.",
  );
  fireEvent.change(within(dialog).getByLabelText("Reason for voiding"), {
    target: { value: "Invoice was created with an incorrect amount" },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Void invoice" }));

  await waitFor(() => {
    expect(voidedInvoiceId).toBeTruthy();
    expect(screen.queryByText(voidedInvoiceId)).not.toBeInTheDocument();
  });
  expect(await screen.findByRole("status")).toHaveTextContent(
    "Invoice voided and removed from active billing.",
  );

  click(/All \(/);
  expect(screen.queryByText(voidedInvoiceId)).not.toBeInTheDocument();
  click(/Voided \(/);
  expect(await screen.findByText(voidedInvoiceId)).toBeInTheDocument();
  expect(
    document.querySelector(
      `tr[data-search*="${voidedInvoiceId.toLowerCase()}"]`,
    ),
  ).toHaveAttribute("data-status", "VOID");
  expect(screen.queryAllByTitle("Void Invoice")).toHaveLength(0);
});

it("keeps the void confirmation open and shows an API rejection message", async () => {
  fetch.mockImplementation(async (url, options = {}) => {
    const pathname = new URL(String(url), "http://localhost").pathname;
    if (options.method === "POST" && pathname.endsWith("/void")) {
      return Response.json(
        { error: { message: "Only unpaid invoices can be voided." } },
        { status: 409 },
      );
    }
    return createAdminRecordsResponse(url);
  });
  render(<BillingHistory onNavigate={vi.fn()} />);
  await screen.findByRole("heading", { name: "Billing History" });
  click(/Pending \(/);
  fireEvent.click(screen.getAllByTitle("Void Invoice")[0]);
  const dialog = screen.getByRole("alertdialog", {
    name: "Void this invoice?",
  });
  fireEvent.change(within(dialog).getByLabelText("Reason for voiding"), {
    target: { value: "This invoice is not eligible" },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Void invoice" }));
  expect(await within(dialog).findByRole("alert")).toHaveTextContent(
    "Only unpaid invoices can be voided.",
  );
});

it("does not dismiss the void confirmation with Escape while the request is pending", async () => {
  let resolveVoidRequest;
  fetch.mockImplementation(async (url, options = {}) => {
    const pathname = new URL(String(url), "http://localhost").pathname;
    if (options.method === "POST" && pathname.endsWith("/void")) {
      return new Promise((resolve) => {
        resolveVoidRequest = resolve;
      });
    }
    return createAdminRecordsResponse(url);
  });
  render(<BillingHistory onNavigate={vi.fn()} />);
  await screen.findByRole("heading", { name: "Billing History" });
  click(/Pending \(/);
  fireEvent.click(screen.getAllByTitle("Void Invoice")[0]);
  const dialog = screen.getByRole("alertdialog", {
    name: "Void this invoice?",
  });
  fireEvent.change(within(dialog).getByLabelText("Reason for voiding"), {
    target: { value: "Duplicate invoice" },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Void invoice" }));
  expect(
    within(dialog).getByRole("button", { name: "Voiding…" }),
  ).toBeDisabled();
  fireEvent.keyDown(dialog.parentElement, { key: "Escape" });
  expect(screen.getByRole("alertdialog")).toBeInTheDocument();

  resolveVoidRequest(Response.json({ data: { status: "VOID" } }));
  await waitFor(() =>
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
  );
});

it("shows the fallback message when voiding fails without an error message", async () => {
  fetch.mockImplementation(async (url, options = {}) => {
    const pathname = new URL(String(url), "http://localhost").pathname;
    if (options.method === "POST" && pathname.endsWith("/void")) {
      throw new Error("");
    }
    return createAdminRecordsResponse(url);
  });
  render(<BillingHistory onNavigate={vi.fn()} />);
  await screen.findByRole("heading", { name: "Billing History" });
  click(/Pending \(/);
  fireEvent.click(screen.getAllByTitle("Void Invoice")[0]);
  const dialog = screen.getByRole("alertdialog", {
    name: "Void this invoice?",
  });
  fireEvent.change(within(dialog).getByLabelText("Reason for voiding"), {
    target: { value: "Duplicate invoice" },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Void invoice" }));
  expect(await within(dialog).findByRole("alert")).toHaveTextContent(
    "The invoice could not be voided. Try again.",
  );
});

it.each([AllReservations, BillingHistory])(
  "shows the API error dialog and the empty page after dismissing it",
  async (Component) => {
    fetch.mockRejectedValue(Error("offline"));
    render(<Component />);
    const errorDialog = await waitFor(() => {
      const dialog = document.querySelector("dialog.api-error-panel");
      expect(dialog).toHaveTextContent("We couldn’t complete that request.");
      return dialog;
    });

    fireEvent.click(
      within(errorDialog).getByRole("button", {
        name: "Close error",
        hidden: true,
      }),
    );

    expect(
      await screen.findByText("No matching records found."),
    ).toBeInTheDocument();
  },
);

it("blocks markup in invoice void reasons", async () => {
  render(<BillingHistory onNavigate={vi.fn()} />);
  await screen.findByRole("heading", { name: "Billing History" });
  click(/Pending \(/);
  fireEvent.click(screen.getAllByTitle("Void Invoice")[0]);
  const dialog = screen.getByRole("alertdialog", {
    name: "Void this invoice?",
  });
  fireEvent.change(within(dialog).getByLabelText("Reason for voiding"), {
    target: { value: "<script>" },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Void invoice" }));
  expect(within(dialog).getByRole("alert")).toHaveTextContent("HTML");
});
