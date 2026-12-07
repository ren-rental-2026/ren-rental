/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { beforeEach, expect, it, vi } from "vitest";

const { apiRequest } = vi.hoisted(() => ({ apiRequest: vi.fn() }));
vi.mock("../src/lib/api.js", () => ({ apiRequest }));

const {
  createInvoiceInApi,
  createInvoiceReference,
  createReservationInApi,
  createReservationIntakePayload,
} = await import("../src/services/submitAdminIntake.js");

beforeEach(() => apiRequest.mockReset());

it("recovers an already saved invoice without creating another on retry", async () => {
  const invoice = { reference: "INV-2035-TEST0001" };
  apiRequest.mockResolvedValue({ data: [invoice] });
  await expect(
    createInvoiceInApi({ reference: invoice.reference, retry: true }),
  ).resolves.toEqual(invoice);
  expect(apiRequest).toHaveBeenCalledExactlyOnceWith(
    "/invoices?search=INV-2035-TEST0001",
    { cache: "no-store", expectedStatus: 200 },
  );
});

it("creates the invoice when a retry lookup finds no previously saved invoice", async () => {
  apiRequest
    .mockResolvedValueOnce({ data: [] })
    .mockResolvedValueOnce({
      data: [{ id: "reservation-id", reference: "RR-1" }],
    })
    .mockResolvedValueOnce({ data: { reference: "INV-RETRY" } });

  await expect(
    createInvoiceInApi({
      form: { bookingId: "RR-1" },
      customCharges: [],
      dispatchChecks: [],
      reference: "INV-RETRY",
      retry: true,
    }),
  ).resolves.toEqual({ reference: "INV-RETRY" });

  expect(apiRequest).toHaveBeenCalledTimes(3);
  expect(apiRequest).toHaveBeenNthCalledWith(1, "/invoices?search=INV-RETRY", {
    cache: "no-store",
    expectedStatus: 200,
  });
  expect(apiRequest.mock.calls[2][1]).toMatchObject({
    method: "POST",
    expectedStatus: 201,
  });
});

it("maps and submits all reservation intake fields", async () => {
  const form = {
    requestId: "22222222-2222-4222-8222-222222222222",
    customerName: " Test Guest ",
    customerPhone: "987-654-3210",
    customerEmail: "",
    governmentId: "",
    emergencyContact: "",
    vehicleRegistration: "TN34MC7845",
    vehicleName: " Triber 7 Seater ",
    createdBy: "9432",
    referredBy: "booked-from-web",
    takenBy: "OWNER",
    selfDrive: false,
    pickupDate: "2035-01-01",
    pickupTime: "09:00",
    returnDate: "2035-01-02",
    returnTime: "09:00",
    billingScheme: "day",
    dailyRate: "2000",
    extraHourRate: "100",
    perKmRate: "",
    packageAmount: "",
    pickupLocation: "Chennai",
    destination: "Madurai",
    terrain: "highway",
    plannedDistance: "300",
    advancePaid: "500",
    securityDeposit: "1000",
    paymentMode: "upi",
  };
  const payload = createReservationIntakePayload(form, [
    "advance-deposit-secured",
  ]);
  expect(payload).toMatchObject({
    requestId: "22222222-2222-4222-8222-222222222222",
    customer: {
      fullName: "Test Guest",
      phoneNumber: "9876543210",
      email: null,
      governmentId: null,
      emergencyPhone: null,
    },
    billingScheme: "DAY",
    vehicleRegistrationNumber: "TN34MC7845",
    dailyRateRupees: 2000,
    paymentMethod: "UPI",
    paymentCollection: "AT_BOOKING",
    selfDrive: false,
    referredBy: "booked-from-web",
    takenBy: "OWNER",
  });
  expect(payload.perKmRateRupees).toBeNull();
  expect(payload).not.toHaveProperty("vehicleName");
  apiRequest.mockResolvedValue({
    data: { id: "reservation-id", reference: "06122026_01012035_01" },
  });
  await createReservationInApi(form, []);
  expect(apiRequest).toHaveBeenCalledWith(
    "/reservations/intake",
    expect.objectContaining({ method: "POST", expectedStatus: 201 }),
  );
});

it("maps unpaid kilometre reservations with attribution and no payment method", () => {
  const payload = createReservationIntakePayload(
    {
      requestId: "33333333-3333-4333-8333-333333333333",
      customerName: "Test Guest",
      customerPhone: "9876543210",
      customerEmail: "",
      governmentId: "",
      emergencyContact: "",
      vehicleRegistration: "TN 01 AA 1234",
      createdBy: "9432",
      referredBy: "booked-from-web",
      takenBy: "CUSTOMER",
      pickupDate: "2035-01-01",
      pickupTime: "09:00",
      returnDate: "2035-01-02",
      returnTime: "09:00",
      billingScheme: "km",
      dailyRate: "",
      extraHourRate: "",
      perKmRate: "10",
      packageAmount: "",
      pickupLocation: "Chennai",
      destination: "Madurai",
      terrain: "highway",
      plannedDistance: "100",
      advancePaid: "",
      securityDeposit: "",
      paymentMode: "not-paid",
    },
    [],
  );
  expect(payload).toMatchObject({
    billingScheme: "KILOMETRE",
    paymentCollection: "AT_PICKUP",
    createdBy: "9432",
    referredBy: "booked-from-web",
    plannedDistanceKm: 100,
    advancePaidRupees: 0,
  });
  expect(payload).not.toHaveProperty("paymentMethod");
});

it("looks up the exact reservation and submits a normalized invoice intake", async () => {
  apiRequest
    .mockResolvedValueOnce({
      data: [
        { id: "other-id", reference: "RR-OTHER" },
        {
          id: "reservation-id",
          reference: "RR-2026-TEST0001",
          paymentMethod: "UPI",
        },
      ],
    })
    .mockResolvedValueOnce({ data: { reference: "INV-2026-ABC12345" } });
  const invoice = await createInvoiceInApi({
    form: {
      bookingId: "RR-2026-TEST0001",
      createdBy: "9432",
      referredBy: "booked-from-web",
      billTo: "OWNER",
      pickupDate: "2035-01-01",
      pickupTime: "09:00",
      returnDate: "2035-01-02",
      returnTime: "09:00",
      billingScheme: "package",
      dailyRate: "",
      extraHourRate: "",
      perKmRate: "",
      packageAmount: "5000",
      odometerStart: "1000",
      odometerReturn: "1200",
      includedDistance: "50",
      tollCharges: "20",
      fuelCharges: "",
      driverCharges: "",
      cleaningCharges: "",
      lateReturnCharges: "",
      damageCharges: "",
      discount: "100",
      gstRate: "18",
      advancePaid: "1000",
      returnPaid: "500",
      paymentMode: "upi",
      securityDeposit: "",
    },
    customCharges: [
      { label: "Parking", amount: "50" },
      { label: "", amount: "20" },
      { label: "Incomplete", amount: "" },
    ],
    dispatchChecks: ["fuel-level-verified"],
    reference: "INV-2026-ABC12345",
  });
  expect(invoice.reference).toBe("INV-2026-ABC12345");
  expect(apiRequest).toHaveBeenNthCalledWith(
    1,
    "/reservations?search=RR-2026-TEST0001",
    expect.objectContaining({ method: "GET", expectedStatus: 200 }),
  );
  const [, options] = apiRequest.mock.calls[1];
  const sent = JSON.parse(options.body);
  expect(sent).toMatchObject({
    reference: "INV-2026-ABC12345",
    reservationId: "reservation-id",
  });
  expect(sent.intake).toMatchObject({
    billingScheme: "PACKAGE",
    billTo: "OWNER",
    packageAmountRupees: 5000,
    paymentMethod: "UPI",
    tollChargesRupees: 20,
    customCharges: [{ description: "Parking", amountRupees: 50 }],
  });
  expect(sent.intake.dailyRateRupees).toBeNull();
});

it("includes billing attribution when selected and maps kilometre billing", async () => {
  apiRequest
    .mockResolvedValueOnce({
      data: [
        { id: "reservation-id", reference: "RR-1", paymentMethod: "CASH" },
      ],
    })
    .mockResolvedValueOnce({ data: { reference: "INV-TEST" } });
  await createInvoiceInApi({
    form: {
      bookingId: "RR-1",
      createdBy: "4648",
      referredBy: "6826",
      billTo: "OWNER",
      pickupDate: "2035-01-01",
      pickupTime: "09:00",
      returnDate: "2035-01-02",
      returnTime: "09:00",
      billingScheme: "km",
      perKmRate: "10",
    },
    customCharges: [],
    dispatchChecks: [],
    reference: "INV-TEST",
  });
  const sent = JSON.parse(apiRequest.mock.calls[1][1].body);
  expect(sent.intake).toMatchObject({
    billingScheme: "KILOMETRE",
    createdBy: "4648",
    referredBy: "6826",
    billTo: "OWNER",
  });
  expect(sent.intake).not.toHaveProperty("paymentMethod");
});

it("fails clearly if the entered reservation reference is absent", async () => {
  apiRequest.mockResolvedValue({ data: [] });
  await expect(
    createInvoiceInApi({
      form: { bookingId: "MISSING" },
      customCharges: [],
      dispatchChecks: [],
      reference: "INV-TEST",
    }),
  ).rejects.toThrow("Reservation reference was not found.");
});

it("fails clearly when the reservations response has no data collection", async () => {
  apiRequest.mockResolvedValue({});
  await expect(
    createInvoiceInApi({
      form: { bookingId: "MISSING" },
      customCharges: [],
      dispatchChecks: [],
      reference: "INV-TEST",
    }),
  ).rejects.toThrow("Reservation reference was not found.");
});

it("resolves a short reservation reference only when it identifies one booking", async () => {
  const first = { id: "first", reference: "09122026_12122026_01" };
  const second = { id: "second", reference: "09122026_12122026_02" };
  const bill = {
    form: { bookingId: "09122026_12122026" },
    customCharges: [],
    dispatchChecks: [],
    reference: "INV-TEST",
  };
  apiRequest.mockResolvedValueOnce({ data: [first, second] });
  await expect(createInvoiceInApi(bill)).rejects.toThrow(/use the full ID/i);
  expect(apiRequest).toHaveBeenCalledOnce();

  apiRequest
    .mockResolvedValueOnce({ data: [second] })
    .mockResolvedValueOnce({ data: { reference: bill.reference } });
  await createInvoiceInApi(bill);
  expect(JSON.parse(apiRequest.mock.calls[2][1].body).reservationId).toBe(
    "second",
  );
});

it("creates an invoice reference with the expected prefix", () => {
  expect(createInvoiceReference()).toMatch(/^INV-\d{4}-[A-F0-9]{8}$/);
});
