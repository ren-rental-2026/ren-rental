/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { describe, expect, it } from "vitest";
import { mapInvoiceRecord } from "../../../src/services/admin/invoice-record-mapper.js";
import { mapReservationRecord } from "../../../src/services/admin/reservation-record-mapper.js";

describe("admin record mappers", () => {
  it("maps reservation data from flat fields and nested snapshots", () => {
    const mapped = mapReservationRecord({
      id: "db-1",
      displayReference: "DISPLAY-1",
      customer: { id: "customer-1", fullName: "Original", retained: true },
      customerSnapshot: {
        fullName: "Snapshot",
        phoneNumber: "1111111111",
        retained: null,
      },
      vehicle: {
        make: "Renault",
        model: "Triber",
        modelYear: 2026,
        seatingCapacity: 7,
      },
      pricing: { billingScheme: "kilometre", totalAmountInRupees: 1000 },
      itinerary: { destination: "Ooty" },
      payment: { method: "UPI", advancePaidInRupees: 100 },
      status: "ACTIVE",
      invoices: [{ reference: "INV-1" }],
    });

    expect(mapped).toMatchObject({
      apiId: "db-1",
      reference: "DISPLAY-1",
      selfDrive: null,
      customerSnapshot: {
        fullName: "Original",
        phoneNumber: "1111111111",
        retained: true,
      },
      vehicleSnapshot: { name: "Renault Triber (2026)", seatCount: 7 },
      status: "CONFIRMED",
      activeInvoice: { reference: "INV-1" },
      pricing: { billingScheme: "km", totalAmountInRupees: 1000 },
      itinerary: {
        destination: "Ooty",
        pickupLocation: "",
        terrain: "highway",
      },
      payment: {
        method: "upi",
        collectionPlan: "AT_BOOKING",
        advancePaidInRupees: 100,
      },
    });
  });

  it("keeps an existing non-null snapshot value when the profile value is null", () => {
    const mapped = mapReservationRecord({
      reference: "REN-NULL-PROFILE",
      customerSnapshot: { fullName: "Snapshot Guest" },
      customer: { fullName: null },
    });

    expect(mapped.customerSnapshot.fullName).toBe("Snapshot Guest");
  });

  it("uses reservation fallbacks when source fields are absent or empty", () => {
    const mapped = mapReservationRecord({
      id: "db-2",
      apiId: "api-2",
      reservationId: "REN-2",
      reference: "",
      displayReference: "",
      customer: { fullName: "Customer" },
      customerSnapshot: { fullName: null, phoneNumber: "123" },
      vehicleSnapshot: { make: "Renault", model: "Kwid" },
      pricing: { billingScheme: "package", packageAmountInRupees: 500 },
      payment: {
        method: "",
        collectionPlan: "AT_PICKUP",
        balanceDueInRupees: 50,
      },
      status: "CANCELLED",
      activeInvoice: null,
      createdBy: null,
      referredBy: null,
      takenBy: "",
      dispatchChecks: null,
    });
    expect(mapped).toMatchObject({
      apiId: "db-2",
      reference: "REN-2",
      selfDrive: null,
      customerSnapshot: { fullName: "Customer", phoneNumber: "123" },
      vehicleSnapshot: { name: "Renault Kwid" },
      activeInvoice: null,
      takenBy: "",
      dispatchChecks: [],
      pricing: { billingScheme: "package", packageAmountInRupees: 500 },
      payment: {
        method: "",
        collectionPlan: "AT_PICKUP",
        balanceDueInRupees: 50,
      },
    });
  });

  it("maps invoices with saved snapshots, alternate relation fields, and amount fallbacks", () => {
    const mapped = mapInvoiceRecord({
      id: "db-invoice-1",
      reference: "",
      invoiceId: "INV-1",
      reservationId: "REN-1",
      reservationSnapshot: {
        displayReference: "REN-DISPLAY-1",
        customer: { customerId: "customer-1" },
        vehicle: { make: "Renault", model: "Triber" },
      },
      intakeSnapshot: {
        billTo: "OWNER",
        createdBy: "9432",
        referredBy: "6826",
      },
      customerSnapshot: null,
      vehicleSnapshot: null,
      status: "PAID",
      lineItems: [
        { quantity: 2, unitAmountInRupees: 20 },
        { quantity: 1, amountInRupees: 15 },
      ],
      payments: [{ amountRupees: 30 }],
    });
    expect(mapped).toMatchObject({
      invoiceId: "INV-1",
      reservationId: "REN-DISPLAY-1",
      customerId: "customer-1",
      billTo: "OWNER",
      reservationSnapshot: { reference: "REN-DISPLAY-1" },
      lineItems: [{ amountInRupees: 40 }, { amountInRupees: 15 }],
      totalAmountInRupees: 0,
      subtotalInRupees: 0,
      taxAmountInRupees: 0,
      discountAmountInRupees: 0,
      paidAmountInRupees: 30,
    });
  });

  it("maps invoices without relation snapshots and preserves explicit totals", () => {
    const mapped = mapInvoiceRecord({
      id: "INV-2",
      reservation: { reference: "REN-2", customerId: "C-2" },
      intakeSnapshot: { reservationSnapshot: {} },
      customerSnapshot: { fullName: "Guest" },
      vehicleSnapshot: { name: "Vehicle" },
      totalRupees: 200,
      subtotalRupees: 180,
      taxRupees: 20,
      discountRupees: 0,
      paidAmountInRupees: 200,
      currency: "INR",
    });
    expect(mapped).toMatchObject({
      invoiceId: "INV-2",
      reservationId: "REN-2",
      reservationSnapshot: { reference: "REN-2" },
      customerSnapshot: { fullName: "Guest" },
      vehicleSnapshot: { name: "Vehicle" },
      totalAmountInRupees: 200,
      subtotalInRupees: 180,
      taxAmountInRupees: 20,
      discountAmountInRupees: 0,
      paidAmountInRupees: 200,
    });
  });

  it("keeps a reservation relation even when it has no display identifier", () => {
    const mapped = mapInvoiceRecord({
      id: "INV-3",
      reservation: { id: "db-reservation-3" },
    });
    expect(mapped.reservationSnapshot).toMatchObject({
      apiId: "db-reservation-3",
    });
    expect(mapped.reservationId).toBeUndefined();
  });
});
