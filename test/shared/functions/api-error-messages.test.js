/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { describe, expect, it } from "vitest";
import { getApiErrorDescription } from "../../../src/components/ApiErrorScreen/api-error-messages.js";

describe("API error descriptions", () => {
  it.each([
    [401, "admin", "Your session has expired. Please sign in again."],
    [
      403,
      "customer",
      "You don’t have permission to do that. Contact Ren Rental for help.",
    ],
    [403, "admin", "Your account doesn’t have permission for this action."],
    [404, "admin", "We couldn’t find what you requested."],
    [
      409,
      "admin",
      "This request conflicts with an existing record. Check the record before continuing.",
    ],
    [
      413,
      "admin",
      "The submitted information is too large. Reduce it and try again.",
    ],
    [
      429,
      "admin",
      "Too many requests were made. Please wait a moment and try again.",
    ],
    [
      503,
      "admin",
      "We couldn’t complete your request right now. Please try again shortly or contact support.",
    ],
    [
      422,
      "admin",
      "The submitted information is invalid. Review it and try again.",
    ],
    [
      0,
      "admin",
      "We couldn’t reach the service. Check your connection and try again.",
    ],
  ])("maps HTTP %i for %s", (status, audience, expected) => {
    expect(getApiErrorDescription({ code: "UNKNOWN", status }, audience)).toBe(
      expected,
    );
  });

  it("uses a mapped admin description for an unrecognized audience", () => {
    expect(
      getApiErrorDescription(
        { code: "AUTHENTICATION_REQUIRED", status: 500 },
        "operator",
      ),
    ).toBe("Please sign in to continue.");
  });

  it("prefers mapped stable codes over status fallbacks", () => {
    expect(
      getApiErrorDescription({ code: "INTERNAL_SERVER_ERROR", status: 401 }),
    ).toBe(
      "We couldn’t complete your request right now. Please try again shortly or contact support.",
    );
  });
});

it("uses the generic validation fallback for other client errors", () => {
  expect(getApiErrorDescription({ status: 400 })).toBe(
    "We couldn’t process this request. Review the information and try again.",
  );
});
