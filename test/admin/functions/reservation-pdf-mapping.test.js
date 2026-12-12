/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { describe, expect, it } from "vitest";
import {
  reservationToPdfForm,
  reservationToPdfTotals,
  vehicleDisplayName,
} from "../../../src/pages/admin/reservations/reservation-pdf-data.js";

describe("reservation PDF data adapters", () => {
  it("formats vehicle names with available fields only", () => {
    expect(vehicleDisplayName({ name: "Fleet car" })).toBe("Fleet car");
    expect(
      vehicleDisplayName({ make: "Renault", model: "Triber", modelYear: 0 }),
    ).toBe("Renault Triber");
    expect(vehicleDisplayName({})).toBe("");
  });

  it("uses safe values when legacy reservation fields are missing", () => {
    expect(
      reservationToPdfForm({
        reservationId: "REN-LEGACY",
        customerSnapshot: {},
        vehicleSnapshot: {},
        pricing: {},
        payment: { collectionPlan: "AT_PICKUP" },
        driver: {},
        itinerary: {},
        pickupAt: null,
        returnAt: null,
      }),
    ).toMatchObject({
      customerName: "",
      customerPhone: "",
      selfDrive: true,
      takenBy: "CUSTOMER",
      pickupDate: "",
      returnDate: "",
      vehicleName: "",
      vehicleRegistration: "",
      billingScheme: "day",
      paymentMode: "not-paid",
    });
  });

  it("maps the kilometre scheme and saved payment details", () => {
    expect(
      reservationToPdfForm({
        reservationId: "REN-KM",
        customerSnapshot: { fullName: "Guest", phoneNumber: "abc1234567890" },
        vehicleSnapshot: {
          make: "Renault",
          model: "Triber",
          registrationNumber: "TN01",
        },
        pricing: { billingScheme: "KILOMETRE" },
        payment: { method: "UPI" },
        driver: { governmentId: "DL", emergencyContact: "999" },
        itinerary: { terrain: "hill" },
        pickupAt: "2027-01-01T04:30:00.000Z",
        returnAt: "2027-01-02T04:30:00.000Z",
        selfDrive: false,
      }),
    ).toMatchObject({
      customerName: "Guest",
      customerPhone: "1234567890",
      vehicleName: "Renault Triber",
      vehicleRegistration: "TN01",
      billingScheme: "km",
      paymentMode: "upi",
      selfDrive: false,
    });
  });

  it("handles null pricing and payment with an unlabelled legacy vehicle", () => {
    expect(
      reservationToPdfForm({
        reservationId: "REN-OLD",
        customerSnapshot: {},
        vehicleSnapshot: { make: "Renault", model: "Triber", modelYear: 2024 },
        pricing: null,
        payment: null,
        driver: {},
        itinerary: {},
      }),
    ).toMatchObject({
      vehicleName: "Renault Triber (2024)",
      billingScheme: "day",
      paymentMode: "",
    });
    expect(
      reservationToPdfTotals({
        pricing: null,
        payment: null,
      }),
    ).toBeNull();
    expect(
      reservationToPdfTotals({
        pricing: { totalAmountInRupees: 250 },
        payment: null,
      }),
    ).toMatchObject({
      grossTotal: 250,
      advancePaid: 0,
      balanceDue: 250,
    });
  });

  it("handles absent totals, numeric defaults, and explicit balances", () => {
    expect(reservationToPdfTotals({ pricing: {} })).toBeNull();
    expect(
      reservationToPdfTotals({
        pricing: {
          totalAmountInRupees: "invalid",
          terrainSurchargeInRupees: "invalid",
        },
        payment: {
          securityDepositInRupees: "invalid",
          advancePaidInRupees: "invalid",
          balanceDueInRupees: "invalid",
        },
      }),
    ).toMatchObject({
      baseRental: 0,
      terrainSurcharge: 0,
      securityDeposit: 0,
      advancePaid: 0,
      balanceDue: 0,
    });
    expect(
      reservationToPdfTotals({
        pricing: { totalAmountInRupees: 1000, terrainSurchargeInRupees: 100 },
        payment: { securityDepositInRupees: 200, advancePaidInRupees: 300 },
      }),
    ).toMatchObject({ baseRental: 700, balanceDue: 700 });
  });
});
