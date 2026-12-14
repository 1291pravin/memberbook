import { describe, expect, it } from "vitest";
import { periodForDueDate } from "../../server/utils/data-load";
import { cleanQuickAddRows } from "../../server/utils/quick-add";
import { setupHelpDetail } from "../../server/utils/setup-help";
import { appMessageId, appQuestionOrg } from "../../server/utils/ask-us";
import { welcomeEmailText } from "../../server/utils/owner-emails";
import { goalSentence, isOnboardingGoal } from "../../shared/utils/onboarding-goal";

const monthly = { price: 100000, durationType: "monthly", durationValue: 1 };

describe("quick-add: due date to plan period", () => {
  it("a future due date means the current month is paid and ends the day before", () => {
    expect(periodForDueDate(monthly, "2026-12-18", 0, "2026-12-14")).toEqual({ start: "2026-11-18", end: "2026-12-17", paid: 100000 });
  });
  it("a due date today or earlier starts a new unpaid period", () => {
    expect(periodForDueDate(monthly, "2026-12-10", 0, "2026-12-14")).toEqual({ start: "2026-12-10", end: "2027-01-09", paid: 0 });
    expect(periodForDueDate(monthly, "2026-12-14", 0, "2026-12-14").paid).toBe(0);
  });
});

describe("quick-add: row checks", () => {
  const today = "2026-12-14";
  it("skips empty rows and accepts a full new row with a typed fee", () => {
    const r = cleanQuickAddRows([
      {},
      { name: "Rahul Sharma", phone: "98200 11234", newPlan: { price: "1,000", months: 1 }, dueDate: "2026-12-18" },
    ], today);
    expect(r.errors).toEqual([]);
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0]).toMatchObject({ index: 1, name: "Rahul Sharma", phone: "9820011234", planKey: "new:100000:1", dueDate: "2026-12-18" });
  });
  it("names the problem on the right row", () => {
    const r = cleanQuickAddRows([
      { name: "A", phone: "12345" },
      { phone: "9820011234" },
      { name: "B", planId: 3 },
      { name: "C", dueDate: "2026-12-20" },
      { name: "D", newPlan: { price: "800", months: 2 }, dueDate: "2026-12-20" },
    ], today);
    expect(r.errors.map(e => e.index)).toEqual([0, 1, 2, 3, 4]);
    expect(r.errors[1]!.error).toBe("Add a name");
  });
  it("lets an existing member get just a phone", () => {
    const r = cleanQuickAddRows([{ memberId: 7, phone: "+91 98200 11234" }], today);
    expect(r.errors).toEqual([]);
    expect(r.rows[0]).toMatchObject({ memberId: 7, phone: "9820011234", planKey: null });
  });
});

describe("onboarding goal and follow-ups", () => {
  it("only knows its own goals", () => {
    expect(isOnboardingGoal("reminders")).toBe(true);
    expect(isOnboardingGoal("hack")).toBe(false);
    expect(goalSentence("reminders")).toBe("You wanted fee reminders.");
    expect(goalSentence("looking")).toBe("");
  });
  it("setup-help WhatsApp line says what they wanted and where they are", () => {
    expect(setupHelpDetail({ goal: "reminders", type: "gym", total: 3, ready: 1 }))
      .toBe("You wanted fee reminders. 1 of your 3 members has a phone and due date so far.");
    expect(setupHelpDetail({ goal: null, type: "tuition", total: 30, ready: 0 }))
      .toBe("Your 30 students are in, but none have a phone number and due date yet, so reminders can't go out.");
    expect(setupHelpDetail({ goal: "who_owes", type: "library", total: 0, ready: 0 }))
      .toBe("You wanted to see who hasn't paid. Your members aren't added yet.");
  });
  it("welcome email mentions their goal and the quick-add screen", () => {
    const t = welcomeEmailText({ ownerName: "Vikram", businessName: "Iron Temple", type: "gym", goal: "reminders" });
    expect(t).toContain("You wanted fee reminders.");
    expect(t).toContain("/dashboard/quick-add");
  });
});

describe("ask us", () => {
  it("app questions carry their business id", () => {
    const id = appMessageId(42);
    expect(id).toMatch(/^app:42:[0-9a-f]{12}$/);
    expect(appQuestionOrg(id)).toBe(42);
    expect(appQuestionOrg("<abc@mail.gmail.com>")).toBeNull();
  });
});
