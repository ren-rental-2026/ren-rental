/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getAdminInvoices,
  getAdminReservations,
} from "../src/services/getAdminRecords.js";

function stubApiPages(pages) {
  let requestIndex = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(() => {
      const body = pages[requestIndex++];
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => body,
      });
    }),
  );
}

beforeEach(() => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "true");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("admin record API adapters", () => {
  it.each(["false", undefined])(
    "requests the configured API in local development when the mock flag is %s",
    async (flag) => {
      vi.stubEnv("DEV", true);
      vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", flag);
      stubApiPages([{ data: [], pagination: { totalPages: 0 } }]);

      await expect(getAdminReservations()).resolves.toEqual([]);
      expect(fetch).toHaveBeenCalledOnce();
    },
  );

  it("loads every reservation page and maps API fields for the history screen", async () => {
    stubApiPages([
      {
        data: [
          {
            id: "reservation-db-id",
            reference: "REN-100",
            customerId: "customer-db-id",
            vehicleId: "vehicle-db-id",
            customer: {
              id: "customer-db-id",
              fullName: "API Guest",
              phoneNumber: "9876543210",
              governmentId: "DL-100",
              emergencyPhone: "9876500000",
            },
            vehicle: { id: "vehicle-db-id", make: "Renault", model: "Triber" },
            status: "ACTIVE",
            pickupAt: "2026-12-01T04:00:00.000Z",
            returnAt: "2026-12-02T04:00:00.000Z",
            pickupLocation: "Chennai",
            destination: "Airport",
            terrain: "highway",
            plannedDistanceKm: 20,
            billingScheme: "KILOMETRE",
            paymentMethod: "UPI",
            currency: "INR",
            totalAmountRupees: 1500,
            advancePaidRupees: 300,
            securityDepositRupees: 1000,
            perKmRateRupees: 15,
          },
        ],
        pagination: { totalPages: 2 },
      },
      {
        data: [
          {
            id: "reservation-db-id-2",
            customerId: "customer-db-id-2",
            vehicleId: "vehicle-db-id-2",
            status: "PENDING",
            pickupAt: "2026-12-03T04:00:00.000Z",
            returnAt: "2026-12-04T04:00:00.000Z",
          },
        ],
        pagination: { totalPages: 2 },
      },
    ]);

    const reservations = await getAdminReservations();
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(String(fetch.mock.calls[0][0])).toContain("page=1&pageSize=100");
    expect(String(fetch.mock.calls[1][0])).toContain("page=2&pageSize=100");
    expect(reservations[0]).toMatchObject({
      reservationId: "REN-100",
      customerSnapshot: { fullName: "API Guest" },
      vehicleSnapshot: { make: "Renault" },
      pricing: { billingScheme: "km", totalAmountInRupees: 1500 },
      driver: { governmentId: "DL-100", emergencyContact: "9876500000" },
      itinerary: { pickupLocation: "Chennai", terrain: "highway" },
      payment: { method: "upi", balanceDueInRupees: 1200 },
    });
    expect(reservations[1]).toMatchObject({
      reservationId: "reservation-db-id-2",
      pricing: {
        currency: "INR",
        billingScheme: "day",
        totalAmountInRupees: 0,
      },
      driver: { governmentId: "", emergencyContact: "" },
      itinerary: {
        pickupLocation: "",
        terrain: "highway",
        plannedDistanceKm: 0,
      },
      payment: {
        method: "",
        securityDepositInRupees: 0,
        balanceDueInRupees: 0,
      },
    });
  });

  it("maps invoice relations and uses safe defaults when optional API fields are absent", async () => {
    stubApiPages([
      {
        data: [
          {
            id: "invoice-db-id",
            reference: "INV-100",
            reservation: {
              id: "reservation-db-id",
              reference: "REN-100",
              customerId: "customer-db-id",
              paymentMethod: "UPI",
              customer: null,
              vehicle: { make: "Updated", model: "Fleet Model" },
            },
            customerSnapshot: { id: "customer-db-id", fullName: "API Guest" },
            vehicleSnapshot: { make: "Renault", model: "Triber" },
            status: "PAID",
            totalRupees: 1500,
            subtotalRupees: 1400,
            taxRupees: 100,
            discountRupees: 0,
            lineItems: [
              { description: "Rental", quantity: 1, unitAmountRupees: 1400 },
              {
                description: "Tax",
                quantity: 1,
                unitAmountRupees: 100,
                amountRupees: 100,
              },
            ],
            payments: [{ amountRupees: 1500 }],
          },
          {
            id: "invoice-db-id-2",
            reservationId: "reservation-db-id-2",
            status: "VOID",
          },
        ],
        pagination: { totalPages: 1 },
      },
    ]);

    const invoices = await getAdminInvoices();
    expect(invoices[0]).toMatchObject({
      invoiceId: "INV-100",
      reservationId: "REN-100",
      customerSnapshot: { fullName: "API Guest" },
      vehicleSnapshot: { make: "Renault" },
      reservationSnapshot: { payment: { method: "UPI" } },
      lineItems: [{ amountInRupees: 1400 }, { amountInRupees: 100 }],
      totalAmountInRupees: 1500,
      paidAmountInRupees: 1500,
    });
    expect(invoices[1]).toMatchObject({
      invoiceId: "invoice-db-id-2",
      reservationId: "reservation-db-id-2",
      customerSnapshot: {},
      vehicleSnapshot: {},
      lineItems: [],
      totalAmountInRupees: 0,
      paidAmountInRupees: 0,
    });
  });

  it("rejects malformed collection responses and pagination metadata", async () => {
    stubApiPages([{ data: null, pagination: { totalPages: 1 } }]);
    await expect(getAdminReservations()).rejects.toThrow(
      "reservations API returned an invalid response",
    );

    stubApiPages([{ data: [], pagination: { totalPages: "invalid" } }]);
    await expect(getAdminInvoices()).rejects.toThrow(
      "invoices API returned invalid pagination",
    );
  });
});
