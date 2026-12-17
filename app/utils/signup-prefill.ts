/**
 * What a visitor already typed into a free tool (business type and name), kept in
 * localStorage so onboarding can fill it in after sign-up. No personal data.
 */
export const SIGNUP_PREFILL_KEY = "mb_signup_prefill";

export type SignupPrefill = { type?: "gym" | "library" | "tuition" | "other", name?: string, from?: string };

export function saveSignupPrefill(p: SignupPrefill) {
  try {
    const old = readSignupPrefill() ?? {};
    const next: SignupPrefill = {
      type: p.type ?? old.type,
      name: (p.name ?? old.name ?? "").trim().slice(0, 80) || undefined,
      from: p.from ?? old.from,
    };
    localStorage.setItem(SIGNUP_PREFILL_KEY, JSON.stringify(next));
  }
  catch {
    // private mode: nothing to keep
  }
}

export function readSignupPrefill(): SignupPrefill | null {
  try {
    const d = JSON.parse(localStorage.getItem(SIGNUP_PREFILL_KEY) || "null");
    return d && typeof d === "object" ? d as SignupPrefill : null;
  }
  catch {
    return null;
  }
}

/** Business type a public page is about, from its path. */
export function businessTypeForPath(path: string): SignupPrefill["type"] {
  if (/librar|abhyasika|study-room|seat/.test(path)) return "library";
  if (/tuition|coaching|school|class/.test(path)) return "tuition";
  if (/gym|fitness/.test(path)) return "gym";
  return undefined;
}

/** Pages that mean "I came for a membership form": after sign-up, open the joining form. */
export function cameForAForm(p: SignupPrefill | null): boolean {
  return /^\/(tools|guides)\/[^/]*(membership-form|admission-form|registration-form|joining-form)/.test(p?.from ?? "");
}
