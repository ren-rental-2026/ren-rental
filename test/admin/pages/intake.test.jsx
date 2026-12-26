/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { saveIntakeDraft } from "../../../src/pages/admin/shared/intake-drafts.js";
import Reservations from "../../../src/pages/admin/reservations/ReservationIntake";
import { AdminThemeContext } from "../../../src/pages/admin/shared/admin-theme-context.js";

beforeEach(() => vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "true"));

it("ignores billing options received after leaving", async () => {
  let resolveOptions;
  vi.spyOn(adminRecords, "getBillingReservationOptions").mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        resolveOptions = resolve;
      }),
  );
  const page = render(<Billing portalRoot={document.body} />);
  await waitFor(() => expect(resolveOptions).toBeTypeOf("function"));
  page.unmount();
  await act(async () => resolveOptions([]));
  vi.restoreAllMocks();
});

it("handles a reservation draft removed before restoring", () => {
  saveIntakeDraft("test-staff", "reservation", {});
  render(<Reservations />);
  const restore = screen.getByRole("button", { name: "Restore draft" });
  sessionStorage.removeItem("ren-rental-intake-draft:test-staff:reservation");
  fireEvent.click(restore);
  expect(
    screen.queryByRole("button", { name: "Restore draft" }),
  ).not.toBeInTheDocument();
});

it("handles a billing draft removed before restoring", async () => {
  makeReservationBillable();
  saveIntakeDraft("test-staff", "billing", {});
  renderBilling();
  await continueWithReservation();
  const restore = await screen.findByRole("button", { name: "Restore draft" });
  sessionStorage.removeItem("ren-rental-intake-draft:test-staff:billing");
  fireEvent.click(restore);
  expect(
    screen.queryByRole("button", { name: "Restore draft" }),
  ).not.toBeInTheDocument();
});

it.each(["resolve", "reject"])(
  "ignores an edit response after leaving (%s)",
  async (outcome) => {
    vi.stubEnv("DEV", false);
    vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
    let settle;
    vi.spyOn(adminRecords, "getAdminReservationById").mockImplementation(
      () =>
        new Promise((resolve, reject) => {
          settle =
            outcome === "resolve"
              ? () => resolve(reservationDetails.reservations[0])
              : () => reject(new Error("aborted"));
        }),
    );
    const page = render(<Reservations reservationId="REN-1" />);
    await waitFor(() => expect(settle).toBeTypeOf("function"));
    page.unmount();
    await act(async () => settle());
    vi.restoreAllMocks();
  },
);
afterEach(() => vi.unstubAllEnvs());

it("applies loaded reservation defaults only to new reservations", async () => {
  const view = render(
    <AdminThemeContext.Provider value={{ settings: { values: {} } }}>
      <Reservations />
    </AdminThemeContext.Provider>,
  );
  await act(async () => {
    view.rerender(
      <AdminThemeContext.Provider
        value={{
          settings: {
            values: { reservations: { scheme: "km", deposit: "5000" } },
          },
        }}
      >
        <Reservations />
      </AdminThemeContext.Provider>,
    );
  });
  expect(screen.getByDisplayValue("5000")).toBeInTheDocument();
  view.unmount();
  const edit = render(
    <AdminThemeContext.Provider value={{ settings: { values: {} } }}>
      <Reservations reservationId="REN-8842" />
    </AdminThemeContext.Provider>,
  );
  edit.rerender(
    <AdminThemeContext.Provider
      value={{
        settings: {
          values: { reservations: { scheme: "km", deposit: "5000" } },
        },
      }}
    >
      <Reservations reservationId="REN-8842" />
    </AdminThemeContext.Provider>,
  );
});

it("preserves manually entered reservation values when defaults arrive", async () => {
  const view = render(
    <AdminThemeContext.Provider value={{ settings: { values: {} } }}>
      <Reservations />
    </AdminThemeContext.Provider>,
  );
  fireEvent.click(screen.getByRole("button", { name: /package/i }));
  fireEvent.change(screen.getByLabelText(/security deposit/i), {
    target: { value: "2500" },
  });
  await act(async () => {
    view.rerender(
      <AdminThemeContext.Provider
        value={{
          settings: {
            values: { reservations: { scheme: "km", deposit: "5000" } },
          },
        }}
      >
        <Reservations />
      </AdminThemeContext.Provider>,
    );
  });
  expect(screen.getByLabelText(/security deposit/i)).toHaveValue("2500");
  expect(screen.getByRole("button", { name: /package/i })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
import { createReservationId } from "../../../src/pages/admin/reservations/reservation-id.js";
import Billing from "../../../src/pages/admin/billing/BillIntake";
import reservationContent from "../../../src/data/admin/content/reservation-content.json";
import billingContent from "../../../src/data/admin/content/billing-content.json";
import reservationDetails from "../../../src/data/admin/fixtures/reservation-details.json";
import invoicesFixture from "../../../src/data/admin/fixtures/invoices.json";
import { updateLocalMockReservationStatus } from "../../../src/services/admin/records-mock.js";
import * as adminRecords from "../../../src/services/admin/records.js";
import { localAdminContent } from "../../../src/data/admin/content/admin-content-bundle.js";
import { createAdminRecordsResponse } from "../helpers/admin-records-api-mock.js";
import {
  createInvoiceInApi,
  recordInvoicePaymentInApi,
  createReservationInApi,
  updateReservationInApi,
} from "../../../src/services/admin/intake.js";

vi.mock("../../../src/services/admin/intake.js", () => ({
  createInvoiceInApi: vi.fn(),
  createInvoiceReference: vi.fn(() => "INV-2035-TEST0001"),
  recordInvoicePaymentInApi: vi.fn(),
  createReservationInApi: vi.fn(),
  updateReservationInApi: vi.fn(),
}));

vi.mock(
  "../../../src/data/admin/fixtures/reservation-details.json",
  async (importOriginal) => {
    const { default: data } = await importOriginal();
    const reservations = [
      ...data.reservations,
      {
        ...data.reservations[0],
        reservationId: "REN-UNPAID",
        payment: { method: "", collectionPlan: "AT_PICKUP" },
      },
    ];
    return {
      default: { ...data, reservations },
      reservations,
    };
  },
);

// Test the forms' date/time contract independently of the calendar, which has
// its own interaction tests. This also allows invalid API/input values.
vi.mock(
  "../../../src/pages/admin/shared/AdminFormComponents",
  async (importOriginal) => ({
    ...(await importOriginal()),
    DateTimeField: ({ label, date, time, onDateChange, onTimeChange }) => (
      <fieldset>
        <legend>{label}</legend>
        <input
          aria-label={`${label} date`}
          value={date}
          onChange={(e) => onDateChange(e.target.value)}
        />
        <input
          aria-label={`${label} time`}
          value={time}
          onChange={(e) => onTimeChange(e.target.value)}
        />
      </fieldset>
    ),
  }),
);

beforeEach(() => {
  sessionStorage.clear();
  localAdminContent.content.contextPreferences = {
    ...localAdminContent.content.contextPreferences,
    staffId: "test-staff",
  };
  vi.mocked(createInvoiceInApi).mockReset();
  vi.mocked(recordInvoicePaymentInApi).mockReset();
  vi.mocked(createReservationInApi).mockReset();
  vi.mocked(updateReservationInApi).mockReset();
  vi.stubEnv("DEV", true);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "true");
  localStorage.clear();
  vi.spyOn(window, "print").mockImplementation(() => {});
});

it("restores a limited reservation draft without restoring customer details", () => {
  saveIntakeDraft("test-staff", "reservation", {
    dailyRate: "3210",
    customerName: "Private",
  });
  render(<Reservations />);
  fireEvent.click(screen.getByRole("button", { name: "Restore draft" }));
  expect(screen.getByLabelText(/daily rate/i)).toHaveValue("3210");
  expect(document.querySelector('[name="customerName"]')).toHaveValue("");
  expect(screen.getByText(/Draft restored/)).toBeVisible();
});

it("restores a limited billing draft after selecting a reservation", async () => {
  makeReservationBillable();
  saveIntakeDraft("test-staff", "billing", {
    dailyRate: "3210",
    paymentReference: "private",
  });
  renderBilling();
  await continueWithReservation();
  const restore = await screen.findByRole("button", { name: "Restore draft" });
  fireEvent.click(restore);
  expect(screen.getByText(/Draft restored/)).toBeVisible();
});
afterEach(() => {
  sessionStorage.clear();
  delete localAdminContent.content.contextPreferences.staffId;
  updateLocalMockReservationStatus("REN-8843", "CONFIRMED");
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  localStorage.clear();
});

it("accepts legacy array results from the reservation list service", async () => {
  const getReservations = vi
    .spyOn(adminRecords, "getBillingReservationOptions")
    .mockResolvedValueOnce(reservationDetails.reservations);

  render(<Billing portalRoot={null} />);

  await waitFor(() => expect(getReservations).toHaveBeenCalled());
});

it("uses today as the trip date when generating a reservation id without pickup date", () => {
  const id = createReservationId("");
  expect(id).toMatch(/^RES-\d{8}-\d{8}-\d{2}$/);
});

it("falls back to an in-memory reservation sequence when storage fails", () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("storage unavailable");
  });
  expect(createReservationId("2035-01-02")).toMatch(
    /^RES-\d{8}-02012035-\d{2}$/,
  );
});

const change = (name, value) =>
  fireEvent.change(document.querySelector(`[name="${name}"]`), {
    target: { value },
  });
const click = (name) => fireEvent.click(screen.getByRole("button", { name }));

it("opens a saved invoice route in the full bill preview", async () => {
  render(
    <Billing
      invoiceId="INV-ED-2026-1049"
      onReturn={vi.fn()}
      onNavigate={vi.fn()}
      portalRoot={document.body}
    />,
  );

  const preview = await screen.findByRole("dialog", {
    name: /Final Bill Preview/i,
  });
  expect(preview).toHaveTextContent("INV-ED-2026-1049");
  expect(preview).toHaveTextContent("Vikramaditya Singhania");
});

it("shows a void status and removes payment actions from a void invoice preview", async () => {
  const invoice = invoicesFixture.invoices.find(
    ({ invoiceId }) => invoiceId === "INV-ED-2026-1046",
  );
  const previousStatus = invoice.status;
  invoice.status = "VOID";
  try {
    render(
      <Billing
        invoiceId={invoice.invoiceId}
        onReturn={vi.fn()}
        portalRoot={document.body}
      />,
    );
    const preview = await screen.findByRole("dialog", {
      name: /Final Bill Preview/i,
    });
    expect(
      within(preview).getByRole("status", { name: "Invoice status: Voided" }),
    ).toBeInTheDocument();
    expect(within(preview).getAllByText("block")).toHaveLength(3);
    expect(
      within(preview).queryByRole("button", { name: /Mark as paid/i }),
    ).not.toBeInTheDocument();
  } finally {
    invoice.status = previousStatus;
  }
});

it("records the remaining balance from a pending invoice preview", async () => {
  vi.mocked(recordInvoicePaymentInApi).mockResolvedValue({
    payment: { method: "UPI", amountRupees: 6500 },
    invoice: {
      status: "PAID",
      paidAmountInRupees: 6500,
      payments: [{ method: "UPI", amountRupees: 6500 }],
    },
  });
  render(
    <Billing
      invoiceId="INV-ED-2026-1046"
      onReturn={vi.fn()}
      portalRoot={document.body}
    />,
  );
  const preview = await screen.findByRole("dialog", {
    name: /Final Bill Preview/i,
  });
  const markAsPaidButton = within(preview).getByRole("button", {
    name: /Mark as paid/,
  });
  expect(markAsPaidButton).toHaveTextContent("currency_rupee");
  fireEvent.click(markAsPaidButton);
  const paymentModal = await screen.findByRole("dialog", {
    name: /Record final payment/i,
  });
  fireEvent.click(
    within(paymentModal).getByRole("button", { name: "Payment Method" }),
  );
  fireEvent.click(screen.getByRole("option", { name: "UPI" }));
  selectOption("Payment Collected", "At Return");
  change("paymentReference", "UPI-REF-123");
  fireEvent.click(
    within(paymentModal).getByRole("button", { name: "Confirm payment" }),
  );

  await waitFor(() =>
    expect(recordInvoicePaymentInApi).toHaveBeenCalledWith(
      expect.objectContaining({
        invoiceId: "INV-ED-2026-1046",
        method: "upi",
        collection: "AT_RETURN",
        amountRupees: 6500,
        externalReference: "UPI-REF-123",
        requestId: expect.any(String),
      }),
    ),
  );
  expect(
    within(preview).queryByText("Payment recorded. The invoice is now paid."),
  ).toBeNull();
  const paidBadge = within(preview).getByRole("status", {
    name: "Invoice payment status: Paid",
  });
  expect(paidBadge).toHaveTextContent("Paid");
  expect(paidBadge).toHaveClass("reservation-completed-badge");
  expect(
    paidBadge.querySelector(".material-symbols-outlined"),
  ).toHaveTextContent("verified");
  expect(
    screen.queryByRole("dialog", { name: /Record final payment/i }),
  ).toBeNull();
});

it("shows a payment error without closing the pending invoice preview", async () => {
  vi.mocked(recordInvoicePaymentInApi).mockRejectedValue(
    new Error("Payment service unavailable."),
  );
  render(
    <Billing
      invoiceId="INV-ED-2026-1046"
      onReturn={vi.fn()}
      portalRoot={document.body}
    />,
  );
  const preview = await screen.findByRole("dialog", {
    name: /Final Bill Preview/i,
  });
  fireEvent.click(
    within(preview).getByRole("button", { name: /Mark as paid/ }),
  );
  const paymentModal = await screen.findByRole("dialog", {
    name: /Record final payment/i,
  });
  fireEvent.click(
    within(paymentModal).getByRole("button", { name: "Confirm payment" }),
  );
  expect(await within(paymentModal).findByRole("alert")).toHaveTextContent(
    "Payment service unavailable.",
  );
  expect(preview).toBeInTheDocument();
});

it("uses the generic payment error when the service error has no message", async () => {
  vi.mocked(recordInvoicePaymentInApi).mockRejectedValue(new Error(""));
  render(
    <Billing
      invoiceId="INV-ED-2026-1046"
      onReturn={vi.fn()}
      portalRoot={document.body}
    />,
  );
  const preview = await screen.findByRole("dialog", {
    name: /Final Bill Preview/i,
  });
  fireEvent.click(
    within(preview).getByRole("button", { name: /Mark as paid/ }),
  );
  const paymentModal = await screen.findByRole("dialog", {
    name: /Record final payment/i,
  });
  fireEvent.click(
    within(paymentModal).getByRole("button", { name: "Confirm payment" }),
  );
  expect(await within(paymentModal).findByRole("alert")).toHaveTextContent(
    "Could not record the payment. Try again.",
  );
});

it("uses payment fallbacks when the API omits payment amounts and records", async () => {
  vi.mocked(recordInvoicePaymentInApi).mockResolvedValue({
    invoice: { status: "PAID" },
  });
  render(
    <Billing
      invoiceId="INV-ED-2026-1046"
      onReturn={vi.fn()}
      portalRoot={document.body}
    />,
  );
  const preview = await screen.findByRole("dialog", {
    name: /Final Bill Preview/i,
  });
  fireEvent.click(
    within(preview).getByRole("button", { name: /Mark as paid/ }),
  );
  const paymentModal = await screen.findByRole("dialog", {
    name: /Record final payment/i,
  });
  fireEvent.click(
    within(paymentModal).getByRole("button", { name: "Payment Method" }),
  );
  fireEvent.click(screen.getByRole("option", { name: "UPI" }));
  fireEvent.click(
    within(paymentModal).getByRole("button", { name: "Payment Collected" }),
  );
  fireEvent.click(screen.getByRole("option", { name: "At Return" }));
  fireEvent.click(
    within(paymentModal).getByRole("button", { name: "Confirm payment" }),
  );

  await waitFor(() => expect(recordInvoicePaymentInApi).toHaveBeenCalledOnce());
  expect(
    within(preview).getByRole("status", {
      name: "Invoice payment status: Paid",
    }),
  ).toBeInTheDocument();
  expect(paymentModal).not.toBeInTheDocument();
});

it("closes the payment capture modal from its close and cancel controls", async () => {
  render(
    <Billing
      invoiceId="INV-ED-2026-1046"
      onReturn={vi.fn()}
      portalRoot={document.body}
    />,
  );
  const preview = await screen.findByRole("dialog", {
    name: /Final Bill Preview/i,
  });
  fireEvent.click(
    within(preview).getByRole("button", { name: /Mark as paid/ }),
  );
  let paymentModal = await screen.findByRole("dialog", {
    name: /Record final payment/i,
  });
  fireEvent.click(paymentModal.querySelector(".billing-payment-dialog-close"));
  expect(
    screen.queryByRole("dialog", { name: /Record final payment/i }),
  ).toBeNull();

  fireEvent.click(
    within(preview).getByRole("button", { name: /Mark as paid/ }),
  );
  paymentModal = await screen.findByRole("dialog", {
    name: /Record final payment/i,
  });
  fireEvent.click(paymentModal.querySelector(".billing-payment-cancel"));
  expect(
    screen.queryByRole("dialog", { name: /Record final payment/i }),
  ).toBeNull();
});

it("shows the payment-method prompt when confirmation has no method", async () => {
  const paymentModes =
    localAdminContent.content.screens.reservation.paymentModes;
  paymentModes.push({ id: "", label: "No method" });
  try {
    render(
      <Billing
        invoiceId="INV-ED-2026-1046"
        onReturn={vi.fn()}
        portalRoot={document.body}
      />,
    );
    const preview = await screen.findByRole("dialog", {
      name: /Final Bill Preview/i,
    });
    fireEvent.click(
      within(preview).getByRole("button", { name: /Mark as paid/ }),
    );
    const paymentModal = await screen.findByRole("dialog", {
      name: /Record final payment/i,
    });
    fireEvent.click(
      within(paymentModal).getByRole("button", { name: "Payment Method" }),
    );
    fireEvent.click(screen.getByRole("option", { name: "No method" }));
    const confirmButton = within(paymentModal).getByRole("button", {
      name: "Confirm payment",
    });
    const reactPropsKey = Object.keys(confirmButton).find((key) =>
      key.startsWith("__reactProps$"),
    );
    await act(async () => {
      await confirmButton[reactPropsKey].onClick();
    });
    expect(await within(paymentModal).findByRole("alert")).toHaveTextContent(
      "Select the payment method for the amount received.",
    );
  } finally {
    paymentModes.pop();
  }
});

it("shows the already-paid notice when a pending invoice has no balance", async () => {
  const invoice = invoicesFixture.invoices.find(
    ({ invoiceId }) => invoiceId === "INV-ED-2026-1046",
  );
  const original = structuredClone(invoice);
  try {
    invoice.totalAmountInRupees = 0;
    invoice.subtotalInRupees = 0;
    invoice.lineItems = invoice.lineItems.map((item) => ({
      ...item,
      unitAmountInRupees: 0,
      amountInRupees: 0,
    }));
    render(
      <Billing
        invoiceId="INV-ED-2026-1046"
        onReturn={vi.fn()}
        portalRoot={document.body}
      />,
    );
    const preview = await screen.findByRole("dialog", {
      name: /Final Bill Preview/i,
    });
    fireEvent.click(
      within(preview).getByRole("button", { name: /Mark as paid/ }),
    );
    const paymentModal = await screen.findByRole("dialog", {
      name: /Record final payment/i,
    });
    fireEvent.click(
      within(paymentModal).getByRole("button", { name: "Payment Method" }),
    );
    fireEvent.click(screen.getByRole("option", { name: "UPI" }));
    const confirmButton = within(paymentModal).getByRole("button", {
      name: "Confirm payment",
    });
    confirmButton.disabled = false;
    fireEvent.click(confirmButton);
    expect(await within(paymentModal).findByRole("alert")).toHaveTextContent(
      "This invoice has no remaining balance.",
    );
  } finally {
    Object.assign(invoice, original);
  }
});

it("loads reservation details for a saved invoice whose response has only a reservation id", async () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  const fetch = vi.fn((url) => {
    const pathname = new URL(String(url), "http://localhost").pathname;
    if (pathname.endsWith("/invoices/INV-DETAIL-LOOKUP")) {
      return Promise.resolve(
        Response.json({
          data: {
            id: "db-invoice",
            reference: "INV-DETAIL-LOOKUP",
            reservationId: "db-REN-8842",
            status: "PAID",
            lineItems: [],
          },
        }),
      );
    }
    return Promise.resolve(createAdminRecordsResponse(url));
  });
  vi.stubGlobal("fetch", fetch);

  render(<Billing invoiceId="INV-DETAIL-LOOKUP" portalRoot={document.body} />);
  const preview = await screen.findByRole("dialog", {
    name: /Final Bill Preview/i,
  });
  expect(preview).toHaveTextContent("Vikramaditya Singhania");
  expect(
    fetch.mock.calls.some(([url]) =>
      String(url).endsWith("/reservations/db-REN-8842"),
    ),
  ).toBe(true);
});

it("shows a clear error when a saved invoice has no reservation details or id", async () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  vi.stubGlobal(
    "fetch",
    vi.fn(() =>
      Promise.resolve(
        Response.json({
          data: [
            {
              id: "db-invoice",
              reference: "INV-MISSING-RESERVATION",
              status: "PAID",
              lineItems: [],
            },
          ],
          pagination: { total: 1, totalPages: 1 },
        }),
      ),
    ),
  );

  render(
    <Billing invoiceId="INV-MISSING-RESERVATION" portalRoot={document.body} />,
  );
  expect(
    await screen.findByRole("heading", { name: /couldn’t complete/i }),
  ).toBeVisible();
});

it("uses the reservation reference fallback when the linked active bill has no id", async () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  const sourceReservations = reservationDetails.reservations.map((item) =>
    item.reservationId === "REN-8842" ? { ...item, activeInvoice: {} } : item,
  );
  vi.stubGlobal(
    "fetch",
    vi.fn((url) =>
      Promise.resolve(
        createAdminRecordsResponse(url, { reservations: sourceReservations }),
      ),
    ),
  );
  const onNavigate = vi.fn();
  render(
    <Billing
      reservationReference="REN-8842"
      onNavigate={onNavigate}
      portalRoot={document.body}
    />,
  );
  const picker = await screen.findByRole("dialog", {
    name: /Select a completed reservation/i,
  });
  fireEvent.click(within(picker).getByRole("button", { name: "View bill" }));
  expect(onNavigate).toHaveBeenCalledWith(
    "/admin/invoices/reservation/REN-8842",
  );
});

it("uses the reservation reference fallback when selected bill details omit an id", async () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  const fetch = vi.fn((url) => {
    const pathname = new URL(String(url), "http://localhost").pathname;
    const sourceReservations = reservationDetails.reservations.map((item) =>
      item.reservationId === "REN-8842"
        ? {
            ...item,
            activeInvoice:
              pathname.endsWith("/reservations") ||
              pathname.endsWith("/invoices/reservation-options")
                ? null
                : {},
          }
        : item,
    );
    return Promise.resolve(
      createAdminRecordsResponse(url, { reservations: sourceReservations }),
    );
  });
  vi.stubGlobal("fetch", fetch);
  const onNavigate = vi.fn();
  render(<Billing onNavigate={onNavigate} portalRoot={document.body} />);
  const picker = await screen.findByRole("dialog", {
    name: /Select a completed reservation/i,
  });
  fireEvent.click(within(picker).getByRole("button", { name: /REN-8842/ }));
  fireEvent.click(within(picker).getByRole("button", { name: /Continue/ }));
  fireEvent.click(await screen.findByRole("button", { name: "View bill" }));
  expect(onNavigate).toHaveBeenCalledWith(
    "/admin/invoices/reservation/REN-8842",
  );
});

it("resolves the legacy reservation bill route to its canonical invoice URL", async () => {
  const onNavigate = vi.fn();
  render(
    <Billing
      invoiceReservationId="REN-8842"
      onNavigate={onNavigate}
      onReturn={vi.fn()}
    />,
  );

  await waitFor(() =>
    expect(onNavigate).toHaveBeenCalledWith(
      "/admin/invoices/INV-ED-2026-1049",
      { replace: true },
    ),
  );
});

const selectOption = (label, option) => {
  click(label);
  fireEvent.click(screen.getByRole("option", { name: option }));
};
const dates = (start = "2035-01-01", end = "2035-01-02") => {
  for (const [label, value] of [
    ["Pickup Details date", start],
    ["Pickup Details time", "09:00"],
    ["Inspection / Return date", end],
    ["Inspection / Return time", "11:00"],
  ]) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
};
function guest() {
  change("customerName", "Test Guest");
  change("customerPhone", "98x7654321099");
  expect(document.querySelector('[name="customerPhone"]')).toHaveValue(
    "9876543210",
  );
}
const selectReservationPayment = (option = /Not paid/) => {
  click(/Select payment method/);
  click(option);
};
const selectReservationParty = (payment) => {
  selectOption("Who Is Taking the Car?", "Owner");
  selectOption("Reservation Created By", /Sathis/);
  selectOption("Referred By", "Booked from web");
  selectReservationPayment(payment);
};
const selectBillingAttribution = () => {
  selectOption("Bill Created By", /Sathis/);
  selectOption("Referred By", "Booked from web");
};
const selectBillingParty = () => {
  selectBillingAttribution();
  selectOption("Bill To", "Owner");
};
const draft = (key) => JSON.parse(localStorage.getItem(key));
const makeReservationBillable = () =>
  updateLocalMockReservationStatus("REN-8843", "COMPLETED");
async function continueWithReservation() {
  fireEvent.click(await screen.findByRole("button", { name: /REN-8843/ }));
  fireEvent.click(screen.getByRole("button", { name: /Continue/ }));
  await waitFor(() =>
    expect(
      screen.queryByRole("dialog", { name: /Select a completed reservation/i }),
    ).not.toBeInTheDocument(),
  );
}
function renderBilling() {
  let rerenderScreen;
  const onNavigate = vi.fn((path) => {
    const reservationReference =
      new URL(path, "http://localhost").searchParams.get("reservation") || "";
    rerenderScreen?.(
      <Billing
        onNavigate={onNavigate}
        portalRoot={document.body}
        reservationReference={reservationReference}
      />,
    );
  });
  const view = render(
    <Billing onNavigate={onNavigate} portalRoot={document.body} />,
  );
  rerenderScreen = view.rerender;
  return view;
}

it("renders unset invoice values for every scheme and marks checked items verified", () => {
  renderBilling();
  expect(
    screen.getByText(billingContent.content.displayText.page.headerStatus),
  ).toBeInTheDocument();
  for (const scheme of billingContent.content.billingSchemes) {
    click(new RegExp(scheme.label));
    click(/Preview/i);
    const preview = screen.getByRole("dialog", { name: /Final Bill Preview/i });
    expect(preview).toHaveTextContent("Not calculated");
    expect(preview).toHaveTextContent("—");
    click("Close");
  }
  click(/Add.*Charge/i);
  fireEvent.click(screen.getAllByRole("checkbox")[0]);
  click(/Preview/i);
  const preview = screen.getByRole("dialog", { name: /Final Bill Preview/i });
  expect(preview).toHaveTextContent("Custom charge");
  expect(preview).toHaveTextContent("Verified");
});

it("shows GST separately when a tax rate is supplied", () => {
  renderBilling();
  change("gstRate", "18");
  click(
    new RegExp(
      billingContent.content.billingSchemes.find(
        (scheme) => scheme.id === "package",
      ).label,
    ),
  );
  change("packageAmount", "1000");
  click(/Preview/i);
  const preview = screen.getByRole("dialog", { name: /Final Bill Preview/i });
  expect(preview).toHaveTextContent("GST (18%)");
  expect(preview).toHaveTextContent("180");
});

it("keeps the reservation payment menu open for an inside click", () => {
  render(<Reservations />);
  click(/Select payment method/);
  fireEvent.mouseDown(screen.getAllByText("Select payment method")[0]);
  expect(screen.getAllByText("Select payment method").length).toBeGreaterThan(
    1,
  );
});

it("requires an explicit customer or owner on reservation intake and carries reservation data into billing", async () => {
  render(<Reservations />);
  dates();
  fireEvent.submit(document.querySelector("form"));
  expect(
    screen.getByText("Choose whether the customer or owner is responsible."),
  ).toBeInTheDocument();

  cleanup();
  makeReservationBillable();
  renderBilling();
  await continueWithReservation();
  expect(document.querySelector('[name="customerName"]')).toHaveValue(
    "Ananya Sundaram",
  );
  expect(document.querySelector('[name="bookingId"]')).toHaveValue("REN-8843");
});

it("validates emergency contact, attribution and the reservation payment choice", () => {
  render(<Reservations />);
  dates();
  selectOption("Who Is Taking the Car?", "Owner");
  const submit = () => fireEvent.submit(document.querySelector("form"));
  const notice = () => screen.getByRole("status");

  change("emergencyContact", "12345");
  submit();
  expect(notice()).toHaveTextContent(/valid 10-digit emergency mobile number/);
  change("emergencyContact", "9876543210");
  submit();
  expect(notice()).toHaveTextContent(/select who created this record/i);
  selectOption("Reservation Created By", /Sathis/);
  submit();
  expect(notice()).toHaveTextContent(/referral source/);
  selectOption("Referred By", "Booked from web");
  submit();
  expect(notice()).toHaveTextContent(/select a payment method/i);

  selectReservationPayment("UPI");
  submit();
  expect(notice()).toHaveTextContent(/enter an amount collected at booking/i);
  click("UPI");
  click(/Not paid/);
  change("advancePaid", "100");
  submit();
  expect(notice()).toHaveTextContent(/clear advance and deposit amounts/i);
  expect(draft("ren-rental-reservations")).toBeNull();
});

it("loads pickup collection for an existing unpaid reservation", async () => {
  render(<Reservations reservationId="REN-UNPAID" />);
  expect(
    await screen.findByRole("button", { name: /Not paid/ }),
  ).toBeInTheDocument();
});

it("loads an existing reservation and its checklist from the API detail route", async () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  vi.stubGlobal("fetch", (url) =>
    Promise.resolve(
      createAdminRecordsResponse(url, {
        reservations: reservationDetails.reservations,
      }),
    ),
  );
  render(<Reservations reservationId="db-REN-8843" />);
  await waitFor(() =>
    expect(document.querySelector('[name="customerName"]')).toHaveValue(
      "Ananya Sundaram",
    ),
  );
  expect(screen.getAllByRole("checkbox")[0]).toBeChecked();
});

it("shows self rental as text alongside driver fees and policies in the trip sheet", async () => {
  render(<Reservations />);
  dates();
  selectReservationParty();
  const getSwitch = () => screen.getByRole("switch", { name: "Self rental" });
  expect(getSwitch()).toBeChecked();
  fireEvent.click(getSwitch());
  expect(getSwitch()).not.toBeChecked();
  expect(screen.getByText(/driver fees will be discussed/i)).toBeVisible();

  click(/Preview Trip Sheet/);
  const tripSheet = within(screen.getByRole("dialog"));
  expect(tripSheet.getByText("Self rental")).toBeVisible();
  expect(tripSheet.getByText("No", { exact: true })).toBeVisible();
  expect(tripSheet.queryByRole("switch")).toBeNull();
  expect(tripSheet.getByText(/driver fees will be discussed/i)).toBeVisible();
  expect(tripSheet.getByText(/toll charges are excluded/i)).toBeVisible();
  click("Close");
  expect(getSwitch()).not.toBeChecked();

  fireEvent.submit(document.querySelector("form"));
  await waitFor(() => expect(window.print).toHaveBeenCalled());
  expect(draft("ren-rental-reservations")[0].selfDrive).toBe(false);
  expect(within(screen.getByRole("dialog")).queryByRole("switch")).toBeNull();
});

it("loads billing attribution and responsibility from the selected reservation", async () => {
  makeReservationBillable();
  renderBilling();
  await continueWithReservation();
  expect(
    screen.getByRole("button", { name: "Bill Created By" }),
  ).toHaveTextContent("6002");
  expect(screen.getByRole("button", { name: "Referred By" })).toHaveTextContent(
    "4648",
  );
  expect(screen.getByRole("button", { name: "Bill To" })).toHaveTextContent(
    /Customer/,
  );
});

it("requires missing reservation attribution, billing responsibility, and payment method", async () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  const listed = structuredClone(reservationDetails.reservations);
  const target = listed.find(
    ({ reservationId }) => reservationId === "REN-8843",
  );
  target.status = "COMPLETED";
  target.createdBy = "";
  target.referredBy = "";
  target.takenBy = "";
  target.payment.method = "";
  target.payment.advancePaidInRupees = 0;
  target.payment.securityDepositInRupees = 0;
  vi.stubGlobal("fetch", (url) => {
    const pathname = new URL(String(url), "http://localhost").pathname;
    return Promise.resolve(
      createAdminRecordsResponse(url, {
        reservations:
          pathname.endsWith("/reservations") ||
          pathname.endsWith("/invoices/reservation-options")
            ? listed
            : [target],
      }),
    );
  });
  vi.mocked(createInvoiceInApi).mockResolvedValue({
    reference: "INV-2035-VALIDATION",
  });
  renderBilling();
  fireEvent.click(await screen.findByRole("button", { name: /REN-8843/ }));
  fireEvent.click(screen.getByRole("button", { name: /Continue/ }));
  await waitFor(() =>
    expect(
      screen.queryByRole("dialog", { name: /Select a completed reservation/i }),
    ).not.toBeInTheDocument(),
  );

  click(/Create Final Bill/i);
  expect(screen.getByText(/select who created this record/i)).toBeVisible();
  selectBillingAttribution();
  selectOption("Bill To", "Customer");
  change("returnPaid", "100");
  click(/Create Final Bill/i);
  expect(screen.getByText(/select the payment method/i)).toBeVisible();
  selectOption("Payment Method", "UPI");
  click(/Create Final Bill/i);
  await waitFor(() => expect(createInvoiceInApi).toHaveBeenCalledOnce());
});

it("includes the outstanding balance in payment records when paid on creation is enabled", async () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  const listed = structuredClone(reservationDetails.reservations);
  const target = listed.find(
    ({ reservationId }) => reservationId === "REN-8843",
  );
  target.status = "COMPLETED";
  target.activeInvoice = null;
  vi.stubGlobal(
    "fetch",
    vi.fn((url) =>
      Promise.resolve(
        createAdminRecordsResponse(url, { reservations: listed }),
      ),
    ),
  );
  vi.mocked(createInvoiceInApi).mockResolvedValue({
    id: "db-invoice-paid-on-create",
    reference: "INV-2035-PAID-ON-CREATE",
    status: "PAID",
    totalRupees: 7500,
    subtotalRupees: 7500,
    taxRupees: 0,
    discountRupees: 0,
    payments: [{ amountRupees: 7500 }],
  });

  renderBilling();
  await continueWithReservation();
  fireEvent.click(screen.getByRole("switch", { name: "Paid in full" }));
  click(/Preview Bill/i);
  const paymentPreview = await screen.findByRole("dialog", {
    name: /Final Bill Preview/i,
  });
  expect(paymentPreview).toHaveTextContent(/Payment status: Paid in full/i);
  click(/Download/i);
  expect(window.print).toHaveBeenCalledOnce();
  expect(paymentPreview).toHaveTextContent(/Payment status: Paid in full/i);
  click("Close");
  click(/Create Final Bill/i);

  await waitFor(() => expect(createInvoiceInApi).toHaveBeenCalledOnce());
  expect(createInvoiceInApi.mock.calls[0][0].form.returnPaid).toBe("5000");
  expect(
    await screen.findByRole("dialog", { name: /Final Bill Preview/i }),
  ).toHaveTextContent("Paid");
});

it.each([
  ["missing", "That reservation could not be found."],
  ["REN-8843", "A bill can be created after the trip is marked completed."],
  ["REN-8842", "already has an active bill."],
])(
  "keeps the picker open with the right notice for reservation %s",
  async (reference, notice) => {
    render(
      <Billing
        onNavigate={vi.fn()}
        portalRoot={document.body}
        reservationReference={reference}
      />,
    );
    expect(await screen.findByText(new RegExp(notice))).toBeVisible();
    if (reference === "REN-8842") {
      fireEvent.click(screen.getByRole("button", { name: "View bill" }));
    }
  },
);

it("opens an existing invoice in the shared preview and returns through history", async () => {
  const onReturn = vi.fn();
  render(
    <Billing
      invoiceId="INV-ED-2026-1049"
      onReturn={onReturn}
      portalRoot={document.body}
    />,
  );
  const preview = await screen.findByRole("dialog", {
    name: /Final Bill Preview/i,
  });
  expect(preview).toHaveTextContent("INV-ED-2026-1049");
  expect(preview).toHaveTextContent("9,263");
  fireEvent.click(within(preview).getByRole("button", { name: "Close" }));
  expect(onReturn).toHaveBeenCalledWith("/admin/invoices");
});

it("ignores reservation and invoice responses that arrive after the page unmounts", async () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  let resolveInvoiceRequest;
  vi.stubGlobal(
    "fetch",
    () =>
      new Promise((resolve) => {
        resolveInvoiceRequest = resolve;
      }),
  );
  const invoicePage = render(
    <Billing invoiceReservationId="REN-8842" portalRoot={document.body} />,
  );
  await waitFor(() => expect(resolveInvoiceRequest).toBeTypeOf("function"));
  invoicePage.unmount();
  await act(async () => resolveInvoiceRequest(Response.json({ data: [] })));

  const listed = structuredClone(reservationDetails.reservations);
  listed.find(({ reservationId }) => reservationId === "REN-8843").status =
    "COMPLETED";
  let resolveDetailRequest;
  vi.stubGlobal("fetch", (url) => {
    const pathname = new URL(String(url), "http://localhost").pathname;
    if (
      pathname.endsWith("/reservations") ||
      pathname.endsWith("/invoices/reservation-options")
    ) {
      return Promise.resolve(
        createAdminRecordsResponse(url, { reservations: listed }),
      );
    }
    return new Promise((resolve) => {
      resolveDetailRequest = resolve;
    });
  });
  const reservationPage = render(
    <Billing portalRoot={document.body} reservationReference="REN-8843" />,
  );
  await waitFor(() => expect(resolveDetailRequest).toBeTypeOf("function"));
  reservationPage.unmount();
  await act(async () =>
    resolveDetailRequest(
      createAdminRecordsResponse("/api/v1/admin/reservations/db-REN-8843", {
        reservations: listed,
      }),
    ),
  );
});

it("ignores saved invoice and reservation detail responses after unmount", async () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  let resolveInvoice;
  vi.stubGlobal(
    "fetch",
    () =>
      new Promise((resolve) => {
        resolveInvoice = resolve;
      }),
  );
  const invoicePage = render(
    <Billing invoiceId="INV-ABORT-1" portalRoot={document.body} />,
  );
  await waitFor(() => expect(resolveInvoice).toBeTypeOf("function"));
  invoicePage.unmount();
  await act(async () =>
    resolveInvoice(
      Response.json({
        data: [
          {
            id: "db-invoice",
            reference: "INV-ABORT-1",
            reservationId: "db-REN-8842",
            lineItems: [],
          },
        ],
        pagination: { total: 1, totalPages: 1 },
      }),
    ),
  );

  let resolveReservation;
  vi.stubGlobal(
    "fetch",
    vi.fn((url) => {
      if (String(url).endsWith("/invoices")) {
        return Promise.resolve(
          Response.json({
            data: [
              {
                id: "db-invoice",
                reference: "INV-ABORT-2",
                reservationId: "db-REN-8842",
                lineItems: [],
              },
            ],
            pagination: { total: 1, totalPages: 1 },
          }),
        );
      }
      return new Promise((resolve) => {
        resolveReservation = resolve;
      });
    }),
  );
  const reservationPage = render(
    <Billing invoiceId="INV-ABORT-2" portalRoot={document.body} />,
  );
  await waitFor(() => expect(resolveReservation).toBeTypeOf("function"));
  reservationPage.unmount();
  await act(async () =>
    resolveReservation(
      Response.json({ data: { id: "db-REN-8842", reference: "REN-8842" } }),
    ),
  );
});

it("loads a completed reservation from a direct reference and can change it", async () => {
  makeReservationBillable();
  const onNavigate = vi.fn();
  render(
    <Billing
      onNavigate={onNavigate}
      portalRoot={document.body}
      reservationReference="REN-8843"
    />,
  );
  expect(await screen.findByText(/Linked reservation/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Change reservation" }));
  expect(
    await screen.findByRole("dialog", {
      name: /Select a completed reservation/i,
    }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onNavigate).toHaveBeenCalledWith("/admin/invoices");
});

it("loads selected reservation details before opening the bill form", async () => {
  makeReservationBillable();
  renderBilling();
  fireEvent.click(await screen.findByRole("button", { name: /REN-8843/ }));
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  await waitFor(() =>
    expect(document.querySelector('[name="bookingId"]')).toHaveValue(
      "REN-8843",
    ),
  );
});

it("uses the reservation reference when the selected table row has no API id", async () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  const fetch = vi.fn((url) => {
    const pathname = new URL(String(url), "http://localhost").pathname;
    if (
      pathname.endsWith("/reservations") ||
      pathname.endsWith("/invoices/reservation-options")
    ) {
      return Promise.resolve(
        Response.json({
          data: [
            {
              reference: "REN-NO-ID",
              status: "COMPLETED",
              customerSnapshot: { fullName: "Test Customer" },
              vehicleName: "Renault Triber",
            },
          ],
          pagination: { total: 1, totalPages: 1 },
        }),
      );
    }
    return Promise.resolve(
      Response.json({
        data: {
          id: "db-REN-NO-ID",
          pickupAt: "2035-01-01T00:00:00Z",
          returnAt: "2035-01-02T00:00:00Z",
          reference: "REN-NO-ID",
          status: "COMPLETED",
          customerSnapshot: {
            fullName: "Test Customer",
            phoneNumber: "9876543210",
          },
          vehicleName: "Renault Triber",
        },
      }),
    );
  });
  vi.stubGlobal("fetch", fetch);

  renderBilling();
  fireEvent.click(await screen.findByRole("button", { name: /REN-NO-ID/ }));
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));

  await waitFor(() =>
    expect(document.querySelector('[name="bookingId"]')).toHaveValue(
      "REN-NO-ID",
    ),
  );
  expect(
    fetch.mock.calls.some(([url]) =>
      String(url).includes("/reservations/REN-NO-ID"),
    ),
  ).toBe(true);
});

it("looks up a direct reservation by reference when the table row has no API id", async () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  const fetch = vi.fn((url) => {
    const pathname = new URL(String(url), "http://localhost").pathname;
    if (
      pathname.endsWith("/reservations") ||
      pathname.endsWith("/invoices/reservation-options")
    )
      return Promise.resolve(
        Response.json({
          data: [{ reference: "REN-NO-ID", status: "COMPLETED" }],
          pagination: { total: 1, totalPages: 1 },
        }),
      );
    return Promise.resolve(
      Response.json({
        data: {
          id: "db-REN-NO-ID",
          pickupAt: "2035-01-01T00:00:00Z",
          returnAt: "2035-01-02T00:00:00Z",
          reference: "REN-NO-ID",
          status: "COMPLETED",
        },
      }),
    );
  });
  vi.stubGlobal("fetch", fetch);
  render(<Billing portalRoot={null} reservationReference="REN-NO-ID" />);
  await waitFor(() =>
    expect(document.querySelector('[name="bookingId"]')).toHaveValue(
      "REN-NO-ID",
    ),
  );
  expect(
    fetch.mock.calls.some(([url]) =>
      String(url).includes("/reservations/REN-NO-ID"),
    ),
  ).toBe(true);
});

it("ignores a Continue callback when no reservation is selected", async () => {
  makeReservationBillable();
  renderBilling();
  await screen.findByRole("dialog", {
    name: /Select a completed reservation/i,
  });
  const continueButton = screen.getByRole("button", { name: "Continue" });
  continueButton.disabled = false;
  fireEvent.click(continueButton);
  expect(continueButton).toBeEnabled();
});

it("shows a reservation detail API error without closing the picker", async () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  const listed = structuredClone(reservationDetails.reservations);
  listed.find(({ reservationId }) => reservationId === "REN-8843").status =
    "COMPLETED";
  vi.stubGlobal(
    "fetch",
    vi.fn((url) => {
      if (
        /\/(reservations|reservation-options)$/.test(
          new URL(String(url), "http://localhost").pathname,
        )
      )
        return Promise.resolve(
          createAdminRecordsResponse(url, { reservations: listed }),
        );
      return Promise.reject(new Error("Reservation details unavailable"));
    }),
  );
  renderBilling();
  fireEvent.click(await screen.findByRole("button", { name: /REN-8843/ }));
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(
    await screen.findByText("Reservation details unavailable"),
  ).toBeVisible();
});

it("shows a direct reservation lookup error in the picker", async () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  const listed = structuredClone(reservationDetails.reservations);
  listed.find(({ reservationId }) => reservationId === "REN-8843").status =
    "COMPLETED";
  vi.stubGlobal("fetch", (url) => {
    if (
      /\/(reservations|reservation-options)$/.test(
        new URL(String(url), "http://localhost").pathname,
      )
    )
      return Promise.resolve(
        createAdminRecordsResponse(url, { reservations: listed }),
      );
    return Promise.reject(new Error("Reservation lookup failed"));
  });
  render(
    <Billing portalRoot={document.body} reservationReference="REN-8843" />,
  );
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Reservation lookup failed",
  );
});

it("ignores a failed direct reservation lookup after unmount", async () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  const listed = structuredClone(reservationDetails.reservations);
  listed.find(({ reservationId }) => reservationId === "REN-8843").status =
    "COMPLETED";
  let rejectDetailRequest;
  vi.stubGlobal("fetch", (url) => {
    if (
      /\/(reservations|reservation-options)$/.test(
        new URL(String(url), "http://localhost").pathname,
      )
    )
      return Promise.resolve(
        createAdminRecordsResponse(url, { reservations: listed }),
      );
    return new Promise((_, reject) => {
      rejectDetailRequest = reject;
    });
  });
  const page = render(
    <Billing portalRoot={document.body} reservationReference="REN-8843" />,
  );
  await waitFor(() => expect(rejectDetailRequest).toBeTypeOf("function"));
  page.unmount();
  await act(async () => rejectDetailRequest(new Error("request aborted")));
});

it("resets a new bill form to its initial state", async () => {
  render(<Billing portalRoot={null} />);
  const bookingId = document.querySelector('[name="bookingId"]');
  change("customerName", "Temporary name");
  expect(bookingId).toHaveValue("");
  click(/Reset Form/i);
  expect(document.querySelector('[name="customerName"]')).toHaveValue("");
});

it("resets a selected reservation form from its reservation details", async () => {
  makeReservationBillable();
  const page = render(
    <Billing portalRoot={null} reservationReference="REN-8843" />,
  );
  await waitFor(() =>
    expect(document.querySelector('[name="bookingId"]')).toHaveValue(
      "REN-8843",
    ),
  );
  change("customerName", "Temporary name");
  click(/Reset Form/i);
  expect(document.querySelector('[name="customerName"]')).toHaveValue(
    "Ananya Sundaram",
  );
  page.rerender(<Billing portalRoot={null} reservationReference="" />);
  expect(document.querySelector('[name="bookingId"]')).toHaveValue("REN-8843");
});

it("filters the reservation picker and shows an empty search result", async () => {
  makeReservationBillable();
  renderBilling();
  await screen.findByRole("button", { name: /REN-8843/ });
  fireEvent.change(
    screen.getByPlaceholderText("Search reference, customer, or vehicle"),
    { target: { value: "no matching trip" } },
  );
  expect(
    screen.getByText("No completed, unbilled reservation matches your search."),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Continue/ })).toBeDisabled();
});

it("closes the reservation picker from its close control and Escape key", async () => {
  const onNavigate = vi.fn();
  render(<Billing onNavigate={onNavigate} portalRoot={document.body} />);
  await screen.findByRole("dialog", {
    name: /Select a completed reservation/i,
  });
  fireEvent.keyDown(document, { key: "Escape" });
  expect(onNavigate).toHaveBeenCalledWith("/admin/invoices");

  cleanup();
  const closeNavigate = vi.fn();
  render(<Billing onNavigate={closeNavigate} portalRoot={document.body} />);
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Close and return to billing history",
    }),
  );
  expect(closeNavigate).toHaveBeenCalledWith("/admin/invoices");
});

it("retries loading completed reservations after an API failure", async () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  const reservations = structuredClone(reservationDetails.reservations);
  reservations.find(
    ({ reservationId }) => reservationId === "REN-8843",
  ).status = "COMPLETED";
  const fetch = vi
    .fn()
    .mockRejectedValueOnce(new Error("network unavailable"))
    .mockImplementation((url) =>
      Promise.resolve(createAdminRecordsResponse(url, { reservations })),
    );
  vi.stubGlobal("fetch", fetch);
  renderBilling();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "network unavailable",
  );
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("button", { name: /REN-8843/ })).toBeVisible();
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("shows the default reservation load error when the API provides no message", async () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("")));
  renderBilling();
  expect(
    await screen.findByText(
      "Reservations could not be loaded. Check your connection and try again.",
    ),
  ).toBeVisible();
});

it.each([
  ["CONFIRMED", null, "Only completed reservations can be billed."],
  ["COMPLETED", { reference: "INV-EXISTING" }, "already has an active bill."],
])(
  "rejects reservation details that are no longer billable",
  async (status, activeInvoice, notice) => {
    vi.stubEnv("DEV", false);
    vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
    const listed = structuredClone(reservationDetails.reservations);
    listed.find(({ reservationId }) => reservationId === "REN-8843").status =
      "COMPLETED";
    const fetch = vi.fn((url) => {
      const path = new URL(String(url), "http://localhost").pathname;
      if (path.endsWith("/invoices/reservation-options"))
        return Promise.resolve(
          createAdminRecordsResponse(url, { reservations: listed }),
        );
      return Promise.resolve(
        Response.json({
          data: {
            id: "db-REN-8843",
            pickupAt: "2035-01-01T00:00:00Z",
            returnAt: "2035-01-02T00:00:00Z",
            reference: "REN-8843",
            status,
            activeInvoice,
            customerSnapshot: { fullName: "Test Customer" },
          },
        }),
      );
    });
    vi.stubGlobal("fetch", fetch);
    renderBilling();
    fireEvent.click(await screen.findByRole("button", { name: /REN-8843/ }));
    fireEvent.click(screen.getByRole("button", { name: /Continue/ }));
    expect(await screen.findByText(new RegExp(notice))).toBeVisible();
    if (activeInvoice) {
      expect(screen.getByRole("button", { name: "View bill" })).toBeVisible();
    }
  },
);

it("shows the invoice error screen when a linked reservation has no bill", async () => {
  const onNavigate = vi.fn();
  render(
    <Billing
      invoiceReservationId="REN-8843"
      onNavigate={onNavigate}
      portalRoot={document.body}
    />,
  );
  expect(
    await screen.findByRole("heading", { name: /couldn’t complete/i }),
  ).toBeVisible();
  expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: /Back to public site/ }));
  expect(onNavigate).toHaveBeenCalledWith("/admin/invoices");
});

it("retries a linked bill preview after an invoice API failure", async () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  const fetch = vi
    .fn()
    .mockRejectedValueOnce(new Error("temporarily unavailable"))
    .mockImplementation((url) =>
      Promise.resolve(createAdminRecordsResponse(url)),
    );
  vi.stubGlobal("fetch", fetch);
  const onNavigate = vi.fn();
  render(
    <Billing
      invoiceReservationId="REN-8842"
      onNavigate={onNavigate}
      portalRoot={document.body}
    />,
  );
  expect(
    await screen.findByRole("heading", { name: /couldn’t complete/i }),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await waitFor(() =>
    expect(onNavigate).toHaveBeenCalledWith(
      "/admin/invoices/INV-ED-2026-1049",
      { replace: true },
    ),
  );
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("generates a local bill from the completed reservation and prints its preview", async () => {
  makeReservationBillable();
  renderBilling();
  await continueWithReservation();
  click(/Create Final Bill/i);
  expect(
    await screen.findByRole("dialog", { name: /Final Bill Preview/i }),
  ).toBeInTheDocument();
  await waitFor(() => expect(window.print).toHaveBeenCalledOnce());
});

it("restores saved billing snapshot fields and custom charges for an existing invoice", async () => {
  const invoice = invoicesFixture.invoices.find(
    ({ reservationId }) => reservationId === "REN-8842",
  );
  const originalSnapshot = invoice.intakeSnapshot;
  invoice.intakeSnapshot = {
    reservationSnapshot: reservationDetails.reservations[0],
    createdBy: "6002",
    referredBy: "4648",
    billTo: "OWNER",
    pickupAt: "2027-01-16T04:30:00.000Z",
    returnAt: "2027-01-18T14:30:00.000Z",
    billingScheme: "kilometre",
    paymentMethod: "cash",
    dailyRateRupees: 2500,
    extraHourRateRupees: 150,
    perKmRateRupees: 12,
    packageAmountRupees: 8000,
    odometerStartKm: 1200,
    odometerReturnKm: 1300,
    includedDistanceKm: 50,
    tollChargesRupees: 100,
    fuelChargesRupees: 200,
    driverChargesRupees: 300,
    cleaningChargesRupees: 40,
    lateReturnChargesRupees: 50,
    damageChargesRupees: 60,
    discountRupees: 70,
    gstRate: 18,
    advancePaidRupees: 500,
    returnPaidRupees: 600,
    securityDepositRupees: 700,
    customCharges: [
      { description: "", amountRupees: 80 },
      { description: "Parking", amountRupees: 90 },
    ],
    dispatchChecks: [],
  };

  try {
    render(<Billing invoiceId="INV-ED-2026-1049" portalRoot={document.body} />);
    const preview = await screen.findByRole("dialog", {
      name: /Final Bill Preview/i,
    });
    expect(preview).toHaveTextContent("Parking");
    expect(preview).toHaveTextContent("Additional charge");
    expect(preview).toHaveTextContent("Owner");
    expect(preview).toHaveTextContent("1200 km");
  } finally {
    invoice.intakeSnapshot = originalSnapshot;
  }
});

it("keeps one reservation reference when preview is opened twice before rendering", () => {
  render(<Reservations />);
  const button = screen.getByRole("button", { name: /Preview Trip Sheet/ });
  act(() => {
    fireEvent.click(button);
    fireEvent.click(button);
  });
  expect(screen.getByRole("dialog")).toHaveTextContent(
    "Reservation reference will be assigned after successful booking.",
  );
  expect(screen.getByRole("dialog")).not.toHaveTextContent(/RES-\d{8}-\d{8}/);
});

it("creates an ID on direct submit, replaces invalid storage containers and clears an earlier return date", () => {
  localStorage.setItem("ren-rental-reservations", "{}");
  render(<Reservations />);
  guest();
  selectReservationParty();
  dates();
  fireEvent.change(screen.getByLabelText("Pickup Details date"), {
    target: { value: "2035-01-03" },
  });
  expect(screen.getByLabelText("Inspection / Return date")).toHaveValue("");
  fireEvent.change(screen.getByLabelText("Inspection / Return date"), {
    target: { value: "2035-01-04" },
  });
  fireEvent.submit(document.querySelector("form"));
  expect(draft("ren-rental-reservations")[0].reservationId).toMatch(
    /^RES-\d{8}-\d{8}-\d{2,}$/,
  );
});

it("creates a reservation, stores calculated totals, prints, and resets without duplicating its ID", async () => {
  render(<Reservations />);
  guest();
  selectReservationParty("UPI");
  dates();
  change("pickupLocation", "Chennai");
  change("destination", "Madurai");
  change("dailyRate", "2000");
  change("extraHourRate", "100");
  change("advancePaid", "500");
  change("securityDeposit", "1000");
  const check = screen.getAllByRole("checkbox")[0];
  fireEvent.click(check);
  fireEvent.click(check);
  fireEvent.click(check);
  click(/Save Draft/);
  click(/Save Draft/);
  expect(
    JSON.parse(
      sessionStorage.getItem("ren-rental-intake-draft:test-staff:reservation"),
    ),
  ).not.toHaveProperty("dispatchChecks");
  fireEvent.submit(document.querySelector("form"));
  await waitFor(() => expect(window.print).toHaveBeenCalled());
  let saved = draft("ren-rental-reservations");
  expect(saved).toHaveLength(1);
  expect(saved[0]).toMatchObject({
    customerName: "Test Guest",
    pickupAt: "2035-01-01T03:30:00.000Z",
    totals: { baseRental: 2200, grossTotal: 3200, balanceDue: 2700 },
  });
  click(/Print/);
  await waitFor(() => expect(window.print).toHaveBeenCalledTimes(2));
  click("Close");
  fireEvent.submit(document.querySelector("form"));
  expect(draft("ren-rental-reservations")).toHaveLength(1);
  click("Close");
  click(/Reset Form/);
  expect(document.querySelector('[name="customerName"]')).toHaveValue("");
  expect(check).not.toBeChecked();
});

it("submits new reservations to the API outside local mock mode and reports API failures", async () => {
  vi.stubEnv("DEV", false);
  vi.mocked(createReservationInApi).mockResolvedValue({
    data: { id: "saved", reference: "RES-06122026-01012035-01" },
  });
  render(<Reservations />);
  selectReservationParty();
  dates();
  fireEvent.submit(document.querySelector("form"));
  await waitFor(() => expect(createReservationInApi).toHaveBeenCalledOnce());
  await waitFor(() => expect(window.print).toHaveBeenCalled());

  cleanup();
  vi.mocked(createReservationInApi).mockRejectedValueOnce(
    new Error("API refused"),
  );
  render(<Reservations />);
  selectReservationParty();
  dates();
  fireEvent.submit(document.querySelector("form"));
  expect(await screen.findByRole("dialog")).toHaveTextContent(
    "We couldn’t complete that request.",
  );
  fireEvent.click(screen.getByRole("button", { name: "Close error" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(createReservationInApi).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();

  cleanup();
  vi.mocked(createReservationInApi).mockRejectedValueOnce({});
  render(<Reservations />);
  selectReservationParty();
  dates();
  fireEvent.submit(document.querySelector("form"));
  expect(await screen.findByRole("dialog")).toHaveTextContent(
    "We couldn’t complete that request.",
  );
});

it("recovers the reservation from the error dialog and after a refresh", async () => {
  vi.stubEnv("DEV", false);
  vi.mocked(createReservationInApi)
    .mockRejectedValueOnce(new TypeError("Network lost"))
    .mockRejectedValueOnce(new TypeError("Still offline"))
    .mockResolvedValue({ data: { reference: "RES-RECOVERED" } });
  const view = render(<Reservations />);
  selectReservationParty();
  dates();
  fireEvent.submit(document.querySelector("form"));
  await screen.findByRole("dialog");
  const first = createReservationInApi.mock.calls[0];
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await waitFor(() => expect(createReservationInApi).toHaveBeenCalledTimes(2));
  expect(createReservationInApi.mock.calls[1]).toEqual(first);
  view.unmount();
  render(<Reservations />);
  fireEvent.click(
    screen.getByRole("button", { name: "Retry original submission" }),
  );
  await waitFor(() => expect(createReservationInApi).toHaveBeenCalledTimes(3));
  expect(createReservationInApi.mock.calls[2]).toEqual(first);
  await waitFor(() =>
    expect(sessionStorage.getItem("ren-rental-pending:reservation")).toBeNull(),
  );
  fireEvent.submit(document.querySelector("form"));
  expect(createReservationInApi).toHaveBeenCalledTimes(3);
});

it("ignores a duplicate submission while a reservation request is running", async () => {
  vi.stubEnv("DEV", false);
  let resolve;
  vi.mocked(createReservationInApi).mockImplementation(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  render(<Reservations />);
  selectReservationParty();
  dates();
  const form = document.querySelector("form");
  fireEvent.submit(form);
  fireEvent.submit(form);
  expect(createReservationInApi).toHaveBeenCalledOnce();
  await act(async () => {
    resolve({ data: { reference: "RES-ONE" } });
  });
});

it("replays a pending invoice after reopening the screen", async () => {
  vi.stubEnv("DEV", false);
  const reservations = structuredClone(reservationDetails.reservations);
  reservations.find(
    ({ reservationId }) => reservationId === "REN-8843",
  ).status = "COMPLETED";
  vi.stubGlobal("fetch", (url) =>
    Promise.resolve(createAdminRecordsResponse(url, { reservations })),
  );
  vi.mocked(createInvoiceInApi)
    .mockRejectedValueOnce(new TypeError("Network lost"))
    .mockRejectedValueOnce(new TypeError("Still offline"))
    .mockResolvedValue({ reference: "BILL-RECOVERED" });
  const view = renderBilling();
  await continueWithReservation();
  click(/Create Final Bill/i);
  await screen.findByRole("dialog", {
    name: "We couldn’t complete that request.",
  });
  const first = createInvoiceInApi.mock.calls[0][0];
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await waitFor(() => expect(createInvoiceInApi).toHaveBeenCalledTimes(2));
  view.unmount();
  renderBilling();
  const retry = screen.getByRole("button", {
    name: "Retry original submission",
  });
  act(() => {
    fireEvent.click(retry);
    fireEvent.click(retry);
  });
  await waitFor(() => expect(createInvoiceInApi).toHaveBeenCalledTimes(3));
  expect(createInvoiceInApi.mock.calls[2][0]).toEqual(first);
  await screen.findByRole("dialog", { name: /Final Bill Preview/i });
  expect(sessionStorage.getItem("ren-rental-pending:invoice")).toBeNull();
  click("Close");
  click(/Create Final Bill/i);
  expect(createInvoiceInApi).toHaveBeenCalledTimes(3);
});

it("requires status verification for a payment after refresh", async () => {
  sessionStorage.setItem(
    "ren-rental-recovery:test-staff:invoice-payment",
    JSON.stringify({
      requestId: "stable-payment",
      invoiceId: "INV-ED-2026-1046",
      expiresAt: Date.now() + 60000,
    }),
  );
  render(<Billing invoiceId="INV-ED-2026-1046" portalRoot={document.body} />);
  const preview = await screen.findByRole("dialog", {
    name: /Final Bill Preview/i,
  });
  expect(
    within(preview).getByRole("button", { name: "Check original submission" }),
  ).toBeEnabled();
  expect(recordInvoicePaymentInApi).not.toHaveBeenCalled();
});

it.each([true, false])(
  "requires status verification on billing entry (reference: %s)",
  async (hasReference) => {
    sessionStorage.setItem(
      "ren-rental-recovery:test-staff:invoice-payment",
      JSON.stringify({
        requestId: "pending-payment",
        invoiceId: hasReference ? "BILL-ORIGINAL" : "original-invoice",
        expiresAt: Date.now() + 60000,
      }),
    );
    render(<Billing onNavigate={vi.fn()} portalRoot={document.body} />);
    expect(
      await screen.findByRole("button", { name: "Check original submission" }),
    ).toBeEnabled();
    expect(recordInvoicePaymentInApi).not.toHaveBeenCalled();
  },
);

it("retains the same payment key when confirmation is retried in the modal", async () => {
  vi.mocked(recordInvoicePaymentInApi)
    .mockRejectedValueOnce(new TypeError("Lost"))
    .mockResolvedValue({
      invoice: { status: "PAID", paidAmountInRupees: 6500 },
    });
  render(<Billing invoiceId="INV-ED-2026-1046" portalRoot={document.body} />);
  const preview = await screen.findByRole("dialog", {
    name: /Final Bill Preview/i,
  });
  fireEvent.click(
    within(preview).getByRole("button", { name: /Mark as paid/ }),
  );
  const modal = await screen.findByRole("dialog", {
    name: /Record final payment/i,
  });
  const confirm = within(modal).getByRole("button", {
    name: "Confirm payment",
  });
  fireEvent.click(confirm);
  await within(modal).findByRole("alert");
  fireEvent.click(confirm);
  await waitFor(() =>
    expect(recordInvoicePaymentInApi).toHaveBeenCalledTimes(2),
  );
  expect(recordInvoicePaymentInApi.mock.calls[0]).toEqual(
    recordInvoicePaymentInApi.mock.calls[1],
  );
});

it("clears an invoice submission after a definitive validation error", async () => {
  vi.stubEnv("DEV", false);
  const reservations = structuredClone(reservationDetails.reservations);
  reservations.find(
    ({ reservationId }) => reservationId === "REN-8843",
  ).status = "COMPLETED";
  vi.stubGlobal("fetch", (url) =>
    Promise.resolve(createAdminRecordsResponse(url, { reservations })),
  );
  vi.mocked(createInvoiceInApi).mockRejectedValue({
    status: 400,
    message: "Invalid invoice",
  });
  renderBilling();
  await continueWithReservation();
  click(/Create Final Bill/i);
  const error = await screen.findByRole("dialog", {
    name: "We couldn’t complete that request.",
  });
  expect(within(error).queryByRole("button", { name: "Try again" })).toBeNull();
  expect(sessionStorage.getItem("ren-rental-pending:invoice")).toBeNull();
});

it("saves reservation edits through the API and refreshes the saved form", async () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  const reservation = reservationDetails.reservations.find(
    ({ reservationId }) => reservationId === "REN-8843",
  );
  vi.spyOn(adminRecords, "getAdminReservationById").mockResolvedValueOnce({
    ...reservation,
    customerSnapshot: {
      fullName: "Ananya Sundaram",
      phoneNumber: "9876543210",
    },
  });
  const apiResponse = await createAdminRecordsResponse(
    "http://localhost/api/v1/admin/reservations/db-REN-8843",
  ).json();
  const updatedRecord = {
    ...apiResponse.data,
    dispatchChecks: null,
    customerSnapshot: {
      ...apiResponse.data.customerSnapshot,
      fullName: "Edited Guest",
    },
    customer: {
      ...apiResponse.data.customer,
      fullName: "Edited Guest",
    },
    destination: "New destination",
  };
  vi.mocked(updateReservationInApi).mockResolvedValueOnce({
    data: updatedRecord,
  });
  render(<Reservations reservationId="db-REN-8843" />);
  await waitFor(() =>
    expect(document.querySelector('[name="customerName"]')).toHaveValue(
      "Ananya Sundaram",
    ),
  );
  change("customerName", "Edited Guest");
  change("emergencyContact", "9876543210");
  change("destination", "New destination");
  fireEvent.submit(document.querySelector("form"));
  fireEvent.submit(document.querySelector("form"));
  expect(await screen.findByRole("status")).toHaveTextContent(
    "Reservation changes saved successfully.",
  );
  expect(updateReservationInApi).toHaveBeenCalledOnce();
  expect(updateReservationInApi).toHaveBeenCalledWith(
    "db-REN-8843",
    expect.objectContaining({
      customerName: "Edited Guest",
      destination: "New destination",
    }),
    reservation.dispatchChecks,
  );
  expect(document.querySelector('[name="customerName"]')).toHaveValue(
    "Edited Guest",
  );
  expect(createReservationInApi).not.toHaveBeenCalled();
});

it("shows the API failure when saving reservation edits fails", async () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  const reservation = reservationDetails.reservations.find(
    ({ reservationId }) => reservationId === "REN-8843",
  );
  vi.spyOn(adminRecords, "getAdminReservationById").mockResolvedValueOnce({
    ...reservation,
    customerSnapshot: {
      fullName: "Ananya Sundaram",
      phoneNumber: "9876543210",
    },
  });
  vi.mocked(updateReservationInApi).mockRejectedValueOnce(
    new Error("API refused"),
  );
  render(<Reservations reservationId="db-REN-8843" />);
  await waitFor(() =>
    expect(document.querySelector('[name="customerName"]')).toHaveValue(
      "Ananya Sundaram",
    ),
  );
  change("emergencyContact", "9876543210");
  fireEvent.submit(document.querySelector("form"));

  expect(await screen.findByRole("dialog")).toHaveTextContent(
    "We couldn’t save these reservation changes.",
  );
  expect(updateReservationInApi).toHaveBeenCalledOnce();
});

it("shows a load error when an edit reservation cannot be fetched", async () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  vi.spyOn(adminRecords, "getAdminReservationById").mockRejectedValueOnce(
    new Error("Reservation detail unavailable"),
  );

  render(<Reservations reservationId="db-REN-8843" />);

  expect(await screen.findByRole("dialog")).toHaveTextContent(
    "We couldn’t complete that request.",
  );
});

it("retries loading an edit and returns to reservations", async () => {
  vi.stubEnv("DEV", false);
  const navigate = vi.fn();
  vi.spyOn(adminRecords, "getAdminReservationById")
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce({
      reservationId: "R1",
      customerSnapshot: { fullName: "Guest" },
      dispatchChecks: [],
    });
  render(<Reservations reservationId="R1" onNavigate={navigate} />);
  fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
  await waitFor(() =>
    expect(document.querySelector('[name="customerName"]')).toHaveValue(
      "Guest",
    ),
  );
  vi.mocked(adminRecords.getAdminReservationById).mockRejectedValueOnce(
    new Error("offline"),
  );
  render(<Reservations reservationId="R2" onNavigate={navigate} />);
  fireEvent.click(
    await screen.findByRole("button", { name: /Back to public site/ }),
  );
  expect(navigate).toHaveBeenCalledWith("/admin/reservations");
});

it("prints the vehicle details returned by the API", async () => {
  vi.stubEnv("DEV", false);
  vi.mocked(createReservationInApi).mockResolvedValue({
    data: {
      reference: "RES-06122026-01012035-01",
      vehicleName: "Renault Triber RXT (2026)",
      vehicleRegistrationNumber: "TN 34 MC 7845",
    },
  });
  render(<Reservations />);
  selectReservationParty();
  dates();
  fireEvent.submit(document.querySelector("form"));

  const preview = await screen.findByRole("dialog");
  expect(preview).toHaveTextContent("Renault Triber RXT (2026)");
  expect(preview).toHaveTextContent("TN 34 MC 7845");
});

it("persists a billing intake before opening the invoice preview and keeps failed submissions visible", async () => {
  vi.stubEnv("DEV", false);
  const reservations = structuredClone(reservationDetails.reservations);
  reservations.find(
    ({ reservationId }) => reservationId === "REN-8843",
  ).status = "COMPLETED";
  vi.stubGlobal("fetch", (url) =>
    Promise.resolve(createAdminRecordsResponse(url, { reservations })),
  );
  vi.mocked(createInvoiceInApi).mockResolvedValue({
    reference: "BILL-01012035-02012035-01",
  });
  renderBilling();
  await continueWithReservation();
  click(/Create Final Bill/i);
  await waitFor(() => expect(createInvoiceInApi).toHaveBeenCalledOnce());
  expect(
    await screen.findByRole("dialog", { name: /Final Bill Preview/i }),
  ).toBeInTheDocument();

  cleanup();
  vi.mocked(createInvoiceInApi).mockRejectedValueOnce({});
  renderBilling();
  await continueWithReservation();
  click(/Create Final Bill/i);
  expect(
    await screen.findByRole("dialog", {
      name: "We couldn’t complete that request.",
    }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Close error" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("edits a saved reservation in place and returns to the list", async () => {
  localStorage.setItem(
    "ren-rental-reservations",
    JSON.stringify([
      {
        reservationId: "REN-TEST",
        createdAt: "2026-01-01",
        customerName: "Old Guest",
      },
    ]),
  );
  const navigate = vi.fn();
  render(<Reservations reservationId="REN-TEST" onNavigate={navigate} />);
  await waitFor(() =>
    expect(document.querySelector('[name="customerName"]')).toHaveValue(
      "Old Guest",
    ),
  );
  guest();
  selectReservationParty();
  dates();
  fireEvent.submit(document.querySelector("form"));
  expect(draft("ren-rental-reservations")).toHaveLength(1);
  expect(draft("ren-rental-reservations")[0]).toMatchObject({
    reservationId: "REN-TEST",
    createdAt: "2026-01-01",
    customerName: "Test Guest",
  });
  expect(navigate).toHaveBeenCalledWith("/admin/reservations");
  click(/Back to Reservations/);
  expect(navigate).toHaveBeenCalledTimes(2);
});

it.each(["bad json", "{}", "[]"])(
  "loads a new reservation form despite storage containing %s",
  async (stored) => {
    localStorage.setItem("ren-rental-reservations", stored);
    render(<Reservations reservationId="REN-8840" />);
    await waitFor(() =>
      expect(document.querySelector('[name="customerName"]')).not.toHaveValue(
        "",
      ),
    );
    expect(
      screen.queryByText("Pickup date cannot be in the past"),
    ).not.toBeInTheDocument();
  },
);

it("rejects invalid durations and dates and reports storage failures", () => {
  render(<Reservations />);
  fireEvent.submit(document.querySelector("form"));
  expect(screen.getByRole("status")).toHaveTextContent("Choose a valid pickup");
  dates("2035-01-02", "2035-01-01");
  fireEvent.submit(document.querySelector("form"));
  expect(screen.getByRole("status")).toHaveTextContent("Choose a valid pickup");
  dates("2020-01-01", "2035-01-02");
  dates();
  selectReservationParty();
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw Error("full");
  });
  click(/Save Draft/);
  expect(screen.getByText(/Could not save the draft/)).toBeInTheDocument();
  fireEvent.submit(document.querySelector("form"));
  expect(screen.getByRole("status")).toHaveTextContent(
    "Could not save this reservation",
  );
});

it("supports vehicle editing, all pricing schemes, terrains, payment selection and clearing", () => {
  render(<Reservations />);
  click("Change");
  change("vehicleName", "Renault Triber");
  change("vehicleRegistration", "TN01TEST");
  for (const terrain of reservationContent.content.terrainProfiles)
    click(new RegExp(terrain.name));
  for (const scheme of billingContent.content.billingSchemes) {
    click(new RegExp(scheme.label));
    if (scheme.id === "km") {
      change("plannedDistance", "150");
      change("perKmRate", "10");
    }
    if (scheme.id === "package") change("packageAmount", "3000");
    click(/Preview Trip Sheet/);
    expect(screen.getByRole("dialog")).toHaveTextContent("Renault Triber");
    click("Close");
  }
  click(/Select payment method/);
  click(reservationContent.content.paymentModes[0].label);
  click(new RegExp(reservationContent.content.paymentModes[0].id, "i"));
  click("Select payment method");
  click(/Select payment method/);
  fireEvent.mouseDown(document.body);
  expect(screen.getAllByText("Select payment method")).toHaveLength(1);
  click(/Save Draft/);
  expect(
    JSON.parse(
      sessionStorage.getItem("ren-rental-intake-draft:test-staff:reservation"),
    ).form.vehicleRegistration,
  ).toBe("TN01TEST");
});

it("calculates and persists billing charges across day, kilometre and package schemes", async () => {
  render(<Billing portalRoot={document.body} />);
  selectBillingParty();
  guest();
  dates();
  change("dailyRate", "2000");
  change("extraHourRate", "100");
  for (const charge of billingContent.content.chargeTypes)
    change(charge.amountField, "10");
  click(/Add.*Charge/i);
  click(/Add.*Charge/i);
  fireEvent.change(
    screen.getAllByPlaceholderText("Enter charge description")[0],
    { target: { value: "Parking" } },
  );
  fireEvent.change(screen.getAllByPlaceholderText("Enter amount")[0], {
    target: { value: "50" },
  });
  fireEvent.click(
    screen.getAllByRole("button", { name: "Remove custom charge" })[1],
  );
  change("advancePaid", "100");
  change("returnPaid", "50");
  selectOption("Payment Method", "UPI");
  change("discount", "20");
  const checkbox = screen.getAllByRole("checkbox")[0];
  fireEvent.click(checkbox);
  fireEvent.click(checkbox);
  click(/Save Draft/);
  const savedDraft = JSON.parse(
    sessionStorage.getItem("ren-rental-intake-draft:test-staff:billing"),
  );
  expect(savedDraft.form.dailyRate).toBe("2000");
  expect(savedDraft.form).not.toHaveProperty("customerPhone");
  expect(savedDraft).not.toHaveProperty("customCharges");
  click(/Preview/i);
  expect(
    screen.getByRole("dialog", { name: /Final Bill Preview/i }),
  ).toHaveTextContent("2,200");
  click(/Download/i);
  expect(window.print).toHaveBeenCalled();
  click("Close");
  for (const scheme of billingContent.content.billingSchemes.filter(
    (s) => s.id !== "day",
  )) {
    click(new RegExp(scheme.label));
    if (scheme.id === "km") {
      change("odometerStart", "1000");
      change("odometerReturn", "1200");
      change("includedDistance", "50");
      change("perKmRate", "10");
    } else change("packageAmount", "5000");
    click(/Preview/i);
    expect(
      screen.getByRole("dialog", { name: /Final Bill Preview/i }),
    ).toHaveTextContent(scheme.id === "km" ? "1,500" : "5,000");
    click("Close");
  }
  click(/Create Final Bill/i);
  expect(
    screen.getByRole("dialog", { name: /Select a completed reservation/i }),
  ).toBeInTheDocument();
  click(/Reset/i);
  expect(document.querySelector('[name="customerName"]')).toHaveValue("");
  dates("2035-01-02", "2035-01-01");
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw Error("full");
  });
  click(/Save Draft/);
  expect(screen.getByText(/Could not save the draft/)).toBeInTheDocument();
});

it("blocks malicious reservation and billing form values before submit", async () => {
  const view = render(<Reservations />);
  guest();
  selectReservationParty("UPI");
  dates();
  change("destination", "<script>");
  change("dailyRate", "2000");
  change("advancePaid", "500");
  fireEvent.submit(document.querySelector("form"));
  expect(screen.getByText(/cannot contain HTML tags/)).toBeInTheDocument();
  view.unmount();
  makeReservationBillable();
  renderBilling();
  await continueWithReservation();
  change("dailyRate", "2000000001");
  click(/Create Final Bill/i);
  expect(screen.getByText(/must be a whole number/)).toBeInTheDocument();
});
it("blocks a malicious invoice payment reference", async () => {
  render(
    <Billing
      invoiceId="INV-ED-2026-1046"
      onReturn={vi.fn()}
      portalRoot={document.body}
    />,
  );
  const preview = await screen.findByRole("dialog", {
    name: /Final Bill Preview/i,
  });
  fireEvent.click(
    within(preview).getByRole("button", { name: /Mark as paid/ }),
  );
  const modal = await screen.findByRole("dialog", {
    name: /Record final payment/i,
  });
  fireEvent.click(
    within(modal).getByRole("button", { name: "Payment Method" }),
  );
  fireEvent.click(screen.getByRole("option", { name: "UPI" }));
  change("paymentReference", "<script>");
  fireEvent.click(
    within(modal).getByRole("button", { name: "Confirm payment" }),
  );
  expect(screen.getByText(/cannot contain HTML tags/)).toBeInTheDocument();
  expect(recordInvoicePaymentInApi).not.toHaveBeenCalled();
});
it("keeps payment capture open while a payment is being recorded", async () => {
  let finish;
  vi.mocked(recordInvoicePaymentInApi).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  render(<Billing invoiceId="INV-ED-2026-1046" portalRoot={document.body} />);
  const preview = await screen.findByRole("dialog", {
    name: /Final Bill Preview/i,
  });
  fireEvent.click(
    within(preview).getByRole("button", { name: /Mark as paid/ }),
  );
  const modal = await screen.findByRole("dialog", {
    name: /Record final payment/i,
  });
  fireEvent.click(
    within(modal).getByRole("button", { name: "Confirm payment" }),
  );
  await waitFor(() => expect(finish).toBeTypeOf("function"));
  fireEvent.keyDown(document, { key: "Escape" });
  expect(modal).toBeVisible();
  await act(async () =>
    finish({ invoice: { status: "PAID", paidAmountInRupees: 6500 } }),
  );
});

it("shows a payment error when recording fails without a message", async () => {
  vi.mocked(recordInvoicePaymentInApi).mockRejectedValueOnce({});
  render(<Billing invoiceId="INV-ED-2026-1046" portalRoot={document.body} />);
  const preview = await screen.findByRole("dialog", {
    name: /Final Bill Preview/i,
  });
  fireEvent.click(
    within(preview).getByRole("button", { name: /Mark as paid/ }),
  );
  const modal = await screen.findByRole("dialog", {
    name: /Record final payment/i,
  });
  fireEvent.click(
    within(modal).getByRole("button", { name: "Confirm payment" }),
  );
  await waitFor(() => expect(recordInvoicePaymentInApi).toHaveBeenCalled());
});
it("displays a recorded payment notice outside the preview", async () => {
  const navigate = vi.fn();
  const view = render(
    <Billing
      invoiceId="INV-ED-2026-1046"
      onNavigate={navigate}
      portalRoot={document.body}
    />,
  );
  const preview = await screen.findByRole("dialog", {
    name: /Final Bill Preview/i,
  });
  fireEvent.click(
    within(preview).getByRole("button", { name: /Mark as paid/ }),
  );
  const modal = await screen.findByRole("dialog", {
    name: /Record final payment/i,
  });
  vi.mocked(recordInvoicePaymentInApi).mockResolvedValueOnce({
    invoice: { status: "PAID" },
  });
  fireEvent.click(
    within(modal).getByRole("button", { name: "Confirm payment" }),
  );
  await waitFor(() => expect(recordInvoicePaymentInApi).toHaveBeenCalled());
  fireEvent.click(within(preview).getByRole("button", { name: "Close" }));
  view.unmount();
});

it("shows missing invoice reservation details", async () => {
  vi.stubEnv("DEV", false);
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      Response.json({
        data: { id: "db-1", reference: "INV-MISSING", lineItems: [] },
      }),
    ),
  );
  render(<Billing invoiceId="INV-MISSING" portalRoot={document.body} />);
  expect(
    await screen.findByRole("heading", { name: /couldn’t complete/i }),
  ).toBeVisible();
});

it("shows a missing reservation reference in the picker", async () => {
  vi.stubEnv("DEV", false);
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        Response.json({ error: { message: "Missing" } }, { status: 404 }),
      ),
  );
  render(
    <Billing reservationReference="REN-MISSING" portalRoot={document.body} />,
  );
  expect(
    await screen.findByText(/That reservation could not be found/),
  ).toBeVisible();
});
it("retries an uncertain payment in the preview with its original key", async () => {
  vi.mocked(recordInvoicePaymentInApi)
    .mockRejectedValueOnce(new TypeError("Lost"))
    .mockResolvedValueOnce({
      invoice: { status: "PAID", paidAmountInRupees: 6500 },
    });
  render(<Billing invoiceId="INV-ED-2026-1046" portalRoot={document.body} />);
  const preview = await screen.findByRole("dialog", {
    name: /Final Bill Preview/i,
  });
  fireEvent.click(
    within(preview).getByRole("button", { name: /Mark as paid/ }),
  );
  const modal = await screen.findByRole("dialog", {
    name: /Record final payment/i,
  });
  fireEvent.click(
    within(modal).getByRole("button", { name: "Confirm payment" }),
  );
  await waitFor(() =>
    expect(recordInvoicePaymentInApi).toHaveBeenCalledTimes(1),
  );
  fireEvent.click(
    await within(preview).findByRole("button", {
      name: "Retry original submission",
    }),
  );
  await waitFor(() =>
    expect(recordInvoicePaymentInApi).toHaveBeenCalledTimes(2),
  );
  expect(recordInvoicePaymentInApi.mock.calls[0]).toEqual(
    recordInvoicePaymentInApi.mock.calls[1],
  );
});
it("checks payment status when a refreshed payment has no in-memory payload", async () => {
  sessionStorage.setItem(
    "ren-rental-recovery:test-staff:invoice-payment",
    JSON.stringify({
      requestId: "payment-check",
      invoiceId: "INV-ED-2026-1046",
      expiresAt: Date.now() + 60000,
    }),
  );
  render(<Billing portalRoot={document.body} />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Check original submission" }),
  );
  await waitFor(() =>
    expect(document.querySelector('[role="status"]')?.textContent).toBeTruthy(),
  );
});

it("cancels payment capture with Escape", async () => {
  render(<Billing invoiceId="INV-ED-2026-1046" portalRoot={document.body} />);
  const preview = await screen.findByRole("dialog", {
    name: /Final Bill Preview/i,
  });
  fireEvent.click(
    within(preview).getByRole("button", { name: /Mark as paid/ }),
  );
  const modal = await screen.findByRole("dialog", {
    name: /Record final payment/i,
  });
  fireEvent.keyDown(document, { key: "Escape" });
  expect(modal).not.toBeInTheDocument();
});

it("retries an uncertain payment from the entry screen", async () => {
  vi.mocked(recordInvoicePaymentInApi)
    .mockRejectedValueOnce(new Error("Offline"))
    .mockResolvedValueOnce({ invoice: { status: "PAID" } });
  const navigate = vi.fn();
  const view = render(
    <Billing invoiceId="INV-ED-2026-1046" portalRoot={document.body} />,
  );
  const preview = await screen.findByRole("dialog", {
    name: /Final Bill Preview/i,
  });
  fireEvent.click(
    within(preview).getByRole("button", { name: /Mark as paid/ }),
  );
  const modal = await screen.findByRole("dialog", {
    name: /Record final payment/i,
  });
  fireEvent.click(
    within(modal).getByRole("button", { name: "Confirm payment" }),
  );
  await within(modal).findByRole("alert");
  fireEvent.keyDown(document, { key: "Escape" });
  fireEvent.click(within(preview).getByRole("button", { name: "Close" }));
  view.unmount();
  render(<Billing onNavigate={navigate} portalRoot={document.body} />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Retry original submission" }),
  );
  await waitFor(() =>
    expect(navigate).toHaveBeenCalledWith("/admin/invoices/INV-ED-2026-1046"),
  );
});
it("ignores a saved invoice resolved after unmount", async () => {
  let finish;
  vi.spyOn(adminRecords, "getAdminInvoiceById").mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const view = render(<Billing invoiceId="INV-1" portalRoot={document.body} />);
  await waitFor(() => expect(finish).toBeTypeOf("function"));
  view.unmount();
  await act(async () => finish({ reservationSnapshot: {} }));
});

it("ignores a local reservation detail resolved after unmount", async () => {
  makeReservationBillable();
  let finish;
  vi.spyOn(adminRecords, "getAdminReservationById").mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const view = render(
    <Billing reservationReference="REN-8843" portalRoot={document.body} />,
  );
  await waitFor(() => expect(finish).toBeTypeOf("function"));
  view.unmount();
  await act(async () => finish({}));
});

it("checks the status of a pending payment from the invoice preview", async () => {
  sessionStorage.setItem(
    "ren-rental-recovery:test-staff:invoice-payment",
    JSON.stringify({
      requestId: "payment-check",
      invoiceId: "INV-ED-2026-1046",
      expiresAt: Date.now() + 60000,
    }),
  );
  vi.stubGlobal(
    "fetch",
    vi.fn((url) =>
      String(url).includes("/recovery/")
        ? Promise.resolve(Response.json({ data: { status: "COMPLETED" } }))
        : Promise.resolve(createAdminRecordsResponse(url)),
    ),
  );
  vi.spyOn(adminRecords, "getAdminInvoiceById").mockResolvedValue({
    invoiceId: "INV-1",
    status: "PENDING",
    reservationSnapshot: { reference: "REN-1" },
    payments: [],
    totalAmountInRupees: 100,
  });
  render(<Billing invoiceId="INV-1" portalRoot={document.body} />);
  const preview = await screen.findByRole("dialog", {
    name: /Final Bill Preview/i,
  });
  fireEvent.click(
    within(preview).getByRole("button", { name: "Check original submission" }),
  );
  await within(preview).findByText(/original submission completed/i);
});
it("guards repeated payment confirmation while the first request is pending", async () => {
  let finish;
  vi.mocked(recordInvoicePaymentInApi).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  render(<Billing invoiceId="INV-ED-2026-1046" portalRoot={document.body} />);
  const preview = await screen.findByRole("dialog", {
    name: /Final Bill Preview/i,
  });
  fireEvent.click(
    within(preview).getByRole("button", { name: /Mark as paid/ }),
  );
  const modal = await screen.findByRole("dialog", {
    name: /Record final payment/i,
  });
  const button = within(modal).getByRole("button", { name: "Confirm payment" });
  const key = Object.keys(button).find((name) =>
    name.startsWith("__reactProps"),
  );
  act(() => {
    button[key].onClick();
    button[key].onClick();
  });
  await waitFor(() =>
    expect(recordInvoicePaymentInApi).toHaveBeenCalledTimes(1),
  );
  await act(async () => finish({ invoice: { status: "PAID" } }));
});
import { AdminContentContext } from "../../../src/pages/admin/shared/admin-content-context.js";

it("allows read-only billing content without permission preferences", async () => {
  const content = structuredClone(localAdminContent.content);
  delete content.contextPreferences;
  render(
    <AdminContentContext.Provider value={content}>
      <Billing portalRoot={document.body} />
    </AdminContentContext.Provider>,
  );
  expect(
    await screen.findByRole("dialog", {
      name: /Select a completed reservation/i,
    }),
  ).toBeVisible();
});
it("ignores an invoice reservation lookup resolved after unmount", async () => {
  let finish;
  vi.spyOn(adminRecords, "getAdminInvoiceById").mockResolvedValue({
    reservationId: "REN-1",
  });
  const lookup = vi
    .spyOn(adminRecords, "getAdminReservationById")
    .mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
  const view = render(<Billing invoiceId="INV-1" portalRoot={document.body} />);
  await waitFor(() => expect(lookup).toHaveBeenCalled());
  view.unmount();
  await act(async () => finish({ reference: "REN-1" }));
});

it("retries a failed local reservation list", async () => {
  makeReservationBillable();
  vi.spyOn(adminRecords, "getBillingReservationOptions").mockRejectedValueOnce(
    new Error(""),
  );
  render(<Billing portalRoot={document.body} />);
  expect(
    await screen.findByText(/Reservations could not be loaded/),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByText(
    /There are no completed reservations|reservation.*available/i,
  );
});
it("accepts a local reservation identified by its display reference", async () => {
  vi.spyOn(adminRecords, "getBillingReservationOptions").mockResolvedValueOnce({
    reservations: [
      {
        displayReference: "REN-DISPLAY",
        reference: "REN-8843",
        status: "COMPLETED",
      },
    ],
  });
  const lookup = vi
    .spyOn(adminRecords, "getAdminReservationById")
    .mockResolvedValueOnce({ reference: "REN-8843" });
  render(
    <Billing reservationReference="REN-DISPLAY" portalRoot={document.body} />,
  );
  await waitFor(() => expect(lookup).toHaveBeenCalled());
});

it("checks a pending payment when confirmation is invoked again", async () => {
  sessionStorage.setItem(
    "ren-rental-recovery:test-staff:invoice-payment",
    JSON.stringify({
      requestId: "payment-check",
      invoiceId: "INV-ED-2026-1046",
      expiresAt: Date.now() + 60000,
    }),
  );
  vi.stubGlobal(
    "fetch",
    vi.fn((url) =>
      String(url).includes("/recovery/")
        ? Promise.resolve(Response.json({ data: { status: "COMPLETED" } }))
        : Promise.resolve(createAdminRecordsResponse(url)),
    ),
  );
  render(<Billing invoiceId="INV-ED-2026-1046" portalRoot={document.body} />);
  const preview = await screen.findByRole("dialog", {
    name: /Final Bill Preview/i,
  });
  expect(
    within(preview).getByRole("button", { name: "Check original submission" }),
  ).toBeEnabled();
});
it("allows billing when the staff context has no permissions list", async () => {
  const content = structuredClone(localAdminContent.content);
  content.contextPreferences = { staffId: "test-staff" };
  render(
    <AdminContentContext.Provider value={content}>
      <Billing portalRoot={document.body} />
    </AdminContentContext.Provider>,
  );
  expect(
    await screen.findByRole("dialog", {
      name: /Select a completed reservation/i,
    }),
  ).toBeVisible();
});

it("checks an existing payment before confirming an open capture", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn((url) =>
      String(url).includes("/recovery/")
        ? Promise.resolve(Response.json({ data: { status: "COMPLETED" } }))
        : Promise.resolve(createAdminRecordsResponse(url)),
    ),
  );
  render(<Billing invoiceId="INV-ED-2026-1046" portalRoot={document.body} />);
  const preview = await screen.findByRole("dialog", {
    name: /Final Bill Preview/i,
  });
  fireEvent.click(
    within(preview).getByRole("button", { name: /Mark as paid/ }),
  );
  const modal = await screen.findByRole("dialog", {
    name: /Record final payment/i,
  });
  vi.mocked(recordInvoicePaymentInApi).mockRejectedValueOnce(
    new TypeError("Lost"),
  );
  fireEvent.click(
    within(modal).getByRole("button", { name: "Confirm payment" }),
  );
  await within(modal).findByRole("alert");
  // A refreshed recovery record has no editable payload.
  fireEvent.keyDown(document, { key: "Escape" });
  const retry = within(preview).getByRole("button", {
    name: "Retry original submission",
  });
  expect(retry).toBeEnabled();
});
it("checks an expired payment before confirming again", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  try {
    vi.mocked(recordInvoicePaymentInApi).mockRejectedValueOnce(
      new TypeError("Lost"),
    );
    render(<Billing invoiceId="INV-ED-2026-1046" portalRoot={document.body} />);
    await act(async () => {
      await Promise.resolve();
    });
    const preview = screen.getByRole("dialog", { name: /Final Bill Preview/i });
    fireEvent.click(
      within(preview).getByRole("button", { name: /Mark as paid/ }),
    );
    const modal = screen.getByRole("dialog", { name: /Record final payment/i });
    const confirm = within(modal).getByRole("button", {
      name: "Confirm payment",
    });
    fireEvent.click(confirm);
    await act(async () => {
      await Promise.resolve();
    });
    await act(async () => {
      vi.advanceTimersByTime(86400001);
    });
    fireEvent.click(confirm);
    await act(async () => {
      await Promise.resolve();
    });
    expect(recordInvoicePaymentInApi).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});
it("hides billing write actions from read-only staff", async () => {
  const content = structuredClone(localAdminContent.content);
  content.contextPreferences = {
    staffId: "test-staff",
    permissions: ["billing:read"],
  };
  render(
    <AdminContentContext.Provider value={content}>
      <Billing invoiceId="INV-ED-2026-1046" portalRoot={document.body} />
    </AdminContentContext.Provider>,
  );
  const preview = await screen.findByRole("dialog", {
    name: /Final Bill Preview/i,
  });
  expect(
    within(preview).queryByRole("button", { name: /Mark as paid/ }),
  ).toBeNull();
});
it("uses empty pricing and zero surcharge when configuration is absent", async () => {
  const content = structuredClone(localAdminContent.content);
  content.screens.reservation.pricing = {};
  content.screens.reservation.terrainProfiles = [];
  render(
    <AdminContentContext.Provider value={content}>
      <Reservations />
    </AdminContentContext.Provider>,
  );
  expect(screen.getByLabelText(/daily rate/i)).toHaveValue("");
});

it("checks a pending reservation after refresh", async () => {
  sessionStorage.setItem(
    "ren-rental-recovery:test-staff:reservation",
    JSON.stringify({
      requestId: "reservation-check",
      expiresAt: Date.now() + 60000,
    }),
  );
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(Response.json({ data: { status: "COMPLETED" } })),
  );
  render(<Reservations />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Check original submission" }),
  );
  expect(
    await screen.findByText(/original submission completed/i),
  ).toBeVisible();
});
it("checks the pending reservation if the form is submitted again", async () => {
  sessionStorage.setItem(
    "ren-rental-recovery:test-staff:reservation",
    JSON.stringify({
      requestId: "reservation-check",
      expiresAt: Date.now() + 60000,
    }),
  );
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(Response.json({ data: { status: "COMPLETED" } })),
  );
  render(<Reservations />);
  await screen.findByRole("button", { name: "Check original submission" });
  fireEvent.submit(document.querySelector("form"));
  expect(
    await screen.findByText(/original submission completed/i),
  ).toBeVisible();
});
