/**
 * One plain-words fee status for a member, used on the Members list and the member page,
 * so owners see "₹800 due since 12 Dec" instead of "ends 11 Jan · active · unpaid".
 *
 * Works on the member's latest fee period (subscription):
 * - not fully paid: the balance is due from the period's start date
 * - paid: the next fee is due the day after the period ends (same rule as Fees due)
 */
import { addDaysToDateString, todayLocal } from "./localDate";

export type FeeTone = "red" | "amber" | "green" | "gray";

export interface FeePeriod {
  startDate: string | null;
  endDate: string | null;
  paymentStatus: string | null;
  amount?: number | null; // paise
  totalPaid?: number | null; // paise
}

export interface FeeStatus {
  tone: FeeTone;
  /** Short line, e.g. "₹800 due since 12 Dec", "Paid till 24 Dec", "No fee set" */
  label: string;
  /** "pay" = balance owed on this period, "renew" = next period due or soon, "none" = nothing to do, "set" = no fee yet */
  action: "pay" | "renew" | "none" | "set";
  /** The date the money is (or was) due, YYYY-MM-DD */
  dueDate: string | null;
  /** Amount owed or coming due, paise (0 when unknown) */
  owed: number;
}

const SOON_DAYS = 7;

export function shortDate(iso: string, today = todayLocal()): string {
  const d = new Date(`${iso}T00:00:00`);
  const sameYear = iso.slice(0, 4) === today.slice(0, 4);
  return d.toLocaleDateString("en-IN", sameYear ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" });
}

function rupees(paise: number): string {
  return `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
}

function when(due: string, today: string): string {
  if (due === today) return "due today";
  if (due < today) return `due since ${shortDate(due, today)}`;
  if (due === addDaysToDateString(today, 1)) return "due tomorrow";
  return `due on ${shortDate(due, today)}`;
}

export function feeStatus(p: FeePeriod | null | undefined, today = todayLocal()): FeeStatus {
  if (!p || !p.endDate) {
    return { tone: "gray", label: "No fee set", action: "set", dueDate: null, owed: 0 };
  }
  const amount = p.amount ?? 0;

  if (p.paymentStatus === "unpaid" || p.paymentStatus === "partial") {
    const due = p.startDate || p.endDate;
    const owed = p.paymentStatus === "partial" && p.totalPaid != null ? Math.max(amount - p.totalPaid, 0) : amount;
    const money = owed > 0 ? rupees(owed) : "Fee";
    return { tone: due <= today ? "red" : "amber", label: `${money} ${when(due, today)}`, action: "pay", dueDate: due, owed };
  }

  const next = addDaysToDateString(p.endDate, 1);
  if (next <= addDaysToDateString(today, SOON_DAYS)) {
    const money = amount > 0 ? rupees(amount) : "Next fee";
    return { tone: next <= today ? "red" : "amber", label: `${money} ${when(next, today)}`, action: "renew", dueDate: next, owed: amount };
  }
  return { tone: "green", label: `Paid till ${shortDate(p.endDate, today)}`, action: "none", dueDate: next, owed: 0 };
}
