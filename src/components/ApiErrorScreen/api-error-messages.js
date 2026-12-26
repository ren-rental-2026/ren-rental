/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
/*
 * User-facing copy for stable API error codes.
 * Keep backend error.message values out of customer and admin screens.
 */
const shared = (description) => ({ customer: description, admin: description });

export const API_ERROR_MESSAGES = {
  SUBMISSION_STORAGE_UNAVAILABLE: shared(
    "Enable browser session storage and try again. This submission was not sent.",
  ),
  EXPORT_LIMIT_EXCEEDED: shared(
    "Exports are limited to 5,000 records. Narrow the filters and try again.",
  ),
  EXPORT_TIMEOUT: shared("Export timed out. Narrow the filters and try again."),
  VEHICLE_NOT_FOUND: shared("Vehicle not found."),
  VEHICLE_IN_USE: shared("This vehicle has an upcoming or active reservation."),
  ACCESS_DENIED: {
    customer:
      "You don’t have permission to do that. Contact Ren Rental if you need access.",
    admin:
      "Your account doesn’t have permission for this action. Contact your administrator.",
  },
  AUTHENTICATION_REQUIRED: shared("Please sign in to continue."),
  AUTH_NOT_CONFIGURED: shared(
    "Sign-in is temporarily unavailable. Please contact Ren Rental support.",
  ),
  AMBIGUOUS_VEHICLE: shared(
    "More than one vehicle matches that registration. Check the vehicle record.",
  ),
  CONCURRENT_WRITE: shared(
    "This record changed while you were working. Refresh it and try again.",
  ),
  CONTENT_NOT_FOUND: shared(
    "This page content is unavailable right now. Please refresh or contact support.",
  ),
  CROSS_SITE_REQUEST: shared(
    "We couldn’t verify this request. Refresh the page and try again.",
  ),
  CUSTOMER_ALREADY_EXISTS: shared(
    "A customer with these details already exists. Check the customer record.",
  ),
  CUSTOMER_NOT_FOUND: shared(
    "We couldn’t find that customer. Check the details and try again.",
  ),
  DATABASE_UNAVAILABLE: shared(
    "The service is temporarily unavailable. Please try again shortly.",
  ),
  DRAFT_NOT_FOUND: shared(
    "We couldn’t find that saved draft. Refresh the page and try again.",
  ),
  DUPLICATE_RECORD: shared(
    "A record with these details already exists. Check the existing records.",
  ),
  IDEMPOTENCY_CONFLICT: shared(
    "This payment request differs from one already recorded. Check the invoice before trying again.",
  ),
  IDEMPOTENCY_RESULT_UNAVAILABLE: shared(
    "This submission was already completed, but its result is unavailable. Refresh the record before retrying.",
  ),
  INTERNAL_SERVER_ERROR: shared(
    "We couldn’t complete your request right now. Please try again shortly or contact support.",
  ),
  INVOICE_VOID: shared(
    "This invoice has been voided and can’t accept payments.",
  ),
  INVALID_ACCESS_TOKEN: shared(
    "Your sign-in has expired. Please sign in again.",
  ),
  INVALID_ADVANCE: shared(
    "The advance amount is invalid. Review the amount and try again.",
  ),
  INVALID_CURSOR: shared(
    "This activity page is no longer valid. Refresh Activity History and try again.",
  ),
  INVALID_DATE_FILTER: shared("Select a year before applying a month filter."),
  INVALID_DISCOUNT: shared(
    "The discount is greater than the bill subtotal. Review the discount amount.",
  ),
  INVALID_DURATION: shared(
    "The return date and time must be after the pickup date and time.",
  ),
  INVALID_JSON: shared(
    "Some information could not be read. Review the form and try again.",
  ),
  INVALID_PAYMENT_DETAILS: shared(
    "Payment method and collection details do not match the amount received.",
  ),
  INVALID_REFERENCE: shared(
    "The reference number is invalid. Check it and try again.",
  ),
  INVALID_RESERVATION: shared(
    "A valid, active reservation is required for this action. Check the reservation and try again.",
  ),
  INVALID_URL: shared(
    "The requested address is invalid. Refresh the page and try again.",
  ),
  INVALID_STATUS_TRANSITION: shared(
    "This reservation can’t move to that status. Refresh it and check its current status.",
  ),
  METHOD_NOT_ALLOWED: shared(
    "This action isn’t available. Use the supported options on this page.",
  ),
  INVOICE_CANNOT_BE_VOIDED: shared(
    "This invoice can’t be voided in its current state. Check its payment status.",
  ),
  INVOICE_ALREADY_EXISTS: shared(
    "An active bill already exists for this reservation.",
  ),
  INVOICE_NOT_FOUND: shared(
    "We couldn’t find that invoice. Refresh Billing History and try again.",
  ),
  FINANCE_DATE_OUTSIDE_MONTH: shared(
    "The transaction date is outside the selected finance month.",
  ),
  FINANCE_FUTURE_MONTH_UNAVAILABLE: shared(
    "This finance month is not available yet. Complete the active month first.",
  ),
  FINANCE_MONTH_CLOSED: shared(
    "Transactions in a closed finance month cannot be changed.",
  ),
  FINANCE_BALANCE_OUT_OF_RANGE: shared(
    "Correct the open month balance before saving this change or closing the month.",
  ),
  FINANCE_MONTH_NOT_ACTIVE: shared(
    "This finance month is not active. Refresh the ledger and try again.",
  ),
  FINANCE_MONTH_NOT_FOUND: shared(
    "The selected finance month could not be found.",
  ),
  FINANCE_NOT_INITIALIZED: shared(
    "The finance ledger has not been initialized. Contact your administrator.",
  ),
  FINANCE_TRANSACTION_NOT_FOUND: shared(
    "The finance transaction could not be found. Refresh the ledger and try again.",
  ),
  MISSING_RATE: shared(
    "A required rental rate is missing. Review the billing details.",
  ),
  NOT_FOUND: shared(
    "We couldn’t find the page or record you requested. Check the address and try again.",
  ),
  ORIGIN_NOT_ALLOWED: shared(
    "This request couldn’t be verified. Refresh the page or contact support.",
  ),
  PAYMENT_EXCEEDS_BALANCE: shared(
    "The payment is greater than the remaining balance. Review the amount.",
  ),
  PENDING_ENTRY_CONFLICT: shared(
    "This pending entry changed. Refresh the queue and try again.",
  ),
  PENDING_ENTRY_NOT_FOUND: shared(
    "The pending entry could not be found. Refresh the queue and try again.",
  ),
  PAYLOAD_TOO_LARGE: shared(
    "The submitted information is too large. Reduce it and try again.",
  ),
  RATE_LIMITED: shared(
    "Too many requests were made. Please wait a moment and try again.",
  ),
  RATE_LIMIT_UNAVAILABLE: shared(
    "Request protection is temporarily unavailable. Please try again shortly.",
  ),
  RECORD_NOT_FOUND: shared(
    "We couldn’t find that record. Refresh the page and try again.",
  ),
  REQUEST_FAILED: shared(
    "We couldn’t complete this request. Please try again or contact support.",
  ),
  RESERVATION_CLOSED: shared(
    "This reservation is closed and can’t be changed.",
  ),
  RESERVATION_NOT_FOUND: shared(
    "We couldn’t find that reservation. Refresh All Reservations and try again.",
  ),
  RESERVATION_NOT_COMPLETED: shared(
    "This reservation must be completed before a final bill can be created.",
  ),
  RESERVATION_OVERLAP: shared(
    "This vehicle is already reserved for some or all of those dates. Choose another vehicle or dates.",
  ),
  TOTAL_MISMATCH: shared(
    "The total doesn’t match the rental details. Review the rates and charges.",
  ),
  PUBLIC_API_UNAVAILABLE: shared(
    "The request could not be completed. Please try again shortly.",
  ),
  UNSUPPORTED_ENCODING: shared(
    "This request format isn’t supported. Refresh the page and try again.",
  ),
  VALIDATION_ERROR: shared(
    "Some information is missing or invalid. Review the highlighted fields and try again.",
  ),
  VEHICLE_ALREADY_ACTIVE: shared("This vehicle is already active."),
  VEHICLE_UNAVAILABLE: shared(
    "This vehicle isn’t currently active in the rental fleet. Please contact Ren Rental support before submitting again.",
  ),
};

function statusFallback(status, audience) {
  if (status === 401) return "Your session has expired. Please sign in again.";
  if (status === 403)
    return audience === "customer"
      ? "You don’t have permission to do that. Contact Ren Rental for help."
      : "Your account doesn’t have permission for this action.";
  if (status === 404) return "We couldn’t find what you requested.";
  if (status === 409)
    return "This request conflicts with an existing record. Check the record before continuing.";
  if (status === 413)
    return "The submitted information is too large. Reduce it and try again.";
  if (status === 422)
    return "The submitted information is invalid. Review it and try again.";
  if (status === 429)
    return "Too many requests were made. Please wait a moment and try again.";
  if (status >= 500)
    return "We couldn’t complete your request right now. Please try again shortly or contact support.";
  if (status >= 400)
    return "We couldn’t process this request. Review the information and try again.";
  return "We couldn’t reach the service. Check your connection and try again.";
}

export function getApiErrorDescription(error, audience = "admin") {
  const message = API_ERROR_MESSAGES[error?.code];
  return (
    message?.[audience] ??
    message?.admin ??
    statusFallback(error?.status, audience)
  );
}
