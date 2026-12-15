export function useFormatDate() {
  const thisYear = new Date().getFullYear();

  /**
   * Format a date string as "3 Feb", adding the year only when it isn't this year ("3 Feb 2025").
   * Accepts ISO date strings (YYYY-MM-DD) or full ISO datetime strings.
   */
  function formatDate(dateStr: string): string {
    // For date-only strings (YYYY-MM-DD), append time to avoid timezone shifts
    const d = dateStr.length === 10 ? new Date(dateStr + "T00:00:00") : new Date(dateStr);
    const month = d.toLocaleDateString("en-US", { month: "short" });
    const year = d.getFullYear();
    return year === thisYear ? `${d.getDate()} ${month}` : `${d.getDate()} ${month} ${year}`;
  }

  /**
   * Format a datetime string as "3 Feb, 2:30 PM" (year added when it isn't this year).
   * Use for timestamps that include time (invitations, events).
   */
  function formatDateTime(dateStr: string): string {
    const d = new Date(dateStr);
    const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
    return `${formatDate(dateStr)}, ${time}`;
  }

  return { formatDate, formatDateTime };
}
