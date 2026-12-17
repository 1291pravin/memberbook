/**
 * Features and plan rows, keyed as they are stored in org_add_ons.
 *
 * The owner no longer browses these as an "add-ons menu": they pick a plan
 * (shared/utils/plans.ts) on /dashboard/billing. `auto_reminders` holds the
 * Autopilot plan, `pro` holds the Pro plan, website / reviews / own_number /
 * front_desk come with Pro, and the free ones (business page, poster,
 * check-in, online payments) are part of every plan with a one-tap switch.
 *
 * `ready: false` add-ons show as "coming soon" with a "tell me when it's
 * ready" button. An admin can still switch one on for a single business
 * (org_add_ons.admin_enabled) to test it before it opens to everyone, which is
 * how every add-on is feature-flagged.
 *
 * Prices are in paise a month. Every paid add-on starts with a free month.
 */
export type AddOnKey =
  | "website"
  | "reviews"
  | "review_poster"
  | "business_page"
  | "online_payments"
  | "self_check_in"
  | "auto_reminders"
  | "pro"
  | "own_number"
  | "front_desk"
  | "diet_plans"
  | "telecaller";

export interface AddOnDef {
  key: AddOnKey;
  name: string;
  /** One line under the name. */
  tagline: string;
  /** What the owner gets, as short points. */
  points: string[];
  price: number;
  /**
   * Paid upfront, no free month: switching on creates a bill straight away and
   * the add-on only works once the admin verifies the UPI payment, then for
   * PREPAID_DAYS per payment. Used where we pay a cost per use (Meta per message).
   */
  prepaid?: boolean;
  /**
   * Prepaid add-ons only: free days the first time it's switched on (never
   * again after). Billing then works as prepaid: a renewal bill shows a few
   * days before the trial ends, and it pauses if that isn't paid.
   */
  trialDays?: number;
  ready: boolean;
  /** Why it isn't ready yet, for the admin. */
  waitingOn?: string;
  /** Business types it makes sense for; empty = all. */
  forTypes?: string[];
  /** Page in the app where the owner uses it, once switched on. */
  page?: string;
  /**
   * Not listed on the Add-ons page: it's a core feature the owner switches on
   * where they use it (automatic reminders live in Fees due > Settings).
   */
  notInMenu?: boolean;
}

export const FREE_TRIAL_DAYS = 30;

/** Days of service one prepaid payment buys. */
export const PREPAID_DAYS = 30;

/** A renewal bill for a prepaid add-on appears this many days before it runs out. */
export const PREPAID_RENEW_DAYS_BEFORE = 3;

/**
 * WhatsApp reminders a business can send each month (IST calendar month) from
 * MemberBook's number with the auto_reminders add-on. Meta charges us about
 * ₹0.14 per utility message with GST, so 500 costs us about ₹70 of the ₹199.
 * Past the limit, paid businesses keep sending and pay EXTRA_REMINDER_PRICE per
 * extra message on a bill for that month (the free trial still stops at the
 * limit). Reminders from the business's own number don't count (Meta bills them directly). The add-on is prepaid after a short free
 * trial (REMINDER_TRIAL_DAYS), because Meta bills us from the first message.
 */
export const INCLUDED_REMINDERS = 500;

/** Paise per reminder over INCLUDED_REMINDERS in a month: Meta's ~₹0.115 + 18% GST, plus a little. */
export const EXTRA_REMINDER_PRICE = 20;

/**
 * Free days of automatic reminders the first time a business switches them on.
 * Owners won't prepay for something they haven't seen work; 14 days costs us at
 * most a few rupees of Meta fees and shows them members paying from the links.
 */
export const REMINDER_TRIAL_DAYS = 14;


export const ADD_ONS: AddOnDef[] = [
  {
    key: "website",
    name: "Your own website",
    tagline: "A website made for your business, with your photos, plans and prices.",
    points: [
      "Built for you from your details and photos",
      "Members can add it to their phone like an app",
      "Enquiries from the site come straight into MemberBook",
      "Tell us any change and we'll make it",
    ],
    price: 0, // part of the Pro plan
    ready: true,
    page: "/dashboard/add-ons/website",
  },
  {
    key: "reviews",
    name: "Google review replies",
    tagline: "Replies written for your Google reviews, and a monthly summary of what members say.",
    points: [
      "Paste a review, get a polite reply to post",
      "Monthly summary: what members love and what to fix",
      "Free review poster for your front desk included",
    ],
    price: 0, // part of the Pro plan
    ready: true,
    page: "/dashboard/add-ons/reviews",
  },
  {
    key: "review_poster",
    name: "Google review poster",
    tagline: "A QR poster for your front desk. Members scan it and review you on Google in 30 seconds.",
    points: [
      "Print-ready A4 poster with your business name",
      "AI helps people put what they liked into words, in English, Hinglish or Hindi",
      "See how many people scanned it each month",
      "Send it to a print shop on WhatsApp in one tap",
    ],
    price: 0,
    ready: true,
    page: "/dashboard/add-ons/review-poster",
  },
  {
    key: "business_page",
    name: "Free business page",
    tagline: "A simple page for your business with your plans, prices and an enquiry form. Free, made in one tap.",
    points: [
      "Your plans and prices, phone, WhatsApp and address",
      "Enquiries from the page come straight into MemberBook",
      "Share the link on WhatsApp, Instagram and Google",
    ],
    price: 0,
    ready: true,
    page: "/dashboard/add-ons/business-page",
  },
  {
    key: "online_payments",
    name: "Payments that confirm themselves",
    tagline: "Connect your own Razorpay. When a member pays from a reminder, MemberBook marks them paid and renews them on its own.",
    points: [
      "UPI, card or net banking from the same pay link",
      "No screenshots to check, no \"I have paid\" to confirm",
      "Money goes to your Razorpay account. We take no cut",
    ],
    price: 0,
    ready: true,
    page: "/dashboard/add-ons/online-payments",
  },
  {
    key: "self_check_in",
    name: "Member self check-in",
    tagline: "A QR poster at your door. Members scan it to check in.",
    points: [
      "No staff needed at the desk",
      "Members see their streak, so they keep coming",
      "See who has stopped coming before they quit",
    ],
    price: 0,
    ready: true,
    page: "/dashboard/add-ons/check-in",
  },
  {
    key: "auto_reminders",
    name: "Autopilot plan",
    tagline: "We send fee reminders on WhatsApp every morning, so you don't have to.",
    points: [
      "Sent from the MemberBook WhatsApp number with your business name",
      "Each reminder has a pay link to your UPI ID",
      `${INCLUDED_REMINDERS} reminders a month included, then 20 paise per extra message`,
      `First ${REMINDER_TRIAL_DAYS} days free, then paid upfront each month`,
    ],
    price: 19900,
    prepaid: true,
    trialDays: REMINDER_TRIAL_DAYS,
    ready: true,
    page: "/dashboard/collections",
    notInMenu: true,
  },
  {
    key: "pro",
    name: "Pro plan",
    tagline: "Autopilot, plus your website and Google review replies.",
    points: [
      "1,500 automatic reminders a month",
      "A ready-made website for your business",
      "Reply drafts for your Google reviews",
    ],
    price: 49900,
    prepaid: true,
    trialDays: REMINDER_TRIAL_DAYS,
    ready: true,
    page: "/dashboard/billing",
    notInMenu: true,
  },
  {
    key: "own_number",
    name: "Reminders from your own WhatsApp",
    tagline: "The same automatic reminders, sent from your own WhatsApp Business number.",
    points: [
      "Members see your number, not ours",
      "Keep using the WhatsApp Business app as usual",
      "Connect in two minutes with your Facebook login",
      "WhatsApp bills your business directly for each message (about 14 paise), so you add a card in Meta once",
    ],
    price: 0, // part of the Pro plan
    ready: false,
    waitingOn: "Meta Tech Provider app review (embedded signup is built; switch on per business to test)",
    page: "/dashboard/add-ons/whatsapp",
  },
  {
    key: "front_desk",
    name: "WhatsApp assistant",
    tagline: "Answers enquiries on WhatsApp day and night, from your plans and the facts you give it.",
    points: [
      "Replies to new enquiries in seconds, in English or Hindi",
      "Asks people who want to visit when they'd like to come, for you to confirm",
      "Passes anything it doesn't know to you, and saves every chat in Enquiries",
    ],
    price: 0, // part of the Pro plan
    ready: true,
    page: "/dashboard/assistant",
  },
  {
    key: "diet_plans",
    name: "Diet and workout plans",
    tagline: "Personal diet and workout plans for your members, sent on WhatsApp.",
    points: [
      "Members share their goal and weight with their consent",
      "Plans updated every month",
      "Offer it as a premium to your members",
    ],
    price: 49900,
    ready: false,
    waitingOn: "WhatsApp sending, member consent flow",
    forTypes: ["gym"],
  },
  {
    key: "telecaller",
    name: "AI phone calls",
    tagline: "A friendly AI voice calls members who haven't paid or haven't come in.",
    points: ["Reminder calls in Hindi or English", "You get a summary of every call"],
    price: 0,
    ready: false,
    waitingOn: "Later: voice provider and calling rules",
  },
];

export const ADD_ON_KEYS = ADD_ONS.map(a => a.key);

export function getAddOn(key: string): AddOnDef | undefined {
  return ADD_ONS.find(a => a.key === key);
}

export function addOnsForType(type: string | null | undefined) {
  return ADD_ONS.filter(a => !a.forTypes?.length || (type && a.forTypes.includes(type)));
}

/** Details the owner confirms for their website. All optional except the name. */
export interface WebsiteDetails {
  businessName?: string;
  tagline?: string;
  about?: string;
  address?: string;
  area?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  hours?: string;
  googleMapsUrl?: string;
  instagram?: string;
  facilities?: string;
  trainers?: string;
  offers?: string;
  colours?: string;
  notes?: string;
  /** "I already have a website": we don't build one, just record it. */
  existingWebsite?: string;
}

export const WEBSITE_DETAIL_KEYS: (keyof WebsiteDetails)[] = [
  "businessName", "tagline", "about", "address", "area", "phone", "whatsapp", "email", "hours",
  "googleMapsUrl", "instagram", "facilities", "trainers", "offers", "colours", "notes", "existingWebsite",
];

export const SERVICE_REQUEST_TYPES = ["website_build", "website_change", "review_reply", "review_summary"] as const;
export type ServiceRequestType = typeof SERVICE_REQUEST_TYPES[number];
