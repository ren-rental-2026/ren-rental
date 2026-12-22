/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { toIndiaFormDateTime } from "../../../utils/date-time.js";
import { toAmount } from "../shared/admin-form-utils.js";

export function createBillingForm(defaultVehicle) {
  return {
    customerName: "",
    customerPhone: "",
    customerEmail: "",
    createdBy: "",
    referredBy: "",
    billTo: "",
    bookingId: "",
    vehicle: defaultVehicle.name,
    billingScheme: "day",
    pickupDate: "",
    pickupTime: "",
    returnDate: "",
    returnTime: "",
    dailyRate: "",
    extraHourRate: "",
    odometerStart: "",
    odometerReturn: "",
    includedDistance: "",
    perKmRate: "",
    packageAmount: "",
    tollCharges: "",
    fuelCharges: "",
    driverCharges: "",
    cleaningCharges: "",
    lateReturnCharges: "",
    damageCharges: "",
    discount: "",
    gstRate: "",
    advancePaid: "",
    returnPaid: "",
    securityDeposit: "",
    paymentMode: "",
  };
}

function formValue(value) {
  return value == null ? "" : String(value);
}

export function reservationBillingForm(reservation, defaultVehicle) {
  const customer = reservation.customerSnapshot || {};
  const vehicle = reservation.vehicleSnapshot || {};
  const pricing = reservation.pricing || {};
  const payment = reservation.payment || {};
  const pickup = toIndiaFormDateTime(reservation.pickupAt);
  const returnTime = toIndiaFormDateTime(reservation.returnAt);
  const rawPhone = String(customer.phoneNumber || "").replace(/\D/g, "");
  const customerPhone =
    rawPhone.length > 10 && rawPhone.startsWith("91")
      ? rawPhone.slice(2, 12)
      : rawPhone.slice(-10);
  const billingScheme = String(pricing.billingScheme || "day").toLowerCase();
  const vehicleName =
    vehicle.name ||
    [vehicle.make, vehicle.model, vehicle.variant].filter(Boolean).join(" ") ||
    defaultVehicle.name;
  const vehicleRegistration = vehicle.registrationNumber;

  return {
    ...createBillingForm(defaultVehicle),
    customerName: customer.fullName || "",
    customerPhone,
    customerEmail: customer.email || "",
    createdBy: reservation.createdBy || "",
    referredBy: reservation.referredBy || "",
    billTo: reservation.takenBy ?? "",
    bookingId: reservation.reference || reservation.displayReference || "",
    vehicle: [vehicleName, vehicleRegistration].filter(Boolean).join(" · "),
    billingScheme: billingScheme === "kilometre" ? "km" : billingScheme,
    pickupDate: pickup.date,
    pickupTime: pickup.time,
    returnDate: returnTime.date,
    returnTime: returnTime.time,
    dailyRate: formValue(pricing.dailyRateInRupees),
    extraHourRate: formValue(pricing.extraHourRateInRupees),
    perKmRate: formValue(pricing.perKmRateInRupees),
    packageAmount: formValue(pricing.packageAmountInRupees),
    advancePaid: formValue(payment.advancePaidInRupees),
    securityDeposit: formValue(payment.securityDepositInRupees),
    paymentMode: ["cash", "upi"].includes(
      String(payment.method || "").toLowerCase(),
    )
      ? String(payment.method).toLowerCase()
      : "",
  };
}

export function savedInvoiceBillingData(invoice, reservation, defaultVehicle) {
  const snapshot = invoice.intakeSnapshot || {};
  const form = reservationBillingForm(reservation, defaultVehicle);
  const pickup = toIndiaFormDateTime(snapshot.pickupAt || reservation.pickupAt);
  const returnAt = toIndiaFormDateTime(
    snapshot.returnAt || reservation.returnAt,
  );
  const scheme = String(
    snapshot.billingScheme || form.billingScheme,
  ).toLowerCase();
  const paymentMethod = String(
    snapshot.paymentMethod || form.paymentMode,
  ).toLowerCase();
  const dispatchChecks = snapshot.dispatchChecks ?? reservation.dispatchChecks;

  return {
    form: {
      ...form,
      createdBy: snapshot.createdBy ?? invoice.createdBy ?? form.createdBy,
      referredBy: snapshot.referredBy ?? invoice.referredBy ?? form.referredBy,
      billTo: snapshot.billTo ?? invoice.billTo ?? form.billTo,
      bookingId: reservation.reference,
      pickupDate: pickup.date,
      pickupTime: pickup.time,
      returnDate: returnAt.date,
      returnTime: returnAt.time,
      billingScheme:
        scheme === "kilometre" || scheme === "kilometers" ? "km" : scheme,
      dailyRate: formValue(snapshot.dailyRateRupees ?? form.dailyRate),
      extraHourRate: formValue(
        snapshot.extraHourRateRupees ?? form.extraHourRate,
      ),
      perKmRate: formValue(snapshot.perKmRateRupees ?? form.perKmRate),
      packageAmount: formValue(
        snapshot.packageAmountRupees ?? form.packageAmount,
      ),
      odometerStart: formValue(snapshot.odometerStartKm),
      odometerReturn: formValue(snapshot.odometerReturnKm),
      includedDistance: formValue(snapshot.includedDistanceKm),
      tollCharges: formValue(snapshot.tollChargesRupees),
      fuelCharges: formValue(snapshot.fuelChargesRupees),
      driverCharges: formValue(snapshot.driverChargesRupees),
      cleaningCharges: formValue(snapshot.cleaningChargesRupees),
      lateReturnCharges: formValue(snapshot.lateReturnChargesRupees),
      damageCharges: formValue(snapshot.damageChargesRupees),
      discount: formValue(
        snapshot.discountRupees ?? invoice.discountAmountInRupees,
      ),
      gstRate: formValue(snapshot.gstRate),
      advancePaid: formValue(snapshot.advancePaidRupees ?? form.advancePaid),
      returnPaid: formValue(snapshot.returnPaidRupees),
      securityDeposit: formValue(
        snapshot.securityDepositRupees ?? form.securityDeposit,
      ),
      paymentMode: ["cash", "upi"].includes(paymentMethod) ? paymentMethod : "",
    },
    customCharges: (snapshot.customCharges || []).map((charge, index) => ({
      id: `saved-charge-${index}`,
      label: charge.description || "Additional charge",
      amount: formValue(charge.amountRupees),
    })),
    dispatchChecks: Array.isArray(dispatchChecks) ? dispatchChecks : [],
  };
}

export function getBillingValidationNotice(form, intake, displayText) {
  if (!form.createdBy || !form.referredBy)
    return intake.reservationAttributionRequired;
  if (!form.billTo) return intake.responsiblePartyRequired;
  if (
    (toAmount(form.advancePaid) > 0 || toAmount(form.returnPaid) > 0) &&
    !form.paymentMode
  )
    return displayText.messages.paymentMethodRequired;
  return "";
}

export function getPreviewPaymentStatus({
  savedInvoice,
  markPaidOnCreate,
  invoiceReference,
  balanceDue,
}) {
  return (
    savedInvoice?.status ||
    (markPaidOnCreate
      ? "PAID"
      : invoiceReference
        ? balanceDue > 0
          ? "PENDING"
          : "PAID"
        : "PREVIEW")
  );
}

export function getPaymentCaptureMethod(savedInvoice, form) {
  const existingMethod =
    savedInvoice?.payments?.at(-1)?.method ||
    savedInvoice?.intakeSnapshot?.paymentMethod ||
    form.paymentMode;
  return String(existingMethod || "").toLowerCase();
}

export function getInvoicePaymentIdentifier(savedInvoice) {
  return savedInvoice.apiId || savedInvoice.invoiceId;
}

export function mergeInvoicePaymentResult(
  current,
  result,
  amountRupees,
  recordedPayment,
) {
  const existingPayments = current.payments || [];
  const alreadyRecorded = existingPayments.some(
    (payment) => recordedPayment.id && payment.id === recordedPayment.id,
  );
  const payments =
    result.invoice?.payments ||
    (alreadyRecorded
      ? existingPayments
      : [...existingPayments, recordedPayment]);
  return {
    ...current,
    status: result.invoice?.status || "PAID",
    paidAmountInRupees:
      result.invoice?.paidAmountInRupees ??
      (result.invoice?.payments
        ? payments.reduce((total, payment) => total + payment.amountRupees, 0)
        : current.paidAmountInRupees + (alreadyRecorded ? 0 : amountRupees)),
    payments,
  };
}
