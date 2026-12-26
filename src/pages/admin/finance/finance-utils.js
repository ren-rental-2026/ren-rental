/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
export function formatRupees(amount) {
  return `₹${Number(amount).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatMonth(monthKey) {
  const [year, month] = monthKey.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

export function formatDate(dateValue) {
  const [year, month, day] = dateValue.split("-").map(Number);
  return `${month}/${day}/${String(year).slice(-2)}`;
}

export function formatPaymentDate(dateValue, placeholder) {
  if (!dateValue) return placeholder;
  const [year, month, day] = dateValue.split("-");
  return `${day}-${month}-${year}`;
}

export function monthStart(monthKey) {
  return `${monthKey}-01`;
}

export function defaultPaymentDate(monthKey) {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const today = `${year}-${month}-${String(now.getDate()).padStart(2, "0")}`;
  return today.startsWith(`${monthKey}-`) ? today : monthStart(monthKey);
}

export function shiftMonth(monthKey, offset = -1) {
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1 + offset, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function monthEnd(monthKey) {
  const [year, month] = monthKey.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${monthKey}-${String(lastDay).padStart(2, "0")}`;
}

export function getCategoryClass(category) {
  const normalized = category.toLowerCase();
  if (normalized.includes("interest")) return "cat-interest";
  if (normalized.includes("emi")) return "cat-emi";
  if (normalized.includes("customer")) return "cat-customer";
  if (normalized.includes("parking")) return "cat-parking";
  if (normalized.includes("cashback")) return "cat-cashback";
  if (normalized.includes("owner")) return "cat-owners";
  return "cat-default";
}
