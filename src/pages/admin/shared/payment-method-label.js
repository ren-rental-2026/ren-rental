/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import reservationContent from "../../../data/admin/content/reservation-content.json";

export function paymentMethodLabel(
  method,
  modes = reservationContent.content.paymentModes,
) {
  return modes.find(({ id }) => id === method)?.label || method;
}
