/**
 * Gym membership (joining) form: one set of settings drives the free tool at
 * /tools/gym-membership-form (printable PDF and Word file) and the online
 * form a business shares at /join/<token>.
 */

export interface FormPlan {
  name: string;
  fee: string; // rupees, as typed
  months: number; // 1, 3, 6, 12
}

/** A question the gym adds itself. */
export interface CustomQuestion {
  label: string;
  type: "text" | "yesno" | "choice";
  options: string; // comma-separated, for "choice"
}

/** Fields an owner can leave off the form. Name and mobile are always asked. */
export const OPTIONAL_FIELDS = [
  { key: "dob", label: "Date of birth" },
  { key: "gender", label: "Gender" },
  { key: "email", label: "Email" },
  { key: "address", label: "Address" },
] as const;
export type OptionalField = typeof OPTIONAL_FIELDS[number]["key"];
const OPTIONAL_FIELD_KEYS = OPTIONAL_FIELDS.map(f => f.key) as string[];

export const MAX_QUESTIONS = 5;

/** What the free tool edits. The online form uses the subset in OnlineFormSettings. */
export interface MembershipFormSettings {
  title: string; // "" = "Membership Form"
  hidden: OptionalField[];
  questions: CustomQuestion[];
  businessName: string;
  address: string;
  phone: string;
  logo: string | null; // data URL, tool only, never sent to the server
  plans: FormPlan[];
  admissionFee: string;
  hindi: boolean;
  health: boolean;
  emergency: boolean;
  goals: boolean;
  photo: boolean;
  officeUse: boolean;
  rules: string; // one rule per line
}

/** Saved on the business, used by /join/<token>. Plans come from the business's own plans. */
export interface OnlineFormSettings {
  title: string;
  hidden: OptionalField[];
  questions: CustomQuestion[];
  hindi: boolean;
  health: boolean;
  emergency: boolean;
  goals: boolean;
  photo: boolean;
  admissionFee: string;
  rules: string;
}

export const DEFAULT_GYM_RULES = [
  "Fees once paid are not refundable or transferable.",
  "Membership can be paused only with prior notice, as per gym policy.",
  "Wear clean sports shoes and carry a towel.",
  "Put weights back after use. Damage to equipment will be charged.",
  "The gym is not responsible for loss of personal belongings.",
  "I will tell the trainer about any health problem before I exercise.",
].join("\n");

export const DEFAULT_PLANS: FormPlan[] = [
  { name: "Monthly", fee: "1000", months: 1 },
  { name: "Quarterly", fee: "2700", months: 3 },
  { name: "Half-yearly", fee: "5000", months: 6 },
  { name: "Yearly", fee: "9000", months: 12 },
];

export function defaultFormSettings(): MembershipFormSettings {
  return {
    title: "",
    hidden: [],
    questions: [],
    businessName: "",
    address: "",
    phone: "",
    logo: null,
    plans: DEFAULT_PLANS.map(p => ({ ...p })),
    admissionFee: "",
    hindi: false,
    health: true,
    emergency: true,
    goals: true,
    photo: true,
    officeUse: true,
    rules: DEFAULT_GYM_RULES,
  };
}

export function defaultOnlineSettings(): OnlineFormSettings {
  return { title: "", hidden: [], questions: [], hindi: false, health: true, emergency: true, goals: true, photo: true, admissionFee: "", rules: DEFAULT_GYM_RULES };
}

const bool = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

/** Keep up to 5 questions with a label; choices need at least two options. */
export function cleanQuestions(raw: unknown): CustomQuestion[] {
  if (!Array.isArray(raw)) return [];
  const out: CustomQuestion[] = [];
  for (const q of raw.slice(0, MAX_QUESTIONS * 2)) {
    if (!q || typeof q !== "object") continue;
    const r = q as Record<string, unknown>;
    const label = str(r.label, 80).trim();
    if (!label) continue;
    let type: CustomQuestion["type"] = r.type === "yesno" || r.type === "choice" ? r.type : "text";
    const options = choiceOptions(str(r.options, 200)).join(", ");
    if (type === "choice" && choiceOptions(options).length < 2) type = "text";
    out.push({ label, type, options: type === "choice" ? options : "" });
    if (out.length >= MAX_QUESTIONS) break;
  }
  return out;
}

export function choiceOptions(options: string): string[] {
  return options.split(",").map(o => o.trim().slice(0, 40)).filter(Boolean).slice(0, 8);
}

export function cleanHidden(raw: unknown): OptionalField[] {
  return Array.isArray(raw) ? [...new Set(raw.filter((k): k is OptionalField => typeof k === "string" && OPTIONAL_FIELD_KEYS.includes(k)))] : [];
}

/** Clean settings from a browser or the database. Never throws. */
export function cleanOnlineSettings(raw: unknown): OnlineFormSettings {
  const d = defaultOnlineSettings();
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Record<string, unknown>;
  const rules = str(r.rules, 1500).split("\n").map(l => l.trim()).filter(Boolean).slice(0, 12).join("\n");
  return {
    title: str(r.title, 50).trim(),
    hidden: cleanHidden(r.hidden),
    questions: cleanQuestions(r.questions),
    hindi: bool(r.hindi, d.hindi),
    health: bool(r.health, d.health),
    emergency: bool(r.emergency, d.emergency),
    goals: bool(r.goals, d.goals),
    photo: bool(r.photo, d.photo),
    admissionFee: str(r.admissionFee, 10).replace(/[^\d]/g, ""),
    rules: typeof r.rules === "string" ? rules : d.rules,
  };
}

export function parseOnlineSettings(json: string | null | undefined): OnlineFormSettings {
  if (!json) return defaultOnlineSettings();
  try {
    return cleanOnlineSettings(JSON.parse(json));
  }
  catch {
    return defaultOnlineSettings();
  }
}

export function ruleLines(rules: string): string[] {
  return rules.split("\n").map(l => l.trim()).filter(Boolean);
}

export const HEALTH_CONDITIONS = [
  { key: "heart", en: "Heart problem", hi: "हृदय रोग" },
  { key: "bp", en: "High or low blood pressure", hi: "हाई या लो बीपी" },
  { key: "diabetes", en: "Diabetes", hi: "मधुमेह (डायबिटीज़)" },
  { key: "asthma", en: "Asthma or breathing problem", hi: "अस्थमा या सांस की तकलीफ" },
  { key: "injury", en: "Joint, back or bone injury", hi: "जोड़, कमर या हड्डी की चोट" },
  { key: "surgery", en: "Surgery in the last 12 months", hi: "पिछले 12 महीनों में ऑपरेशन" },
  { key: "pregnant", en: "Pregnant", hi: "गर्भवती" },
  { key: "medicine", en: "Taking regular medicine", hi: "नियमित दवा लेते हैं" },
] as const;

export type HealthKey = typeof HEALTH_CONDITIONS[number]["key"];
export const HEALTH_KEYS = HEALTH_CONDITIONS.map(c => c.key) as HealthKey[];

export const FITNESS_GOALS = [
  { key: "weight_loss", en: "Weight loss", hi: "वज़न घटाना" },
  { key: "muscle", en: "Muscle gain", hi: "मसल्स बनाना" },
  { key: "fitness", en: "General fitness", hi: "फिटनेस" },
  { key: "strength", en: "Strength", hi: "ताकत" },
  { key: "other", en: "Other", hi: "अन्य" },
] as const;

export type GoalKey = typeof FITNESS_GOALS[number]["key"];
export const GOAL_KEYS = FITNESS_GOALS.map(g => g.key) as GoalKey[];

/** Labels for the paper and online form. With Hindi on, both languages show: "Full name / पूरा नाम". */
export const FORM_LABELS = {
  title: { en: "Membership Form", hi: "सदस्यता फॉर्म" },
  formNo: { en: "Form no.", hi: "फॉर्म नं." },
  date: { en: "Date", hi: "तारीख" },
  photo: { en: "Paste photo", hi: "फोटो लगाएं" },
  personal: { en: "Personal details", hi: "व्यक्तिगत जानकारी" },
  name: { en: "Full name", hi: "पूरा नाम" },
  dob: { en: "Date of birth", hi: "जन्म तिथि" },
  gender: { en: "Gender", hi: "लिंग" },
  male: { en: "Male", hi: "पुरुष" },
  female: { en: "Female", hi: "महिला" },
  other: { en: "Other", hi: "अन्य" },
  mobile: { en: "Mobile (WhatsApp)", hi: "मोबाइल (व्हाट्सऐप)" },
  email: { en: "Email", hi: "ईमेल" },
  address: { en: "Address", hi: "पता" },
  membership: { en: "Membership", hi: "सदस्यता" },
  plan: { en: "Plan", hi: "प्लान" },
  admissionFee: { en: "Admission fee", hi: "एडमिशन फीस" },
  startDate: { en: "Start date", hi: "शुरू होने की तारीख" },
  endDate: { en: "End date", hi: "खत्म होने की तारीख" },
  goal: { en: "Fitness goal", hi: "फिटनेस लक्ष्य" },
  health: { en: "Health declaration", hi: "स्वास्थ्य घोषणा" },
  healthAsk: { en: "Tick if you have any of these:", hi: "इनमें से कोई हो तो टिक करें:" },
  healthOther: { en: "Other health details", hi: "अन्य स्वास्थ्य जानकारी" },
  healthDeclare: {
    en: "I am fit to exercise. I will tell the trainer about any health problem or change.",
    hi: "मैं व्यायाम के लिए फिट हूँ। कोई भी स्वास्थ्य समस्या या बदलाव ट्रेनर को बताऊँगा/बताऊँगी।",
  },
  emergency: { en: "Emergency contact", hi: "आपातकालीन संपर्क" },
  emergencyName: { en: "Name", hi: "नाम" },
  relation: { en: "Relation", hi: "रिश्ता" },
  phone: { en: "Phone", hi: "फ़ोन" },
  rules: { en: "Rules", hi: "नियम" },
  consentWhatsapp: {
    en: "I agree to get fee reminders and updates on WhatsApp.",
    hi: "मैं व्हाट्सऐप पर फीस रिमाइंडर और अपडेट पाने के लिए सहमत हूँ।",
  },
  agreeRules: {
    en: "I have read the rules above and agree to them.",
    hi: "मैंने ऊपर दिए नियम पढ़ लिए हैं और मैं उनसे सहमत हूँ।",
  },
  signature: { en: "Member's signature", hi: "सदस्य के हस्ताक्षर" },
  officeUse: { en: "For office use", hi: "कार्यालय उपयोग" },
  receiptNo: { en: "Receipt no.", hi: "रसीद नं." },
  amountPaid: { en: "Amount paid", hi: "जमा राशि" },
  mode: { en: "Paid by", hi: "भुगतान" },
  staffSign: { en: "Staff sign", hi: "स्टाफ हस्ताक्षर" },
  month: { en: "month", hi: "महीना" },
  months: { en: "months", hi: "महीने" },
  yes: { en: "Yes", hi: "हाँ" },
  no: { en: "No", hi: "नहीं" },
  moreDetails: { en: "More details", hi: "अन्य जानकारी" },
} as const;

export type FormLabelKey = keyof typeof FORM_LABELS;

/** The form's heading: the owner's own title, or "Membership Form" (with Hindi when on). */
export function formTitle(s: { title?: string; hindi: boolean }): string {
  return s.title?.trim() || formLabel("title", s.hindi);
}

export function formLabel(key: FormLabelKey, hindi: boolean): string {
  const l = FORM_LABELS[key];
  return hindi ? `${l.en} / ${l.hi}` : l.en;
}

export function bilingual(item: { en: string; hi: string }, hindi: boolean): string {
  return hindi ? `${item.en} / ${item.hi}` : item.en;
}

export function formFeeLabel(fee: string | number): string {
  const n = Number(String(fee).replace(/[^\d.]/g, ""));
  if (!Number.isFinite(n) || n <= 0) return "";
  return `₹${n.toLocaleString("en-IN")}`;
}

export function planDurationLabel(months: number, hindi: boolean): string {
  const word = months === 1 ? formLabel("month", false) : formLabel("months", false);
  if (!hindi) return `${months} ${word}`;
  return `${months} ${word} / ${months} ${months === 1 ? FORM_LABELS.month.hi : FORM_LABELS.months.hi}`;
}

/** Browser storage key: the tool saves the owner's form so signing up carries it over. */
export const FORM_DRAFT_STORAGE_KEY = "mb_membership_form_draft";

/** Usage events for the free tool and online form, counted on /admin/analytics. */
export const TOOL_EVENT_ACTIONS = ["pdf", "word", "print", "blank_pdf", "blank_word", "use_online"] as const;
export type ToolEventAction = typeof TOOL_EVENT_ACTIONS[number];
export const MEMBERSHIP_FORM_TOOL = "membership_form";
