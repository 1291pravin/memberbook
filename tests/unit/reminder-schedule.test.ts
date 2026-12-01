import { describe, expect, it, vi } from "vitest";
import { addDaysToDate, todayIST } from "../../server/utils/dates";

vi.stubGlobal("addDaysToDate", addDaysToDate);
vi.stubGlobal("todayIST", todayIST);
import { payDueDate, reminderHorizon, reminderStartReached, remindersPaused, PAUSED_INDEFINITELY } from "../../server/utils/collections";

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
