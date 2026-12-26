/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  exportHistory,
  getAdminInvoicesForReservation,
  getAdminInvoices,
  getAdminInvoiceById,
  getAdminReservationById,
  getAdminReservations,
  markAdminReservationCompleted,
  voidAdminInvoice,
} from "../../../src/services/admin/records.js";

it("limits exports using totals, accumulated rows and page counts", async () => {
  stubApiPages([{ data: [], pagination: { total: 5001 } }]);
  await expect(exportHistory("invoices")).rejects.toMatchObject({
    code: "EXPORT_LIMIT_EXCEEDED",
  });
  stubApiPages(
    Array.from({ length: 50 }, () => ({
      data: [],
      pagination: { totalPages: 51 },
    })),
  );
  await expect(exportHistory("invoices")).rejects.toMatchObject({
    code: "EXPORT_LIMIT_EXCEEDED",
  });
});
import {
  getLocalMockReservationById,
  localAdminRecords,
  recordLocalMockInvoicePayment,
  voidLocalMockInvoice,
  updateLocalMockReservationStatus,
} from "../../../src/services/admin/records-mock.js";
import { invoices } from "../../../src/data/admin/fixtures/invoices.json";
import { reservations } from "../../../src/data/admin/fixtures/reservations.json";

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

it("rejects missing local reservations and combines export cancellation signals", async () => {
  vi.stubEnv("DEV", true);
  await expect(getAdminReservationById("missing")).rejects.toThrow(
    "The reservation could not be found.",
  );
  await expect(getAdminReservationById("REN-8843")).resolves.toMatchObject({
    reservationId: "REN-8843",
  });
  stubApiPages([{ data: [], pagination: { totalPages: 1 } }]);
  await expect(
    exportHistory("invoices", undefined, new AbortController().signal),
  ).resolves.toEqual([]);
});

describe("admin record API adapters", () => {
  it("looks up invoices by display or API id and rejects invalid or unknown ids", async () => {
    await expect(getAdminInvoiceById("")).rejects.toThrow(
      "An invoice identifier is required.",
    );

    vi.stubEnv("DEV", true);
    vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "true");
    await expect(getAdminInvoiceById("missing")).rejects.toThrow(
      "The invoice could not be found.",
    );
    await expect(
      getAdminInvoiceById(invoices[0].invoiceId),
    ).resolves.toMatchObject({ invoiceId: invoices[0].invoiceId });
    vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
    stubApiPages([
      { data: { id: "db-invoice", reference: "INV-100", reservation: {} } },
    ]);
    await expect(getAdminInvoiceById("INV-100")).resolves.toMatchObject({
      invoiceId: "INV-100",
      apiId: "db-invoice",
    });
    stubApiPages([{ data: null }]);
    await expect(getAdminInvoiceById("missing")).rejects.toThrow(
      "invalid response",
    );
  });

  it("rejects an absent or invalid reservation detail response", async () => {
    await expect(getAdminReservationById("")).rejects.toThrow(
      "A reservation identifier is required.",
    );

    vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
    stubApiPages([{ data: null }]);
    await expect(getAdminReservationById("db-reservation")).rejects.toThrow(
      "reservation detail API returned an invalid response",
    );
  });

  it("finds local reservation details by API id and rejects unknown ids", () => {
    expect(getLocalMockReservationById("db-REN-8843")).toMatchObject({
      reservationId: "REN-8843",
    });
    expect(getLocalMockReservationById("missing")).toBeNull();
    expect(() =>
      updateLocalMockReservationStatus("missing", "COMPLETED"),
    ).toThrow("The mock reservation could not be found.");
  });

  it("validates invoice existence and exact local mock payment balance", () => {
    const testInvoice = {
      invoiceId: "INV-COVERAGE-LOCAL-PAYMENT",
      reservationId: "REN-COVERAGE-LOCAL-PAYMENT",
      status: "PENDING",
      totalAmountInRupees: 1250,
      paidAmountInRupees: 0,
    };
    invoices.push(testInvoice);
    try {
      expect(() =>
        recordLocalMockInvoicePayment("missing-invoice", { amountRupees: 1 }),
      ).toThrow("The mock invoice could not be found.");
      expect(() =>
        recordLocalMockInvoicePayment(testInvoice.invoiceId, {
          amountRupees: 1249,
        }),
      ).toThrow("The payment must settle the invoice's remaining balance.");

      const result = recordLocalMockInvoicePayment(testInvoice.invoiceId, {
        method: "UPI",
        collection: "AT_RETURN",
        amountRupees: 1250,
      });
      expect(result.invoice.status).toBe("PAID");
      expect(result.payment.externalReference).toBeNull();

      testInvoice.status = "PAID";
      const zeroBalanceResult = recordLocalMockInvoicePayment(
        testInvoice.invoiceId,
        { method: "UPI", collection: "AT_RETURN", amountRupees: 0 },
      );
      expect(zeroBalanceResult.payment.amountRupees).toBe(0);

      const alreadyPaidInvoice = {
        invoiceId: "INV-COVERAGE-ALREADY-PAID",
        reservationId: "REN-COVERAGE-ALREADY-PAID",
        status: "PAID",
        totalAmountInRupees: 900,
        paidAmountInRupees: 900,
      };
      invoices.push(alreadyPaidInvoice);
      expect(
        recordLocalMockInvoicePayment(alreadyPaidInvoice.invoiceId, {
          method: "UPI",
          collection: "AT_RETURN",
          amountRupees: 0,
        }).payment.amountRupees,
      ).toBe(0);
      invoices.splice(invoices.indexOf(alreadyPaidInvoice), 1);
    } finally {
      invoices.splice(invoices.indexOf(testInvoice), 1);
    }
  });

  it("voids only unpaid local mock invoices and retains the reason", async () => {
    const testInvoice = {
      invoiceId: "INV-COVERAGE-VOID",
      reservationId: "REN-COVERAGE-VOID",
      customerId: "CUS-0001",
      status: "PENDING",
      totalAmountInRupees: 1250,
      paidAmountInRupees: 0,
      payments: [],
      lineItems: [],
    };
    const invoiceWithPayment = {
      ...testInvoice,
      invoiceId: "INV-COVERAGE-VOID-WITH-PAYMENT",
      payments: [{ amountRupees: 1 }],
    };
    const invoiceForService = {
      ...testInvoice,
      invoiceId: "INV-COVERAGE-VOID-SERVICE",
    };
    invoices.push(testInvoice);
    invoices.push(invoiceWithPayment);
    invoices.push(invoiceForService);
    try {
      expect(() => voidLocalMockInvoice("missing", "Mistake")).toThrow(
        "The mock invoice could not be found.",
      );
      expect(() => voidLocalMockInvoice(testInvoice.invoiceId, " ")).toThrow(
        "Enter a reason of 1 to 300 characters.",
      );
      expect(() =>
        voidLocalMockInvoice(invoiceForService.invoiceId, undefined),
      ).toThrow("Enter a reason of 1 to 300 characters.");
      expect(() =>
        voidLocalMockInvoice(invoiceForService.invoiceId, "x".repeat(301)),
      ).toThrow("Enter a reason of 1 to 300 characters.");

      const voided = voidLocalMockInvoice(
        testInvoice.invoiceId,
        "Incorrect amount",
      );
      expect(voided).toMatchObject({
        status: "VOID",
        voidReason: "Incorrect amount",
      });
      expect(voided.voidedAt).toBeTruthy();
      expect(() =>
        voidLocalMockInvoice(testInvoice.invoiceId, "Second attempt"),
      ).toThrow("Only unpaid, non-void invoices can be voided.");
      expect(() =>
        voidLocalMockInvoice(invoiceWithPayment.invoiceId, "Has a payment"),
      ).toThrow("Only unpaid, non-void invoices can be voided.");
      vi.stubEnv("DEV", true);
      await expect(
        voidAdminInvoice(
          { invoiceId: invoiceForService.invoiceId },
          "Created through local service",
        ),
      ).resolves.toMatchObject({
        status: "VOID",
        voidReason: "Created through local service",
      });
    } finally {
      invoices.splice(invoices.indexOf(testInvoice), 1);
      invoices.splice(invoices.indexOf(invoiceWithPayment), 1);
      invoices.splice(invoices.indexOf(invoiceForService), 1);
    }
  });

  it("submits invoice void requests through the authenticated Pages route", async () => {
    vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ data: { status: "VOID" } }),
      }),
    );
    const invoice = { invoiceId: "INV-100", apiId: "db-invoice-100" };
    await expect(
      voidAdminInvoice(invoice, "Duplicate invoice"),
    ).resolves.toEqual({ status: "VOID" });
    const [url, options] = fetch.mock.calls[0];
    expect(url).toBe("/api/v1/admin/invoices/db-invoice-100/void");
    expect(options.method).toBe("POST");
    expect(JSON.parse(options.body)).toEqual({ reason: "Duplicate invoice" });
    await expect(voidAdminInvoice(invoice, " ")).rejects.toThrow(
      "Enter a reason of 1 to 300 characters.",
    );
    await expect(voidAdminInvoice(invoice, undefined)).rejects.toThrow(
      "Enter a reason of 1 to 300 characters.",
    );
    await expect(
      voidAdminInvoice({ invoiceId: "INV-2" }, "Mistake"),
    ).rejects.toThrow("This invoice is missing its API identifier.");
  });

  it("maps legacy local invoice and reservation fixtures with missing relations", () => {
    const invoice = invoices[0];
    const reservation = reservations[0];
    const originalInvoice = structuredClone(invoice);
    const originalReservation = structuredClone(reservation);
    try {
      reservation.reference = "";
      reservation.displayReference = "";
      reservation.reservationId = reservation.id;
      invoice.reservationId = "unknown-reservation";
      invoice.customerId = "unknown-customer";
      const mapped = localAdminRecords
        .invoices()
        .find(({ invoiceId }) => invoiceId === invoice.invoiceId);
      expect(mapped).toMatchObject({
        reservationId: "unknown-reservation",
        customerSnapshot: {},
        vehicleSnapshot: {},
        reservationSnapshot: null,
      });
      expect(localAdminRecords.reservations()[0].reference).toBe(
        reservation.reservationId,
      );
    } finally {
      Object.assign(invoice, originalInvoice);
      Object.assign(reservation, originalReservation);
    }
  });

  it("completes a local mock reservation without an API request", async () => {
    vi.stubEnv("DEV", true);
    vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "true");
    const fetchRecords = vi.fn();
    vi.stubGlobal("fetch", fetchRecords);
    const reservation = {
      reservationId: "REN-8843",
      status: "CONFIRMED",
    };
    await expect(
      markAdminReservationCompleted(reservation),
    ).resolves.toMatchObject({
      ...reservation,
      status: "COMPLETED",
    });
    expect(fetchRecords).not.toHaveBeenCalled();
  });

  it("requires the API identifier before completing an API reservation", async () => {
    const fetchRecords = vi.fn();
    vi.stubGlobal("fetch", fetchRecords);
    vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
    await expect(
      markAdminReservationCompleted({ reservationId: "REN-1" }),
    ).rejects.toThrow("missing its API identifier");
    expect(fetchRecords).not.toHaveBeenCalled();
  });

  it.each([
    [
      { status: "COMPLETED", updatedAt: "2026-12-08T10:00:00Z" },
      "2026-12-08T10:00:00Z",
    ],
    [{ status: "COMPLETED" }, "2026-12-01T10:00:00Z"],
  ])(
    "sends completion to the API and retains the prior timestamp if omitted",
    async (data, expectedUpdatedAt) => {
      vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => Response.json({ data })),
      );
      const reservation = {
        apiId: "reservation / id",
        reservationId: "REN-1",
        status: "CONFIRMED",
        updatedAt: "2026-12-01T10:00:00Z",
      };

      await expect(
        markAdminReservationCompleted(reservation),
      ).resolves.toMatchObject({
        status: "COMPLETED",
        updatedAt: expectedUpdatedAt,
      });
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining("reservation%20%2F%20id/status"),
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ status: "COMPLETED" }),
        }),
      );
    },
  );

  it.each(["false", undefined])(
    "requests the configured API in local development when the mock flag is %s",
    async (flag) => {
      vi.stubEnv("DEV", true);
      vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", flag);
      stubApiPages([{ data: [], pagination: { totalPages: 0 } }]);

      await expect(getAdminReservations()).resolves.toMatchObject({
        reservations: [],
        summary: { totalCount: 0, confirmedCount: 0 },
      });
      expect(fetch).toHaveBeenCalledOnce();
    },
  );

  it("loads all reservations in one request and maps API fields for the history screen", async () => {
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
              fullName: "Updated Customer Profile",
              phoneNumber: "9876543210",
              governmentId: "DL-100",
              emergencyPhone: "9876500000",
            },
            vehicle: { id: "vehicle-db-id", make: "Renault", model: "Triber" },
            customerSnapshot: { fullName: "API Guest" },
            vehicleName: "Triber 7 Seater",
            vehicleRegistrationNumber: "TN 01 AA 1234",
            dispatchChecks: ["driving-license-kyc-uploaded"],
            status: "CONFIRMED",
            createdBy: "9432",
            referredBy: "booked-from-web",
            takenBy: "OWNER",
            selfDrive: false,
            createdAt: "2026-11-01T04:30:00.000Z",
            updatedAt: "2026-11-01T04:30:00.000Z",
            intakeRequestId: "00000000-0000-4000-8000-000000000001",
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
          {
            id: "reservation-db-id-2",
            customerId: "customer-db-id-2",
            vehicleId: "vehicle-db-id-2",
            status: "PENDING",
            pickupAt: "2026-12-03T04:00:00.000Z",
            returnAt: "2026-12-04T04:00:00.000Z",
          },
        ],
        summary: {
          totalCount: 2,
          vehicleCount: 1,
          confirmedCount: 1,
          depositsHeldInRupees: 1000,
          pickupLocations: ["Chennai"],
        },
      },
    ]);

    const { reservations, summary } = await getAdminReservations();
    expect(fetch).toHaveBeenCalledOnce();
    expect(String(fetch.mock.calls[0][0])).toContain("page=1");
    expect(String(fetch.mock.calls[0][0])).toContain("pageSize=100");
    expect(reservations[0]).toMatchObject({
      reservationId: "REN-100",
      customerSnapshot: {
        fullName: "Updated Customer Profile",
        phoneNumber: "9876543210",
      },
      vehicleSnapshot: {
        make: "Renault",
        name: "Triber 7 Seater",
        registrationNumber: "TN 01 AA 1234",
      },
      pricing: { billingScheme: "km", totalAmountInRupees: 1500 },
      activeInvoice: null,
    });
    expect(reservations[1]).toMatchObject({
      reservationId: "reservation-db-id-2",
      pricing: {
        currency: "INR",
        billingScheme: "day",
        totalAmountInRupees: 0,
      },
      activeInvoice: null,
    });
    expect(summary).toMatchObject({
      totalCount: 2,
      confirmedCount: 1,
      depositsHeldInRupees: 1000,
      pickupLocations: ["Chennai"],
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
              createdBy: "9432",
              referredBy: "6826",
              takenBy: "OWNER",
              selfDrive: false,
              pickupAt: "2026-12-10T03:30:00.000Z",
              returnAt: "2026-12-12T05:30:00.000Z",
              pickupLocation: "Komarapalayam",
              destination: "Ooty",
              terrain: "hills",
              plannedDistanceKm: 180,
              billingScheme: "DAY",
              dailyRateRupees: 2500,
              extraHourRateRupees: 100,
              totalAmountRupees: 5500,
              advancePaidRupees: 1000,
              securityDepositRupees: 500,
              paymentCollection: "AT_BOOKING",
              customer: null,
              vehicle: { make: "Updated", model: "Fleet Model" },
            },
            customerSnapshot: { id: "customer-db-id", fullName: "API Guest" },
            vehicleSnapshot: { make: "Renault", model: "Triber" },
            status: "PAID",
            billTo: "OWNER",
            intakeSnapshot: { createdBy: "4648", referredBy: "1901" },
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
      billTo: "OWNER",
      createdBy: "4648",
      referredBy: "1901",
      reservationId: "REN-100",
      customerSnapshot: { fullName: "API Guest" },
      vehicleSnapshot: { make: "Renault" },
      reservationSnapshot: {
        createdBy: "9432",
        referredBy: "6826",
        takenBy: "OWNER",
        selfDrive: false,
        pickupAt: "2026-12-10T03:30:00.000Z",
        returnAt: "2026-12-12T05:30:00.000Z",
        itinerary: {
          pickupLocation: "Komarapalayam",
          destination: "Ooty",
          terrain: "hills",
          plannedDistanceKm: 180,
        },
        pricing: {
          billingScheme: "day",
          dailyRateInRupees: 2500,
          extraHourRateInRupees: 100,
          totalAmountInRupees: 5500,
        },
        payment: {
          method: "upi",
          collectionPlan: "AT_BOOKING",
          advancePaidInRupees: 1000,
          securityDepositInRupees: 500,
          balanceDueInRupees: 4500,
        },
      },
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

  it("filters invoice search results by reservation and excludes void bills", async () => {
    vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
    stubApiPages([
      {
        data: [
          { id: "match", reservationId: "REN-10", status: "PAID" },
          { id: "void", reservationId: "REN-10", status: "VOID" },
          { id: "other", reservationId: "REN-11", status: "PAID" },
        ],
      },
    ]);

    await expect(
      getAdminInvoicesForReservation("REN-10"),
    ).resolves.toMatchObject([{ invoiceId: "match", reservationId: "REN-10" }]);
    expect(String(fetch.mock.calls[0][0])).toContain("search=REN-10");
  });

  it("rejects malformed collection responses without requiring pagination metadata", async () => {
    vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
    stubApiPages([{ data: null, pagination: { totalPages: 1 } }]);
    await expect(getAdminReservations()).rejects.toThrow(
      "reservations API returned an invalid response",
    );

    stubApiPages([{ data: null }]);
    await expect(getAdminInvoices()).rejects.toThrow(
      "invoices API returned an invalid response",
    );

    stubApiPages([{ data: [] }]);
    await expect(getAdminInvoices()).resolves.toEqual([]);
  });
});

import {
  getHistoryPage,
  getBillingReservationOptionsPage,
  getBillingReservationOptions,
} from "../../../src/services/admin/records.js";
it("validates history and billing picker contracts and forwards permissions", async () => {
  const filters = { search: "", month: "ALL", status: "ALL", sort: "recent" };
  stubApiPages([
    { data: [], pagination: { total: 0 }, history: { counts: {}, months: [] } },
  ]);
  await expect(
    getHistoryPage("vehicles", filters, { page: 1, pageSize: 12 }),
  ).resolves.toMatchObject({ data: [] });
  stubApiPages([{ data: null }]);
  await expect(
    getHistoryPage("invoices", filters, { page: 1, pageSize: 5 }),
  ).rejects.toThrow("invalid response");
  stubApiPages([{ data: [], pagination: { total: 0 } }]);
  await expect(
    getBillingReservationOptionsPage({ search: "abc", page: 1, pageSize: 5 }),
  ).resolves.toMatchObject({ reservations: [] });
  stubApiPages([{ data: null }]);
  await expect(
    getBillingReservationOptionsPage({ search: "", page: 1, pageSize: 5 }),
  ).rejects.toThrow("invalid response");
  stubApiPages([{ data: [], pagination: { totalPages: 1 } }]);
  await expect(
    getBillingReservationOptions(undefined, ["billing:read"]),
  ).resolves.toEqual({ reservations: [] });
  stubApiPages([{ data: [], pagination: { totalPages: 1 } }]);
  await expect(
    getBillingReservationOptions(undefined, ["reservations:read"]),
  ).resolves.toMatchObject({ reservations: [] });
  stubApiPages([{ data: [], pagination: { totalPages: 1 } }]);
  await expect(exportHistory("invoices", filters)).resolves.toEqual([]);
  stubApiPages([
    {
      data: {
        id: "db-r",
        reference: "R1",
        pickupAt: "2030-01-01T00:00:00Z",
        returnAt: "2030-01-02T00:00:00Z",
      },
    },
  ]);
  await expect(
    getAdminReservationById("db-r", undefined, ["billing:read"]),
  ).resolves.toMatchObject({ reservationId: "R1" });
});
