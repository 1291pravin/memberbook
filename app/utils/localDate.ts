// `new Date().toISOString()` is UTC, which in India is the previous day until
// 5:30 AM. These helpers use the browser's local calendar date instead.

/** YYYY-MM-DD for a Date, in the browser's local time zone. */
export function toLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayLocal(): string {
  return toLocalDateString(new Date());
}

/** Add days to a YYYY-MM-DD string (pure calendar math, no time zone). */
export function addDaysToDateString(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + days)).toISOString().slice(0, 10);
}

/**
 * A payment dated after today is usually a typo (1 Jan picked for 2 Dec).
 * Returns the warning to show under the date field, or "" when the date is fine.
 */
export function futurePaymentWarning(date: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date <= todayLocal()) return "";
  const fmt = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  return `You picked ${fmt(date)}, which is in the future (today is ${fmt(todayLocal())}). Is that really the day the money was received?`;
}

/** Ask "are you sure?" before saving a payment dated in the future. */
export function confirmPaymentDate(date: string): boolean {
  const warning = futurePaymentWarning(date);
  return !warning || window.confirm(`${warning}\n\nTap OK to save it with this date, or Cancel to change it.`);
}
