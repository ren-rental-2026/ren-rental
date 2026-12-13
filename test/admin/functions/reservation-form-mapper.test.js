/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { expect, it } from "vitest";
import { reservationToForm } from "../../../src/pages/admin/reservations/reservation-form-mapper.js";

it("keeps the initial vehicle name when a legacy reservation has no vehicle", () => {
  const form = reservationToForm(
    { customerId: "missing", vehicleId: "missing" },
    { vehicleName: "Default Fleet Vehicle", pickupLocation: "Base" },
  );
  expect(form.vehicleName).toBe("Default Fleet Vehicle");
  expect(form.pickupLocation).toBe("Base");
});
