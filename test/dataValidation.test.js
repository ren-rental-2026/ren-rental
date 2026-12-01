import { describe, expect, it } from "vitest";
import reservations from "../src/data/all-reservation-data.json";
import billing from "../src/data/billing-history-data.json";
import entities from "../src/data/entities.json";
import {
  validateBillingPayload,
  validateReservationsPayload,
} from "../src/data/data-validation";

function clone(value) {
  return structuredClone(value);
}

describe("mock data validation", () => {
  it.each(["customers", "vehicles"])(
    "rejects a malformed %s entity collection",
    (key) => {
      const original = entities[key];
      try {
        entities[key] = {};
        expect(() => validateReservationsPayload(reservations)).toThrow(
          `entities.${key}`,
        );
      } finally {
        entities[key] = original;
      }
    },
  );
  it("accepts the reservation and billing payloads", () => {
    expect(validateReservationsPayload(reservations)).toBe(reservations);
    expect(validateBillingPayload(billing)).toBe(billing);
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
    ["money", (data) => (data.reservations[0].pricing.totalAmountInPaise = -1)],
    ["currency", (data) => (data.reservations[0].pricing.currency = "USD")],
    ["itinerary", (data) => delete data.reservations[0].itinerary],
    ["driver", (data) => delete data.reservations[0].driver.governmentId],
    ["payment", (data) => (data.reservations[0].payment.mode = "")],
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
    ["money", (data) => (data.invoices[0].totalAmountInPaise = -1)],
  ])("rejects invalid %s invoice data", (_, mutate) => {
    const data = clone(billing);
    mutate(data);
    expect(() => validateBillingPayload(data)).toThrow("Invalid data");
  });
});
