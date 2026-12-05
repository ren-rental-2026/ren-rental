/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function parseDisplayDate(value) {
  if (/^\d{4}-\d{2}-\d{2}T/.test(String(value || ""))) {
    return Date.parse(value) || 0;
  }

  const match = String(value || "")
    .trim()
    .match(/^(\d{2})\s+([A-Za-z]{3})\s+(\d{4})$/);
  if (!match) return 0;

  const month = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ].indexOf(match[2]);
  if (month < 0) return 0;

  return Date.UTC(Number(match[3]), month, Number(match[1]));
}

export function getMonthKey(value) {
  const timestamp = parseDisplayDate(value);
  if (!timestamp) return "";

  const date = new Date(timestamp);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function getMonthOptions(values) {
  const months = [...new Set(values.map(getMonthKey).filter(Boolean))].sort(
    (left, right) => right.localeCompare(left),
  );

  return [
    { value: "ALL", label: "All Months" },
    ...months.map((value) => {
      const [year, month] = value.split("-").map(Number);
      return {
        value,
        label: `${MONTH_NAMES[month - 1]} ${year}`,
      };
    }),
  ];
}

export function parseCurrency(value) {
  return Number(String(value || "").replace(/[^\d.-]/g, "")) || 0;
}

const INDIA_TIME_ZONE = "Asia/Kolkata";

export function formatRecordDate(value) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: INDIA_TIME_ZONE,
  }).format(new Date(value));
}

export function formatRecordTime(value) {
  return `${new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: INDIA_TIME_ZONE,
  }).format(new Date(value))} IST`;
}

export function formatRecordCurrency(amountInRupees, currency = "INR") {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amountInRupees);
}
