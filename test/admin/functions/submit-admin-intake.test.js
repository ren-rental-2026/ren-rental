/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { apiRequest } = vi.hoisted(() => ({ apiRequest: vi.fn() }));
vi.mock("../../../src/services/api-client.js", () => ({ apiRequest }));

const {
  createInvoiceInApi,
  recordInvoicePaymentInApi,
  createReservationInApi,
  createReservationIntakePayload,
  createReservationUpdatePayload,
  updateReservationInApi,
} = await import("../../../src/services/admin/intake.js");

beforeEach(() => apiRequest.mockReset());
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("posts payment method, collection, reference and an idempotency key", async () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  apiRequest.mockResolvedValue({ data: { invoice: { status: "PAID" } } });

  await recordInvoicePaymentInApi({
    invoiceId: "invoice/id",
    method: "upi",
    collection: "AT_RETURN",
    amountRupees: "1200",
    externalReference: "  UPI-REF-12  ",
  });

  expect(apiRequest).toHaveBeenCalledWith(
    "/admin/invoices/invoice%2Fid/payments",
    expect.objectContaining({
      method: "POST",
      expectedStatus: 201,
      headers: { "Idempotency-Key": expect.stringMatching(/^[0-9a-f-]{36}$/i) },
      body: JSON.stringify({
        method: "UPI",
        collection: "AT_RETURN",
        amountRupees: 1200,
        externalReference: "UPI-REF-12",
      }),
    }),
  );
});

it("records a full payment against local mock invoice data", async () => {
  vi.stubEnv("DEV", true);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "true");

  const result = await recordInvoicePaymentInApi({
    invoiceId: "INV-ED-2026-1046",
    method: "cash",
    collection: "AFTER_RETURN",
    amountRupees: 6500,
  });

  expect(result.invoice).toMatchObject({
    invoiceId: "INV-ED-2026-1046",
    status: "PAID",
    paidAmountInRupees: 6500,
  });
  expect(result.payment).toMatchObject({
    method: "CASH",
    collection: "AFTER_RETURN",
    amountRupees: 6500,
  });
  expect(apiRequest).not.toHaveBeenCalled();
});

it("sends the stable request ID for API-side bill retry protection", async () => {
  const requestId = "11111111-1111-4111-8111-111111111111";
  const invoice = { reference: "BILL-01012027-01012027-01" };
  apiRequest
    .mockResolvedValueOnce({
      data: [{ id: "reservation-id", reference: "RR-1" }],
    })
    .mockResolvedValueOnce({ data: invoice });

  await expect(
    createInvoiceInApi({
      form: { bookingId: "RR-1" },
      customCharges: [],
      dispatchChecks: [],
      requestId,
    }),
  ).resolves.toEqual(invoice);

  expect(apiRequest).toHaveBeenCalledTimes(2);
  const [, options] = apiRequest.mock.calls[1];
  expect(options).toMatchObject({ method: "POST", expectedStatus: 201 });
  expect(JSON.parse(options.body)).toMatchObject({
    requestId,
    reservationId: "reservation-id",
  });
  expect(JSON.parse(options.body)).not.toHaveProperty("reference");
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
    data: { id: "reservation-id", reference: "RES-06122026-01012035-01" },
  });
  await createReservationInApi(form, []);
  expect(apiRequest).toHaveBeenCalledWith(
    "/admin/reservations/intake",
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

it("maps and submits a reservation update with a nullable payment method", async () => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("VITE_USE_MOCK_ADMIN_RECORDS", "false");
  const form = {
    customerName: "Edited Guest",
    customerPhone: "9876543210",
    customerEmail: "",
    governmentId: "",
    emergencyContact: "",
    vehicleRegistration: "TN 01 AA 1234",
    createdBy: "9432",
    referredBy: "booked-from-web",
    takenBy: "OWNER",
    selfDrive: true,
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
    advancePaid: "",
    securityDeposit: "",
    paymentMode: "not-paid",
  };
  const checks = ["driving-license-kyc-uploaded"];

  expect(createReservationUpdatePayload(form, checks)).toMatchObject({
    customer: { fullName: "Edited Guest", phoneNumber: "9876543210" },
    paymentMethod: null,
    paymentCollection: "AT_PICKUP",
    dispatchChecks: checks,
  });
  expect(
    createReservationUpdatePayload({ ...form, paymentMode: "upi" }, []),
  ).toMatchObject({
    paymentMethod: "UPI",
    paymentCollection: "AT_BOOKING",
  });

  apiRequest.mockResolvedValue({ data: { reference: "RR-1" } });
  await expect(
    updateReservationInApi("reservation/id", form, checks),
  ).resolves.toEqual({
    data: { reference: "RR-1" },
  });
  expect(apiRequest).toHaveBeenCalledWith(
    "/admin/reservations/reservation%2Fid",
    expect.objectContaining({
      method: "PATCH",
      expectedStatus: 200,
      body: JSON.stringify(createReservationUpdatePayload(form, checks)),
    }),
  );
  await expect(updateReservationInApi("", form, checks)).rejects.toThrow(
    "A reservation identifier is required.",
  );
});

it("looks up the exact reservation and submits a normalized invoice intake", async () => {
  apiRequest
    .mockResolvedValueOnce({
      data: [
        { id: "other-id", reference: "RR-OTHER" },
        {
          id: "reservation-id",
          reference: "RES-06122026-01012035-01",
          paymentMethod: "UPI",
        },
      ],
    })
    .mockResolvedValueOnce({ data: { reference: "INV-2026-ABC12345" } });
  const invoice = await createInvoiceInApi({
    form: {
      bookingId: "RES-06122026-01012035-01",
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
    requestId: "22222222-2222-4222-8222-222222222222",
  });
  expect(invoice.reference).toBe("INV-2026-ABC12345");
  expect(apiRequest).toHaveBeenNthCalledWith(
    1,
    "/admin/reservations?search=RES-06122026-01012035-01",
    expect.objectContaining({ method: "GET", expectedStatus: 200 }),
  );
  const [, options] = apiRequest.mock.calls[1];
  const sent = JSON.parse(options.body);
  expect(sent).toMatchObject({
    requestId: "22222222-2222-4222-8222-222222222222",
    reservationId: "reservation-id",
  });
  expect(sent).not.toHaveProperty("reference");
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
    requestId: "33333333-3333-4333-8333-333333333333",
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
      requestId: "44444444-4444-4444-8444-444444444444",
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
      requestId: "55555555-5555-4555-8555-555555555555",
    }),
  ).rejects.toThrow("Reservation reference was not found.");
});

it("resolves a short reservation reference only when it identifies one booking", async () => {
  const first = { id: "first", reference: "RES-09122026-12122026-01" };
  const second = { id: "second", reference: "RES-09122026-12122026-02" };
  const bill = {
    form: { bookingId: "RES-09122026-12122026" },
    customCharges: [],
    dispatchChecks: [],
    requestId: "66666666-6666-4666-8666-666666666666",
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
