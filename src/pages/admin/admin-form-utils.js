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

export function toTimeParts(time) {
  const [hour = "0", minute = "0"] = time.split(":");
  const hour24 = Number(hour);
  return {
    hour: hour24 % 12 || 12,
    minute: Number(minute),
    period: hour24 >= 12 ? "PM" : "AM",
  };
}

export function formatSelectedTime(time) {
  if (!time) return "Select time";
  const { hour, minute, period } = toTimeParts(time);
  return `${hour}:${String(minute).padStart(2, "0")} ${period}`;
}
