/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { describe, expect, it } from "vitest";
import reservations from "../../../src/data/admin/fixtures/reservations.json";
import billing from "../../../src/data/admin/fixtures/invoices.json";
import finance from "../../../src/data/admin/fixtures/finance-ledger.json";
import customersFixture from "../../../src/data/admin/fixtures/customers.json";
import vehiclesFixture from "../../../src/data/admin/fixtures/vehicles.json";
import {
  validateBillingPayload,
  validateFinancePayload,
  validateReservationsPayload,
} from "../../../src/data/shared/validation/record-data-validation.js";

const entities = {
  customers: customersFixture.customers,
  vehicles: vehiclesFixture.vehicles,
};

function clone(value) {
  return structuredClone(value);
}

describe("mock data validation", () => {
  it.each(["customers", "vehicles"])(
    "rejects a malformed %s entity collection",
    (key) => {
      const fixture = key === "customers" ? customersFixture : vehiclesFixture;
      const collectionName = key;
      const original = fixture[collectionName];
      try {
        fixture[collectionName] = {};
        expect(() => validateReservationsPayload(reservations)).toThrow(
          `entities.${key}`,
        );
      } finally {
        fixture[collectionName] = original;
      }
    },
  );
  it("accepts the reservation and billing payloads", () => {
    expect(validateReservationsPayload(reservations)).toBe(reservations);
    expect(validateBillingPayload(billing)).toBe(billing);
    expect(validateBillingPayload(billing, reservations)).toBe(billing);
    expect(validateFinancePayload(finance)).toBe(finance);
  });

  it.each([
    [
      "schema version",
      (payload) => (payload.schemaVersion = 99),
      "schemaVersion",
    ],
    [
      "month collection",
      (payload) => (payload.months = null),
      "finance.months",
    ],
    [
      "transaction collection",
      (payload) => (payload.transactions = null),
      "finance.transactions",
    ],
  ])("rejects an invalid Finance fixture %s", (_label, mutate, message) => {
    const invalidFinance = clone(finance);
    mutate(invalidFinance);
    expect(() => validateFinancePayload(invalidFinance)).toThrow(message);
  });

  it("rejects duplicate identifiers and unsupported versions", () => {
    const duplicateReservation = clone(reservations);
    duplicateReservation.reservations[1].reservationId =
      duplicateReservation.reservations[0].reservationId;
    expect(() => validateReservationsPayload(duplicateReservation)).toThrow(
      "duplicate value",
    );
    const duplicateInvoice = clone(billing);
    duplicateInvoice.invoices[1].invoiceId =
      duplicateInvoice.invoices[0].invoiceId;
    expect(() => validateBillingPayload(duplicateInvoice)).toThrow(
      "duplicate value",
    );
    const original = entities.customers[1].customerId;
    try {
      entities.customers[1].customerId = entities.customers[0].customerId;
      expect(() => validateReservationsPayload(reservations)).toThrow(
        "duplicate value",
      );
    } finally {
      entities.customers[1].customerId = original;
    }
    const originalCustomerVersion = customersFixture.schemaVersion;
    try {
      customersFixture.schemaVersion = 99;
      expect(() => validateReservationsPayload(reservations)).toThrow(
        "customers.schemaVersion",
      );
    } finally {
      customersFixture.schemaVersion = originalCustomerVersion;
    }
    const originalVehicleVersion = vehiclesFixture.schemaVersion;
    try {
      vehiclesFixture.schemaVersion = 99;
      expect(() => validateReservationsPayload(reservations)).toThrow(
        "vehicles.schemaVersion",
      );
    } finally {
      vehiclesFixture.schemaVersion = originalVehicleVersion;
    }
    for (const [document, validate] of [
      [reservations, validateReservationsPayload],
      [billing, validateBillingPayload],
    ]) {
      const invalid = clone(document);
      invalid.schemaVersion = 99;
      expect(() => validate(invalid)).toThrow("schemaVersion");
    }
  });

  it("rejects invalid linked invoices and unreconciled payments", () => {
    const unmatched = clone(billing);
    unmatched.invoices[0].reservationId = "REN-MISSING";
    expect(() => validateBillingPayload(unmatched, reservations)).toThrow(
      "known reservation",
    );
    const wrongCustomer = clone(billing);
    wrongCustomer.invoices[0].customerId = "CUS-0002";
    expect(() => validateBillingPayload(wrongCustomer, reservations)).toThrow(
      "linked reservation customer",
    );
    expect(() => validateBillingPayload(billing, {})).toThrow("reservations");
    expect(validateBillingPayload(billing, null)).toBe(billing);
    const badPayment = clone(reservations);
    badPayment.reservations[0].payment.balanceDueInRupees += 1;
    expect(() => validateReservationsPayload(badPayment)).toThrow(
      "rental total",
    );
    const badDate = clone(reservations);
    badDate.reservations[0].pickupAt = "2026-02-30T04:30:00.000Z";
    expect(() => validateReservationsPayload(badDate)).toThrow("UTC timestamp");
  });
  it("rejects malformed invoice line items and totals", () => {
    const invalidCases = [
      (row) => {
        row.lineItems = [];
      },
      (row) => {
        row.lineItems[0].quantity = 0;
      },
      (row) => {
        row.lineItems[0].quantity = 2;
      },
      (row) => {
        row.subtotalInRupees += 1;
      },
      (row) => {
        row.taxAmountInRupees += 1;
      },
    ];
    for (const mutate of invalidCases) {
      const document = clone(billing);
      mutate(document.invoices[0]);
      expect(() => validateBillingPayload(document)).toThrow("Invalid data");
    }
  });

  it.each([
    ["reservations", (data) => (data.reservations = "bad")],
    ["reservation id", (data) => delete data.reservations[0].reservationId],
    ["reservation status", (data) => (data.reservations[0].status = "UNKNOWN")],
    [
      "customer reference",
      (data) => (data.reservations[0].customerId = "missing"),
    ],
    [
      "vehicle reference",
      (data) => (data.reservations[0].vehicleId = "missing"),
    ],
    ["pickup timestamp", (data) => (data.reservations[0].pickupAt = "bad")],
    [
      "return order",
      (data) => (data.reservations[0].returnAt = data.reservations[0].pickupAt),
    ],
    [
      "money",
      (data) => (data.reservations[0].pricing.totalAmountInRupees = -1),
    ],
    ["currency", (data) => (data.reservations[0].pricing.currency = "USD")],
    ["itinerary", (data) => delete data.reservations[0].itinerary],
    ["driver", (data) => delete data.reservations[0].driver.governmentId],
    ["payment", (data) => (data.reservations[0].payment.method = "")],
    [
      "operations",
      (data) => (data.reservations[0].operations.fuelLevelPercent = 101),
    ],
  ])("rejects invalid %s reservation data", (_, mutate) => {
    const data = clone(reservations);
    mutate(data);
    expect(() => validateReservationsPayload(data)).toThrow("Invalid data");
  });

  it.each([
    ["invoices", (data) => (data.invoices = "bad")],
    ["invoice id", (data) => delete data.invoices[0].invoiceId],
    ["reservation reference", (data) => delete data.invoices[0].reservationId],
    ["customer reference", (data) => (data.invoices[0].customerId = "missing")],
    ["status", (data) => (data.invoices[0].status = "UNKNOWN")],
    ["issued timestamp", (data) => (data.invoices[0].issuedAt = "bad")],
    ["due timestamp", (data) => (data.invoices[0].dueAt = "bad")],
    ["money", (data) => (data.invoices[0].totalAmountInRupees = -1)],
  ])("rejects invalid %s invoice data", (_, mutate) => {
    const data = clone(billing);
    mutate(data);
    expect(() => validateBillingPayload(data)).toThrow("Invalid data");
  });
});
