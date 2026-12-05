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
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Reservations from "../src/pages/reservations/reservations";
import Billing from "../src/pages/billing/billing";
import reservationContent from "../src/data/admin-content/reservation-content.json";
import billingContent from "../src/data/admin-content/billing-content.json";

// Test the forms' date/time contract independently of the calendar, which has
// its own interaction tests. This also allows invalid API/input values.
vi.mock("../src/pages/admin/admin-form-components", async (importOriginal) => ({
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
}));

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(window, "print").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});
const change = (name, value) =>
  fireEvent.change(document.querySelector(`[name="${name}"]`), {
    target: { value },
  });
const click = (name) => fireEvent.click(screen.getByRole("button", { name }));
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
const draft = (key) => JSON.parse(localStorage.getItem(key));

it("renders unset invoice values for every scheme and marks checked items verified", () => {
  render(<Billing portalRoot={document.body} />);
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

it("keeps one reservation reference when preview is opened twice before rendering", () => {
  render(<Reservations />);
  const button = screen.getByRole("button", { name: /Preview Trip Sheet/ });
  act(() => {
    fireEvent.click(button);
    fireEvent.click(button);
  });
  expect(screen.getByRole("dialog")).toHaveTextContent("RR-");
});

it("creates an ID on direct submit, replaces invalid storage containers and clears an earlier return date", () => {
  localStorage.setItem("ren-rental-reservations", "{}");
  render(<Reservations />);
  guest();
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
    new RegExp(
      `^${reservationContent.content.reservation.referencePrefix}-\\d{4}-[A-F0-9]{8}$`,
    ),
  );
});

it("creates a reservation, stores calculated totals, prints, and resets without duplicating its ID", async () => {
  render(<Reservations />);
  guest();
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
  dates();
  fireEvent.submit(document.querySelector("form"));
  expect(draft("ren-rental-reservations")).toHaveLength(1);
  expect(draft("ren-rental-reservations")[0]).toMatchObject({
    reservationId: "REN-TEST",
    createdAt: "2026-01-01",
    customerName: "Test Guest",
  });
  expect(navigate).toHaveBeenCalledWith("/admin/all-reservations");
  click(/Back to Reservations/);
  expect(navigate).toHaveBeenCalledTimes(2);
});

it.each(["bad json", "{}", "[]"])(
  "loads a mock reservation despite storage containing %s",
  (stored) => {
    localStorage.setItem("ren-rental-reservations", stored);
    render(<Reservations reservationId="REN-8840" />);
    expect(document.querySelector('[name="customerName"]')).not.toHaveValue("");
    fireEvent.submit(document.querySelector("form"));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Pickup date cannot be in the past",
    );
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
