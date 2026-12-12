/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { expect, it } from "vitest";
import { paymentMethodLabel } from "../../../src/pages/admin/shared/payment-method-label.js";

it("shows the supported payment methods and preserves an unknown legacy value", () => {
  expect(paymentMethodLabel("upi")).toBe("UPI");
  expect(paymentMethodLabel("cash")).toBe("Paid by cash");
  expect(paymentMethodLabel("legacy-method")).toBe("legacy-method");
});
