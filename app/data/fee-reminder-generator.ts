/**
 * Message templates for the free fee reminder message generator
 * (/tools/fee-reminder-message-generator). Pure functions so the page can
 * render the same text on the server (for search engines) and in the browser.
 */

export type ReminderKind = "gym" | "library" | "coaching" | "other";
export type ReminderStage = "before" | "today" | "overdue" | "final" | "thanks";
export type ReminderLang = "en" | "hi" | "hinglish" | "mr";

export interface ReminderInput {
  kind: ReminderKind;
  stage: ReminderStage;
  lang: ReminderLang;
  business: string;
  name: string;
  amount: string; // digits only, may be empty
  dueISO: string; // YYYY-MM-DD, may be empty
  upi: string;
  toParent: boolean; // coaching only: the message goes to a parent
}

export const kindOptions: { value: ReminderKind; label: string }[] = [
  { value: "gym", label: "Gym" },
  { value: "library", label: "Library" },
  { value: "coaching", label: "Coaching / tuition" },
  { value: "other", label: "Other" },
];

export const stageOptions: { value: ReminderStage; label: string; when: string }[] = [
  { value: "before", label: "Before due date", when: "3 days before the due date" },
  { value: "today", label: "Due today", when: "On the due date" },
  { value: "overdue", label: "Overdue", when: "3 days after the due date" },
  { value: "final", label: "Final reminder", when: "7 days after the due date" },
  { value: "thanks", label: "Thank you", when: "Right after they pay" },
];

export const langOptions: { value: ReminderLang; label: string }[] = [
  { value: "en", label: "English" },
  { value: "hi", label: "हिंदी" },
  { value: "hinglish", label: "Hinglish" },
  { value: "mr", label: "मराठी" },
];

export const sampleBusiness: Record<ReminderKind, string> = {
  gym: "Power Fitness Gym",
  library: "Saraswati Library",
  coaching: "Bright Future Classes",
  other: "Your business name",
};

export const sampleAmount: Record<ReminderKind, string> = {
  gym: "1500",
  library: "800",
  coaching: "2000",
  other: "1000",
};

const MONTHS: Record<ReminderLang, string[]> = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  hinglish: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  hi: ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"],
  mr: ["जानेवारी", "फेब्रुवारी", "मार्च", "एप्रिल", "मे", "जून", "जुलै", "ऑगस्ट", "सप्टेंबर", "ऑक्टोबर", "नोव्हेंबर", "डिसेंबर"],
};

const DATE_PLACEHOLDER: Record<ReminderLang, string> = { en: "[due date]", hinglish: "[due date]", hi: "[तारीख]", mr: "[तारीख]" };

export function formatDueDate(iso: string, lang: ReminderLang): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return DATE_PLACEHOLDER[lang];
  const month = MONTHS[lang][Number(m[2]) - 1];
  return month ? `${Number(m[3])} ${month}` : DATE_PLACEHOLDER[lang];
}

export function formatAmount(amount: string, lang: ReminderLang = "en"): string {
  const n = Number(String(amount).replace(/[^\d]/g, ""));
  if (!n) return lang === "hi" || lang === "mr" ? "₹[राशि]" : "₹[amount]";
  return `₹${n.toLocaleString("en-IN")}`;
}

interface Ctx {
  greet: string;
  poss: string; // "your" / "Rahul's"
  fee: string; // fee noun for this kind
  amt: string;
  date: string;
  biz: string;
  upi: string; // "\n..." or ""
  cont: string; // what paying on time keeps going
  cons: string; // what the final reminder avoids
  thanksName: string;
}

type Templates = Record<ReminderStage, (c: Ctx) => string>;

const en: Templates = {
  before: c => `${c.greet}, a friendly reminder from ${c.biz}: ${c.poss} ${c.fee} of ${c.amt} is due on ${c.date}.${c.upi}\nThank you!`,
  today: c => `${c.greet}, ${c.poss} ${c.fee} of ${c.amt} is due today (${c.date}). Please pay today so ${c.cont}.${c.upi}\nThank you, ${c.biz}`,
  overdue: c => `${c.greet}, ${c.poss} ${c.fee} of ${c.amt} was due on ${c.date} and is still pending. Please pay at the earliest.${c.upi}\nIf you have already paid, please ignore this message. – ${c.biz}`,
  final: c => `${c.greet}, this is a final reminder from ${c.biz}. ${cap(c.poss)} ${c.fee} of ${c.amt} has been pending since ${c.date}. Please pay within 2 days to avoid ${c.cons}.${c.upi}\nThank you for understanding.`,
  thanks: c => `Thank you${c.thanksName}! We have received ${c.amt} for ${c.poss} ${c.fee}. – ${c.biz}`,
};

const hi: Templates = {
  before: c => `${c.greet}, ${c.biz} की ओर से याद दिला रहे हैं कि ${c.poss} ${c.fee} ${c.amt} ${c.date} को देय है।${c.upi}\nधन्यवाद!`,
  today: c => `${c.greet}, ${c.poss} ${c.fee} ${c.amt} आज (${c.date}) देय है। कृपया आज ही भुगतान करें ताकि ${c.cont}।${c.upi}\nधन्यवाद, ${c.biz}`,
  overdue: c => `${c.greet}, ${c.poss} ${c.fee} ${c.amt} ${c.date} से बाकी है। कृपया जल्द से जल्द भुगतान करें।${c.upi}\nअगर आप भुगतान कर चुके हैं तो इस संदेश को अनदेखा करें। – ${c.biz}`,
  final: c => `${c.greet}, ${c.biz} की ओर से यह आखिरी रिमाइंडर है। ${c.poss} ${c.fee} ${c.amt} ${c.date} से बाकी है। कृपया 2 दिन में भुगतान करें, ताकि ${c.cons}।${c.upi}\nधन्यवाद।`,
  thanks: c => `धन्यवाद${c.thanksName}! ${c.poss} ${c.fee} ${c.amt} हमें मिल गई है। – ${c.biz}`,
};

const hinglish: Templates = {
  before: c => `${c.greet}, ${c.biz} ki taraf se reminder: ${c.poss} ${c.fee} ${c.amt} ${c.date} ko due hai.${c.upi}\nDhanyavaad!`,
  today: c => `${c.greet}, ${c.poss} ${c.fee} ${c.amt} aaj (${c.date}) due hai. Please aaj hi pay kar dijiye taaki ${c.cont}.${c.upi}\nDhanyavaad, ${c.biz}`,
  overdue: c => `${c.greet}, ${c.poss} ${c.fee} ${c.amt} ${c.date} se pending hai. Please jaldi pay kar dijiye.${c.upi}\nAgar pay kar diya hai to is message ko ignore karein. – ${c.biz}`,
  final: c => `${c.greet}, ${c.biz} ki taraf se yeh last reminder hai. ${cap(c.poss)} ${c.fee} ${c.amt} ${c.date} se pending hai. Please 2 din mein pay kar dijiye, taaki ${c.cons}.${c.upi}\nDhanyavaad.`,
  thanks: c => `Dhanyavaad${c.thanksName}! ${cap(c.poss)} ${c.fee} ${c.amt} humein mil gayi hai. – ${c.biz}`,
};

const mr: Templates = {
  before: c => `${c.greet}, ${c.biz} कडून आठवण: ${c.poss} ${c.fee} ${c.amt} दिनांक ${c.date} रोजी भरायची आहे.${c.upi}\nधन्यवाद!`,
  today: c => `${c.greet}, ${c.poss} ${c.fee} ${c.amt} आज (${c.date}) भरायची आहे. कृपया आजच भरा, म्हणजे ${c.cont}.${c.upi}\nधन्यवाद, ${c.biz}`,
  overdue: c => `${c.greet}, ${c.poss} ${c.fee} ${c.amt} दिनांक ${c.date} पासून बाकी आहे. कृपया लवकरात लवकर भरा.${c.upi}\nतुम्ही आधीच भरली असल्यास या संदेशाकडे दुर्लक्ष करा. – ${c.biz}`,
  final: c => `${c.greet}, ${c.biz} कडून ही शेवटची आठवण आहे. ${c.poss} ${c.fee} ${c.amt} दिनांक ${c.date} पासून बाकी आहे. कृपया 2 दिवसांत भरा, म्हणजे ${c.cons}.${c.upi}\nधन्यवाद.`,
  thanks: c => `धन्यवाद${c.thanksName}! ${c.poss} ${c.fee} ${c.amt} आम्हाला मिळाली आहे. – ${c.biz}`,
};

const TEMPLATES: Record<ReminderLang, Templates> = { en, hi, hinglish, mr };

const FEE: Record<ReminderLang, Record<ReminderKind, string>> = {
  en: { gym: "membership fee", library: "library seat fee", coaching: "tuition fee", other: "monthly fee" },
  hi: { gym: "मेंबरशिप फीस", library: "लाइब्रेरी सीट की फीस", coaching: "ट्यूशन फीस", other: "मासिक फीस" },
  hinglish: { gym: "membership fees", library: "library seat ki fees", coaching: "tuition fees", other: "monthly fees" },
  mr: { gym: "मेंबरशिप फी", library: "अभ्यासिका फी", coaching: "क्लास फी", other: "मासिक फी" },
};

const CONT: Record<ReminderLang, Record<ReminderKind, string>> = {
  en: { gym: "your membership continues without a break", library: "your seat stays reserved for you", coaching: "classes continue without a break", other: "there is no break in service" },
  hi: { gym: "आपकी मेंबरशिप बिना रुकावट चलती रहे", library: "आपकी सीट आपके लिए बुक रहे", coaching: "क्लास बिना रुकावट चलती रहे", other: "सेवा बिना रुकावट चलती रहे" },
  hinglish: { gym: "membership bina break ke chalti rahe", library: "aapki seat aapke liye book rahe", coaching: "classes bina rukawat chalti rahein", other: "service bina rukawat chalti rahe" },
  mr: { gym: "तुमची मेंबरशिप न थांबता सुरू राहील", library: "तुमची सीट तुमच्यासाठी राखीव राहील", coaching: "क्लास न थांबता सुरू राहतील", other: "सेवा न थांबता सुरू राहील" },
};

const CONS: Record<ReminderLang, Record<ReminderKind, string>> = {
  en: { gym: "a pause in your membership", library: "losing your reserved seat", coaching: "any break in classes", other: "a pause in service" },
  hi: { gym: "आपकी मेंबरशिप रोकनी न पड़े", library: "आपकी सीट किसी और को न देनी पड़े", coaching: "क्लास में कोई रुकावट न आए", other: "सेवा रोकनी न पड़े" },
  hinglish: { gym: "membership rokni na pade", library: "seat kisi aur ko na deni pade", coaching: "classes mein koi rukawat na aaye", other: "service rokni na pade" },
  mr: { gym: "मेंबरशिप थांबवावी लागणार नाही", library: "तुमची सीट दुसऱ्याला द्यावी लागणार नाही", coaching: "क्लासमध्ये खंड पडणार नाही", other: "सेवा थांबवावी लागणार नाही" },
};

const UPI_LINE: Record<ReminderLang, (upi: string) => string> = {
  en: upi => `\nPay by UPI to: ${upi}`,
  hi: upi => `\nUPI से भुगतान करें: ${upi}`,
  hinglish: upi => `\nUPI se pay karein: ${upi}`,
  mr: upi => `\nUPI ने भरा: ${upi}`,
};

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function people(lang: ReminderLang, name: string, toParent: boolean) {
  switch (lang) {
    case "en": return toParent
      ? { greet: "Dear Parent", poss: `${name}'s`, thanksName: "" }
      : { greet: `Hi ${name}`, poss: "your", thanksName: ` ${name}` };
    case "hi": return toParent
      ? { greet: "नमस्ते", poss: `${name} की`, thanksName: "" }
      : { greet: `नमस्ते ${name} जी`, poss: "आपकी", thanksName: ` ${name} जी` };
    case "hinglish": return toParent
      ? { greet: "Namaste", poss: `${name} ki`, thanksName: "" }
      : { greet: `Namaste ${name} ji`, poss: "aapki", thanksName: ` ${name} ji` };
    case "mr": return toParent
      ? { greet: "नमस्कार", poss: `${name} ची`, thanksName: "" }
      : { greet: `नमस्कार ${name}`, poss: "तुमची", thanksName: ` ${name}` };
  }
}

const NAME_PLACEHOLDER: Record<ReminderLang, string> = { en: "[Name]", hinglish: "[Name]", hi: "[नाम]", mr: "[नाव]" };

export function buildReminder(input: ReminderInput): string {
  const lang = input.lang;
  const kind = input.kind;
  const toParent = kind === "coaching" && input.toParent;
  const name = input.name.trim() || NAME_PLACEHOLDER[lang];
  const upi = input.upi.trim();
  const ctx: Ctx = {
    ...people(lang, name, toParent),
    fee: FEE[lang][kind],
    amt: formatAmount(input.amount, lang),
    date: formatDueDate(input.dueISO, lang),
    biz: input.business.trim() || sampleBusiness[kind],
    upi: upi && input.stage !== "thanks" ? UPI_LINE[lang](upi) : "",
    cont: CONT[lang][kind],
    cons: CONS[lang][kind],
  };
  return TEMPLATES[lang][input.stage](ctx);
}
