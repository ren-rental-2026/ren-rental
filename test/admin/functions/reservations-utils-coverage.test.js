import { expect, it } from "vitest";
import { reservationEditPath } from "../../../src/pages/admin/reservations/reservations-utils.js";

it("uses the API identifier for either matching reservation identifier", () => {
  const rows = [
    { reservationId: "REN-1", apiId: "db/id" },
    { reservationId: "REN-2" },
  ];
  expect(reservationEditPath(rows, "REN-1")).toBe(
    "/admin/reservations/db%2Fid/edit",
  );
  expect(reservationEditPath(rows, "db/id")).toBe(
    "/admin/reservations/db%2Fid/edit",
  );
  expect(reservationEditPath(rows, "REN-2")).toBe(
    "/admin/reservations/REN-2/edit",
  );
  expect(reservationEditPath(rows, "missing")).toBe(
    "/admin/reservations/missing/edit",
  );
});
