// Shared helpers for the admin Finance pages.

export const PAYMENT_MODES = [
  ["cash", "Cash"],
  ["upi", "UPI"],
  ["bank", "Bank transfer"],
  ["card", "Card"],
];
export const paymentLabel = (m) => PAYMENT_MODES.find(([k]) => k === m)?.[1] || m;

export function todayIST() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}
export const thisMonth = () => todayIST().slice(0, 7);

export function addMonths(month, delta) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(month, style = "long") {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-IN", { month: style, year: style === "long" ? "numeric" : "2-digit", timeZone: "UTC" });
}

export function dateLabel(d) {
  return new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

// "YYYY-MM-DD" from a DATE column value (pg returns it as an ISO timestamp string).
export function isoDate(d) {
  if (!d) return "";
  const x = new Date(d);
  const off = x.getTimezoneOffset() * 60000;
  return new Date(x.getTime() - off).toISOString().slice(0, 10);
}
