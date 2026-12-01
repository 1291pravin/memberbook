import { describe, expect, it, vi } from "vitest";
import { addDaysToDate, todayIST } from "../../server/utils/dates";
import { payDueDate, reminderHorizon, reminderStartReached, remindersPaused, PAUSED_INDEFINITELY } from "../../server/utils/collections";

vi.stubGlobal("addDaysToDate", addDaysToDate);
vi.stubGlobal("todayIST", todayIST);

describe("reminder schedule", () => {
  it("a renewal is due the day after the paid period ends; a balance on its due date", () => {
    expect(payDueDate({ kind: "renewal", dueDate: "2026-12-05" })).toBe("2026-12-06");
    expect(payDueDate({ kind: "due", dueDate: "2026-12-05" })).toBe("2026-12-05");
  });

  it("default (0) sends nothing before the due date", () => {
    const renewal = { kind: "renewal" as const, dueDate: "2026-12-05" }; // due 6 Dec
    expect(reminderStartReached(renewal, 0, "2026-12-05")).toBe(false);
    expect(reminderStartReached(renewal, 0, "2026-12-06")).toBe(true);
    expect(reminderStartReached(renewal, -2, "2026-12-04")).toBe(true);
    expect(reminderStartReached(renewal, -2, "2026-12-03")).toBe(false);
    expect(reminderStartReached(renewal, 1, "2026-12-06")).toBe(false);
    expect(reminderStartReached(renewal, 1, "2026-12-07")).toBe(true);
    // An overdue balance from last month is still reminded.
    expect(reminderStartReached({ kind: "due", dueDate: "2026-11-01" }, 1, "2026-12-01")).toBe(true);
  });

  it("looks far enough ahead to find a reminder 2 days early", () => {
    expect(reminderHorizon({ reminderDaysBefore: 0, reminderStartDay: -2 })).toBe(2);
    expect(reminderHorizon({ reminderDaysBefore: 3, reminderStartDay: 0 })).toBe(3);
  });

  it("a pause lasts until its date, or until resumed", () => {
    expect(remindersPaused({ remindersPausedUntil: null }, "2026-12-01")).toBe(false);
    expect(remindersPaused({ remindersPausedUntil: "2026-12-08" }, "2026-12-07")).toBe(true);
    expect(remindersPaused({ remindersPausedUntil: "2026-12-08" }, "2026-12-08")).toBe(false);
    expect(remindersPaused({ remindersPausedUntil: PAUSED_INDEFINITELY }, "2030-01-01")).toBe(true);
  });
});

describe("due line in the reminder", () => {
  it("says Today on the due date and gives the date when overdue", async () => {
    const { dueText } = await import("../../server/utils/collections");
    expect(dueText({ kind: "due", dueDate: "2026-12-01" }, "2026-12-01")).toBe("Today");
    expect(dueText({ kind: "due", dueDate: "2026-11-28" }, "2026-12-01")).toBe("28 Nov (overdue)");
    expect(dueText({ kind: "due", dueDate: "2026-12-05" }, "2026-12-01")).toBe("5 Dec");
    // Renewal: membership ends 30 Nov, so the fee is due 1 Dec.
    expect(dueText({ kind: "renewal", dueDate: "2026-11-30" }, "2026-12-01")).toBe("Today");
    expect(dueText({ kind: "renewal", dueDate: "2026-11-30" }, "2026-11-30")).toBe("Tomorrow");
    expect(dueText({ kind: "renewal", dueDate: "2026-11-15" }, "2026-12-01")).toBe("16 Nov (overdue)");
  });
});
