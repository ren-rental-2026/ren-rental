/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
const moneyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export const toAmount = (value) => {
  const amount = Number.parseFloat(value);
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
};

export const formatMoney = (amount) => moneyFormatter.format(amount);

export function formatContentMessage(template, values) {
  return template.replace(/\{(\w+)\}/g, (_, key) => String(values[key]));
}

export function toTimeParts(time) {
  const [hour = "0", minute = "0"] = time.split(":");
  const hour24 = Number(hour);
  return {
    hour: hour24 % 12 || 12,
    minute: Number(minute),
    period: hour24 >= 12 ? "PM" : "AM",
  };
}

export function formatSelectedTime(time, placeholder = "Select time") {
  if (!time) return placeholder;
  const { hour, minute, period } = toTimeParts(time);
  return `${hour}:${String(minute).padStart(2, "0")} ${period}`;
}
export function displayReservationReference(reference) {
  return reference
    .replace(/^(RES-\d{8}-\d{8})-\d+$/, "$1")
    .replace(/^(\d{8}_\d{8})_\d+$/, "$1");
}
