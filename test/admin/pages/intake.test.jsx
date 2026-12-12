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
import Reservations from "../../../src/pages/admin/reservations/ReservationIntake";
import Billing from "../../../src/pages/admin/billing/BillIntake";
import reservationContent from "../../../src/data/admin/content/reservation-content.json";
import billingContent from "../../../src/data/admin/content/billing-content.json";
import {
  createInvoiceInApi,
  createReservationInApi,
} from "../../../src/services/admin/intake.js";

vi.mock("../../../src/services/admin/intake.js", () => ({
  createInvoiceInApi: vi.fn(),
  createInvoiceReference: vi.fn(() => "INV-2035-TEST0001"),
  createReservationInApi: vi.fn(),
}));

vi.mock(
  "../../../src/data/admin/fixtures/reservations.json",
  async (importOriginal) => {
    const { default: data } = await importOriginal();
    return {
      default: {
        ...data,
        reservations: [
          ...data.reservations,
          {
            ...data.reservations[0],
            reservationId: "REN-UNPAID",
            payment: { method: "", collectionPlan: "AT_PICKUP" },
          },
        ],
      },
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
  vi.mocked(createInvoiceInApi).mockReset();
  vi.mocked(createReservationInApi).mockReset();
  vi.stubEnv("DEV", true);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "true");
  localStorage.clear();
  vi.spyOn(window, "print").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  localStorage.clear();
});
const change = (name, value) =>
  fireEvent.change(document.querySelector(`[name="${name}"]`), {
    target: { value },
  });
const click = (name) => fireEvent.click(screen.getByRole("button", { name }));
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

it("renders unset invoice values for every scheme and marks checked items verified", () => {
  render(<Billing portalRoot={document.body} />);
  expect(
    screen.getByText(billingContent.content.displayText.page.headerStatus),
  ).toBeInTheDocument();
  for (const scheme of billingContent.content.billingSchemes) {
    click(new RegExp(scheme.label));
    click(/Preview/i);
    expect(screen.getByRole("dialog")).toHaveTextContent("Not calculated");
    expect(screen.getByRole("dialog")).toHaveTextContent("—");
    click("Close");
  }
  click(/Add.*Charge/i);
  fireEvent.click(screen.getAllByRole("checkbox")[0]);
  click(/Preview/i);
  expect(screen.getByRole("dialog")).toHaveTextContent("Custom charge");
  expect(screen.getByRole("dialog")).toHaveTextContent("Verified");
});

it("shows GST separately when a tax rate is supplied", () => {
  render(<Billing portalRoot={document.body} />);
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
  expect(screen.getByRole("dialog")).toHaveTextContent("GST (18%)");
  expect(screen.getByRole("dialog")).toHaveTextContent("180");
});

it("keeps the reservation payment menu open for an inside click", () => {
  render(<Reservations />);
  click(/Select payment method/);
  fireEvent.mouseDown(screen.getAllByText("Select payment method")[0]);
  expect(screen.getAllByText("Select payment method").length).toBeGreaterThan(
    1,
  );
});

it("requires an explicit customer or owner on both intake forms", () => {
  render(<Reservations />);
  dates();
  fireEvent.submit(document.querySelector("form"));
  expect(
    screen.getByText("Choose whether the customer or owner is responsible."),
  ).toBeInTheDocument();

  cleanup();
  render(<Billing portalRoot={document.body} />);
  selectBillingAttribution();
  dates();
  click(/Create Final Bill/i);
  expect(
    screen.getByText("Choose whether the customer or owner is responsible."),
  ).toBeInTheDocument();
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

it("loads pickup collection for an existing unpaid reservation", () => {
  render(<Reservations reservationId="REN-UNPAID" />);
  expect(screen.getByRole("button", { name: /Not paid/ })).toBeInTheDocument();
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

it("requires billing attribution and a method for money received", () => {
  render(<Billing portalRoot={document.body} />);
  click(/Create Final Bill/i);
  expect(screen.getByText(/select who created this record/i)).toBeVisible();
  selectBillingParty();
  change("returnPaid", "100");
  click(/Create Final Bill/i);
  expect(screen.getByText(/select the payment method/i)).toBeVisible();
  expect(window.print).not.toHaveBeenCalled();
});

it("keeps one reservation reference when preview is opened twice before rendering", () => {
  render(<Reservations />);
  const button = screen.getByRole("button", { name: /Preview Trip Sheet/ });
  act(() => {
    fireEvent.click(button);
    fireEvent.click(button);
  });
  expect(screen.getByRole("dialog")).toHaveTextContent(/RES-\d{8}-\d{8}/);
  expect(screen.getByRole("dialog")).not.toHaveTextContent(
    /RES-\d{8}-\d{8}-\d+/,
  );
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
  expect(draft("ren-rental-reservation-draft").dispatchChecks).toHaveLength(1);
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

it("does not pretend that saved reservation edits have an API route", async () => {
  vi.stubEnv("DEV", false);
  render(<Reservations reservationId="RR-1" />);
  selectReservationParty();
  dates();
  fireEvent.submit(document.querySelector("form"));
  expect(await screen.findByRole("status")).toHaveTextContent(
    "Reservation editing is not connected to the API yet.",
  );
  expect(createReservationInApi).not.toHaveBeenCalled();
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
  vi.mocked(createInvoiceInApi).mockResolvedValue({
    reference: "BILL-01012035-02012035-01",
  });
  render(<Billing portalRoot={document.body} />);
  selectBillingParty();
  dates();
  click(/Create Final Bill/i);
  await waitFor(() => expect(createInvoiceInApi).toHaveBeenCalledOnce());
  expect(await screen.findByRole("dialog")).toBeInTheDocument();

  cleanup();
  vi.mocked(createInvoiceInApi).mockRejectedValueOnce({});
  render(<Billing portalRoot={document.body} />);
  selectBillingParty();
  dates();
  click(/Create Final Bill/i);
  expect(
    await screen.findByRole("dialog", {
      name: "We couldn’t complete that request.",
    }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Close error" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("edits a saved reservation in place and returns to the list", () => {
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
  expect(document.querySelector('[name="customerName"]')).toHaveValue(
    "Old Guest",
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
  (stored) => {
    localStorage.setItem("ren-rental-reservations", stored);
    render(<Reservations reservationId="REN-8840" />);
    expect(document.querySelector('[name="customerName"]')).not.toHaveValue("");
    expect(
      screen.queryByText("Pickup date cannot be in the past"),
    ).not.toBeInTheDocument();
  },
);

it("rejects invalid durations and dates and reports storage failures", () => {
  render(<Reservations reservationId="UNKNOWN" />);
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
  expect(draft("ren-rental-reservation-draft").form.vehicleRegistration).toBe(
    "TN01TEST",
  );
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
  expect(draft("ren-rental-billing-draft")).toMatchObject({
    form: { customerPhone: "9876543210", dailyRate: "2000" },
    customCharges: [{ label: "Parking", amount: "50" }],
    dispatchChecks: [],
  });
  click(/Preview/i);
  expect(screen.getByRole("dialog")).toHaveTextContent("2,200");
  click(/Print/i);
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
    expect(screen.getByRole("dialog")).toHaveTextContent(
      scheme.id === "km" ? "1,500" : "5,000",
    );
    click("Close");
  }
  click(/Create Final Bill/i);
  await waitFor(() => expect(window.print).toHaveBeenCalledTimes(2));
  click("Close");
  click(/Reset/i);
  expect(document.querySelector('[name="customerName"]')).toHaveValue("");
  dates("2035-01-02", "2035-01-01");
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw Error("full");
  });
  click(/Save Draft/);
  expect(screen.getByText(/Could not save the draft/)).toBeInTheDocument();
});
