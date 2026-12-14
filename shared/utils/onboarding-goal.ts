/**
 * What an owner wants MemberBook to do first, picked with one tap at sign-up
 * (organizations.onboarding_goal). The quick-add screen, the "Ask us" AI and
 * the follow-up WhatsApp/email word themselves for it.
 */
export const ONBOARDING_GOALS = [
  { value: "reminders", label: "Send fee reminders on WhatsApp", want: "fee reminders" },
  { value: "who_owes", label: "Show me who hasn't paid", want: "to see who hasn't paid" },
  { value: "register", label: "Replace my register or Excel", want: "to replace your register" },
  { value: "looking", label: "Just looking around", want: "" },
] as const;

export type OnboardingGoal = typeof ONBOARDING_GOALS[number]["value"];

export function isOnboardingGoal(v: unknown): v is OnboardingGoal {
  return ONBOARDING_GOALS.some(g => g.value === v);
}

/** "You wanted fee reminders." (empty when they were just looking or didn't say) */
export function goalSentence(goal: string | null | undefined): string {
  const g = ONBOARDING_GOALS.find(x => x.value === goal);
  return g?.want ? `You wanted ${g.want}.` : "";
}

/** People word for a business type. */
export function peopleWordFor(type: string | null | undefined, plural = true): string {
  const word = type === "tuition" ? "student" : type === "clinic" ? "patient" : "member";
  return plural ? `${word}s` : word;
}

/** Plan lengths offered when an owner types a new fee on the quick-add screen. */
export const QUICK_PLAN_MONTHS = [1, 3, 6, 12] as const;

export function quickPlanName(months: number): string {
  return months === 1 ? "Monthly" : months === 12 ? "Yearly" : `${months} months`;
}

/** A member is "ready" for reminders with a phone and a fee due date (a plan period). */
export const READY_TARGET = 3;
