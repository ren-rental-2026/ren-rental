/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { apiRequest } from "../api-client.js";
import { ADMIN_RECORDS_REQUEST_TIMEOUT_MS } from "../../../config/api-endpoints.js";

export function isRetryableSubmissionError(error) {
  return (
    error?.name === "TypeError" ||
    error?.name === "TimeoutError" ||
    [408, 429, 500, 502, 503, 504].includes(error?.status) ||
    error?.code === "CONCURRENT_WRITE"
  );
}

export function isDefinitiveSubmissionError(error) {
  return (
    [400, 422].includes(error?.status) ||
    (error?.status === 409 &&
      [
        "DUPLICATE_RECORD",
        "CUSTOMER_ALREADY_EXISTS",
        "RESERVATION_OVERLAP",
        "VEHICLE_UNAVAILABLE",
        "INVOICE_ALREADY_EXISTS",
        "FINANCE_MONTH_NOT_ACTIVE",
        "FINANCE_BALANCE_OUT_OF_RANGE",
        "INVOICE_VOID",
        "RESERVATION_NOT_COMPLETED",
        "IDEMPOTENCY_CONFLICT",
      ].includes(error.code))
  );
}

/** Retry only explicitly idempotent writes, always with the original body and key. */
export async function submitIdempotentRequest(path, options) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await apiRequest(path, {
        ...options,
        signal: AbortSignal.timeout(ADMIN_RECORDS_REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      if (attempt >= 1 || !isRetryableSubmissionError(error)) throw error;
      const header = error.retryAfter?.trim();
      const retryDelay =
        header && /^\d+$/.test(header)
          ? Number(header) * 1000
          : header
            ? Math.max(0, Date.parse(header) - Date.now())
            : NaN;
      if (
        retryDelay > ADMIN_RECORDS_REQUEST_TIMEOUT_MS ||
        (error.status === 429 && !Number.isFinite(retryDelay))
      )
        throw error;
      await new Promise((resolve) =>
        setTimeout(resolve, Number.isFinite(retryDelay) ? retryDelay : 300),
      );
    }
  }
}
