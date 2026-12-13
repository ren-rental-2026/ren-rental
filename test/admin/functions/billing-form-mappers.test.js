/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { expect, it } from "vitest";
import {
  getBillingValidationNotice,
  reservationBillingForm,
  savedInvoiceBillingData,
} from "../../../src/pages/admin/billing/billing-form-mappers.js";
import billingContent from "../../../src/data/admin/content/billing-content.json";
import adminShellContent from "../../../src/data/admin/content/admin-shell-content.json";

const defaultVehicle = { name: "Fallback Vehicle" };

it("builds a safe billing form from sparse reservation data", () => {
  expect(reservationBillingForm({}, defaultVehicle)).toMatchObject({
    customerName: "",
    customerPhone: "",
    customerEmail: "",
    billTo: "",
    bookingId: "",
    vehicle: "Fallback Vehicle",
    billingScheme: "day",
    dailyRate: "",
    paymentMode: "",
  });
});

it("normalizes complete reservation data and supported payment methods", () => {
  expect(
    reservationBillingForm(
      {
        reference: "REN-10",
        customerSnapshot: {
          fullName: "Guest",
          phoneNumber: "+91 98765 43210",
          email: "guest@example.com",
        },
        vehicleSnapshot: { make: "Renault", model: "Kwid" },
        pricing: {
          billingScheme: "kilometre",
          dailyRateInRupees: 500,
          perKmRateInRupees: 12,
        },
        payment: {
          method: "UPI",
          advancePaidInRupees: 100,
          securityDepositInRupees: 200,
        },
        takenBy: "OWNER",
      },
      defaultVehicle,
    ),
  ).toMatchObject({
    customerName: "Guest",
    customerPhone: "9876543210",
    customerEmail: "guest@example.com",
    billTo: "OWNER",
    bookingId: "REN-10",
    vehicle: "Renault Kwid",
    billingScheme: "km",
    dailyRate: "500",
    perKmRate: "12",
    advancePaid: "100",
    securityDeposit: "200",
    paymentMode: "upi",
  });
});

it("restores saved invoice fallbacks and ignores unsupported payment modes", () => {
  const restored = savedInvoiceBillingData(
    {
      createdBy: "9432",
      referredBy: "6826",
      billTo: "OWNER",
      discountAmountInRupees: 15,
      intakeSnapshot: {
        createdBy: null,
        referredBy: null,
        billTo: null,
        billingScheme: "kilometers",
        paymentMethod: "bank transfer",
        customCharges: [{}, { description: "Parking", amountRupees: 20 }],
      },
    },
    { reference: "REN-10", dispatchChecks: ["vehicle-key-verified"] },
    defaultVehicle,
  );
  expect(restored).toMatchObject({
    form: {
      createdBy: "9432",
      referredBy: "6826",
      billTo: "OWNER",
      bookingId: "REN-10",
      billingScheme: "km",
      discount: "15",
      paymentMode: "",
    },
    customCharges: [
      { label: "Additional charge", amount: "" },
      { label: "Parking", amount: "20" },
    ],
    dispatchChecks: ["vehicle-key-verified"],
  });
});

it("uses reservation form defaults when saved invoice attribution is absent", () => {
  const data = savedInvoiceBillingData(
    { intakeSnapshot: { dispatchChecks: [] } },
    {
      reference: "REN-11",
      createdBy: "9432",
      referredBy: "6826",
      takenBy: "CUSTOMER",
      dispatchChecks: ["fallback-check"],
    },
    defaultVehicle,
  );
  expect(data.form).toMatchObject({
    createdBy: "9432",
    referredBy: "6826",
    billTo: "CUSTOMER",
    bookingId: "REN-11",
  });
  expect(data.dispatchChecks).toEqual([]);
});

it("defaults saved dispatch checks to an empty list when both sources omit them", () => {
  expect(
    savedInvoiceBillingData({ intakeSnapshot: {} }, {}, defaultVehicle)
      .dispatchChecks,
  ).toEqual([]);
});

it("validates billing attribution, responsibility, and payment mode in order", () => {
  const { intake } = adminShellContent.content.shared;
  const { displayText } = billingContent.content;
  expect(getBillingValidationNotice({}, intake, displayText)).toBe(
    intake.reservationAttributionRequired,
  );
  expect(
    getBillingValidationNotice(
      { createdBy: "9432", referredBy: "6826" },
      intake,
      displayText,
    ),
  ).toBe(intake.responsiblePartyRequired);
  expect(
    getBillingValidationNotice(
      {
        createdBy: "9432",
        referredBy: "6826",
        billTo: "OWNER",
        advancePaid: "10",
      },
      intake,
      displayText,
    ),
  ).toBe(displayText.messages.paymentMethodRequired);
  expect(
    getBillingValidationNotice(
      {
        createdBy: "9432",
        referredBy: "6826",
        billTo: "OWNER",
        returnPaid: "10",
        paymentMode: "upi",
      },
      intake,
      displayText,
    ),
  ).toBe("");
});
