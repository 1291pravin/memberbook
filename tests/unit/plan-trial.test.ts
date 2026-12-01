import { afterEach, describe, expect, it, vi } from "vitest";
import { isTrialDay } from "../../server/utils/plans";

describe("isTrialDay", () => {
  afterEach(() => vi.useRealTimers());

  it("follows the IST date, through the trial's last day", () => {
    // 13 Dec, 23:00 IST = 17:30 UTC: still the trial's last day.
    vi.useFakeTimers({ now: new Date("2026-12-13T17:30:00Z") });
    expect(isTrialDay("2026-12-13")).toBe(true);
    // 14 Dec, 00:30 IST (still 13 Dec in UTC): trial over.
    vi.setSystemTime(new Date("2026-12-13T19:00:00Z"));
    expect(isTrialDay("2026-12-13")).toBe(false);
  });

  it("stays a trial day when the owner already paid for the period after it", () => {
    vi.useFakeTimers({ now: new Date("2026-12-11T06:00:00Z") });
    // paid_until moved on to 12 Jan, but 11 Dec is still inside the free trial.
    expect(isTrialDay("2026-12-13")).toBe(true);
    expect(isTrialDay(null)).toBe(false);
  });
});
