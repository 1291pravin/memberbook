import { describe, expect, it } from "vitest";
import { journeyFor } from "../../server/utils/health-watch";
import { normalizeErrorPath } from "../../server/utils/app-errors";
import { isRobotEmail } from "../../server/utils/robot";

const base = { realMembers: 0, withPhone: 0, withDueDate: 0, upiSet: false, autoReminders: false, activeDaysTotal: 1 };

describe("health watch journey", () => {
  it("a business with no members is stuck at loading members", () => {
    expect(journeyFor(base)).toEqual({ reached: "business_created", stuckAt: "members_loaded" });
  });

  it("names only (the org 51 case) is stuck at phones and due dates", () => {
    expect(journeyFor({ ...base, realMembers: 30 }).stuckAt).toBe("phones_and_due_dates");
  });

  it("half with phones and due dates is enough to move on", () => {
    expect(journeyFor({ ...base, realMembers: 10, withPhone: 5, withDueDate: 5 }).stuckAt).toBe("upi_set");
  });

  it("fully set up and back on a second day is not stuck", () => {
    expect(journeyFor({ realMembers: 4, withPhone: 4, withDueDate: 4, upiSet: true, autoReminders: true, activeDaysTotal: 2 }))
      .toEqual({ reached: "came_back", stuckAt: null });
  });
});

describe("error paths", () => {
  it("replaces ids and tokens, drops the query", () => {
    expect(normalizeErrorPath("/api/orgs/51/members/1203?x=1")).toBe("/api/orgs/:id/members/:id");
    expect(normalizeErrorPath("/pay/Ab3dEf5gHi7jKl9mNo")).toBe("/pay/:id");
    expect(normalizeErrorPath("/dashboard/collections")).toBe("/dashboard/collections");
  });
});

describe("robot accounts", () => {
  it("only the robot's own .invalid addresses count", () => {
    expect(isRobotEmail("robot-20261204-ab12c@robot.memberbook.invalid")).toBe(true);
    expect(isRobotEmail("robot@memberbook.in")).toBe(false);
    expect(isRobotEmail("robot-1@robot.memberbook.invalid.evil.com")).toBe(false);
    expect(isRobotEmail("someone@gmail.com")).toBe(false);
  });
});
