import reservationContent from "./reservation-content.json";

const paymentMethodLabels = new Map(
  reservationContent.content.paymentModes.map(({ id, label }) => [id, label]),
);

export function paymentMethodLabel(method) {
  return paymentMethodLabels.get(method) || method;
}
