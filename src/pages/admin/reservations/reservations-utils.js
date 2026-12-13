/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { ADMIN_PATHS } from "../admin-routes.js";

export function reservationEditPath(reservationRows, reservationId) {
  const reservation = reservationRows.find(
    (row) => row.reservationId === reservationId || row.apiId === reservationId,
  );
  return `${ADMIN_PATHS.reservations}/${encodeURIComponent(reservation?.apiId || reservationId)}/edit`;
}
