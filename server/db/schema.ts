import { sqliteTable, text, integer, uniqueIndex, index, primaryKey } from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash"),
  googleId: text("google_id"),
  sessionVersion: integer("session_version").notNull().default(0),
  lastSeenAt: text("last_seen_at"),
  // Signup attribution (see server/utils/site-analytics.ts)
  visitorId: text("visitor_id"),
  signupSource: text("signup_source"),
  signupMedium: text("signup_medium"),
  signupCampaign: text("signup_campaign"),
  signupLanding: text("signup_landing"),
  signupCountry: text("signup_country"),
  signupRegion: text("signup_region"),
  signupCity: text("signup_city"),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
}, (table) => ({
  googleIdIdx: index("users_google_id_idx").on(table.googleId),
}));

export const organizations = sqliteTable("organizations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  type: text("type").notNull(), // gym, library, tuition, other
  currency: text("currency").notNull().default("INR"),
  ownerWhatsapp: text("owner_whatsapp"),
  setupHelpConsentAt: text("setup_help_consent_at"),
  setupHelpHandledAt: text("setup_help_handled_at"),
  gracePeriodDays: integer("grace_period_days").notNull().default(0),
  demoDataIds: text("demo_data_ids"), // JSON blob of seeded record IDs, null = no demo data
  upiId: text("upi_id"), // owner's UPI ID; reminders include a pay link to it
  upiPayeeName: text("upi_payee_name"), // name shown in the UPI app, defaults to the org name
  autoRemindersEnabled: integer("auto_reminders_enabled", { mode: "boolean" }).notNull().default(false),
  reminderDaysBefore: integer("reminder_days_before").notNull().default(3), // how far ahead Collections lists renewals
  // Automatic fee reminder schedule (owner's choice on /dashboard/reminders):
  // first one this many days after the day the fee is due (-2, 0 or 1), up to
  // reminderMaxCount in all, reminderGapDays apart.
  reminderStartDay: integer("reminder_start_day").notNull().default(0),
  reminderMaxCount: integer("reminder_max_count").notNull().default(3),
  reminderGapDays: integer("reminder_gap_days").notNull().default(3),
  remindersPausedUntil: text("reminders_paused_until"), // IST date reminders resume; "9999-12-31" = until resumed
  // Send a WhatsApp thank-you with the PDF receipt when a payment is recorded (counts toward the reminder allowance)
  thankYouReceipts: integer("thank_you_receipts", { mode: "boolean" }).notNull().default(false),
  // Part of automatic reminders (MemberBook's number): a birthday wish on the member's birthday,
  // and a "we miss you" note to paid-up members who stopped checking in (needs check-ins)
  birthdayWishes: integer("birthday_wishes", { mode: "boolean" }).notNull().default(true),
  missYouMessages: integer("miss_you_messages", { mode: "boolean" }).notNull().default(true),
  // GST: when a GSTIN is set, receipts become tax invoices (prices include GST at gstRate %)
  gstin: text("gstin"),
  gstRate: integer("gst_rate").notNull().default(18),
  gstAddress: text("gst_address"), // business address printed on tax invoices
  // Owner's own Razorpay account: members pay online and the payment confirms itself. Secrets are AES-GCM encrypted.
  razorpayKeyId: text("razorpay_key_id"),
  razorpayKeySecretEnc: text("razorpay_key_secret_enc"),
  razorpayWebhookSecretEnc: text("razorpay_webhook_secret_enc"),
  razorpayConnectedAt: text("razorpay_connected_at"),
  dueDateNudgeAt: text("due_date_nudge_at"), // the one "add due dates" email after an upload (owner-emails.ts)
  checkInToken: text("check_in_token"), // public self check-in link /checkin/<token>, null = not set up
  googleReviewUrl: text("google_review_url"), // owner's Google "write a review" link, for the review poster
  reviewToken: text("review_token"), // public short link /r/<token> that counts scans and goes to googleReviewUrl
  reviewHelper: text("review_helper"), // JSON ReviewHelperSettings (shared/utils/review-helper.ts); null = AI review helper on
  joinFormToken: text("join_form_token"), // public online joining form /join/<token>, null = not set up
  joinFormSettings: text("join_form_settings"), // JSON OnlineFormSettings (shared/utils/membership-form.ts)
  // What the owner wants first, picked at sign-up (shared/utils/onboarding-goal.ts): reminders, who_owes, register, looking
  onboardingGoal: text("onboarding_goal"),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
});

export const orgMemberships = sqliteTable("org_memberships", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull().references(() => users.id),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  role: text("role").notNull().default("staff"), // owner, staff
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
}, (table) => ({
  userOrgUnique: uniqueIndex("org_memberships_user_org_unique").on(table.userId, table.orgId),
  orgIdx: index("org_memberships_org_idx").on(table.orgId),
}));

export const subscriptionPlans = sqliteTable("subscription_plans", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  name: text("name").notNull(),
  price: integer("price").notNull(), // in paise
  durationType: text("duration_type").notNull(), // daily, weekly, monthly, yearly
  durationValue: integer("duration_value").notNull(),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
}, (table) => ({
  orgIdx: index("subscription_plans_org_idx").on(table.orgId),
}));

export const members = sqliteTable("members", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  name: text("name").notNull(),
  phone: text("phone"),
  email: text("email"),
  gender: text("gender"), // "male", "female", null
  status: text("status").notNull().default("active"), // active, inactive
  notes: text("notes"),
  fatherName: text("father_name"),
  address: text("address"),
  batch: text("batch"),
  photoKey: text("photo_key"), // R2/blob pathname of the member's photo, null = no photo
  birthDate: text("birth_date"), // YYYY-MM-DD, for birthday wishes; null = not known
  portalToken: text("portal_token"), // public member page /m/<token>, made the first time it's shared
  remindersStoppedAt: text("reminders_stopped_at"), // owner stopped automatic fee reminders for this member
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
}, (table) => ({
  orgCreatedIdx: index("members_org_created_idx").on(table.orgId, table.createdAt),
}));

export const memberSubscriptions = sqliteTable("member_subscriptions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  memberId: integer("member_id").notNull().references(() => members.id),
  planId: integer("plan_id").notNull().references(() => subscriptionPlans.id),
  startDate: text("start_date").notNull(),
  endDate: text("end_date").notNull(),
  amount: integer("amount").notNull(), // in paise
  status: text("status").notNull().default("active"), // active, expired, cancelled
  autoRenew: integer("auto_renew", { mode: "boolean" }).notNull().default(true),
  paymentStatus: text("payment_status").notNull().default("unpaid"), // unpaid, partial, paid
  // Paused (frozen) membership: endDate was pushed out by the pause length
  pauseStart: text("pause_start"), // YYYY-MM-DD
  pauseEnd: text("pause_end"), // YYYY-MM-DD, last paused day
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
}, (table) => ({
  orgMemberIdx: index("member_subscriptions_org_member_idx").on(table.orgId, table.memberId),
  orgEndDateIdx: index("member_subscriptions_org_end_date_idx").on(table.orgId, table.endDate),
  memberIdx: index("member_subscriptions_member_idx").on(table.memberId),
}));

/** Instalment plan for a subscription: the fee is due in parts on these dates. */
export const subscriptionInstalments = sqliteTable("subscription_instalments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  subscriptionId: integer("subscription_id").notNull().references(() => memberSubscriptions.id),
  dueDate: text("due_date").notNull(), // YYYY-MM-DD
  amount: integer("amount").notNull(), // in paise
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
}, table => ({
  subIdx: index("subscription_instalments_sub_idx").on(table.orgId, table.subscriptionId),
}));

export const payments = sqliteTable("payments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  memberId: integer("member_id").notNull().references(() => members.id),
  subscriptionId: integer("subscription_id").references(() => memberSubscriptions.id),
  amount: integer("amount").notNull(), // in paise
  method: text("method").notNull().default("cash"), // cash, upi, card, bank_transfer
  date: text("date").notNull(),
  notes: text("notes"),
  receiptNo: integer("receipt_no"), // per-business receipt number, given the first time a receipt is made
  receiptToken: text("receipt_token"), // public PDF link /receipt/<token>
  externalRef: text("external_ref"), // e.g. "razorpay:pay_XXXX", so an online payment is recorded once
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
}, (table) => ({
  orgDateIdx: index("payments_org_date_idx").on(table.orgId, table.date),
  receiptTokenUnique: uniqueIndex("payments_receipt_token_unique").on(table.receiptToken),
  subscriptionIdx: index("payments_subscription_idx").on(table.subscriptionId),
  memberIdx: index("payments_member_idx").on(table.memberId),
  externalRefUnique: uniqueIndex("payments_external_ref_unique").on(table.externalRef),
}));

// Fee collection (Collections page): public pay links and the reminders sent.
export const paymentLinks = sqliteTable("payment_links", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  memberId: integer("member_id").notNull().references(() => members.id),
  subscriptionId: integer("subscription_id").notNull().references(() => memberSubscriptions.id),
  kind: text("kind").notNull(), // due (unpaid balance), renewal (next period)
  amount: integer("amount").notNull(), // in paise
  token: text("token").notNull(),
  status: text("status").notNull().default("open"), // open, paid
  claimedAt: text("claimed_at"), // member tapped "I have paid"
  paidAt: text("paid_at"),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
  updatedAt: text("updated_at").notNull().$defaultFn(() => new Date().toISOString()),
}, (table) => ({
  tokenUnique: uniqueIndex("payment_links_token_unique").on(table.token),
  subscriptionKindUnique: uniqueIndex("payment_links_subscription_kind_unique").on(table.subscriptionId, table.kind),
  orgIdx: index("payment_links_org_idx").on(table.orgId),
}));

// What a member did on their pay link: open (page opened), upi_auto (Android opened
// the UPI app by itself), upi_tap (tapped a pay button; detail = app), upi_copy
// (copied the UPI ID), online_tap (Razorpay "Pay now"), claim ("I have paid").
export const payLinkEvents = sqliteTable("pay_link_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  linkId: integer("link_id").notNull().references(() => paymentLinks.id),
  type: text("type").notNull(),
  detail: text("detail"),
  device: text("device"), // android, ios, other
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
}, (table) => ({
  linkIdx: index("pay_link_events_link_idx").on(table.linkId, table.createdAt),
  orgIdx: index("pay_link_events_org_idx").on(table.orgId, table.createdAt),
}));

export const reminderLogs = sqliteTable("reminder_logs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  memberId: integer("member_id").notNull().references(() => members.id),
  subscriptionId: integer("subscription_id").notNull().references(() => memberSubscriptions.id),
  kind: text("kind").notNull(), // due, renewal, receipt (thank-you with the PDF receipt), birthday, miss_you
  channel: text("channel").notNull(), // whatsapp_link (tap-to-send), whatsapp_api (Cloud API)
  status: text("status").notNull(), // opened, sent, delivered, read, failed
  amount: integer("amount").notNull(), // in paise
  providerMessageId: text("provider_message_id"),
  error: text("error"),
  sentBy: integer("sent_by").references(() => users.id), // null = automatic
  // whatsapp_api only: memberbook (shared number, Meta bills us, counts toward the
  // monthly allowance) or own (the business's own number, Meta bills them)
  via: text("via"),
  // The message text as sent (template filled in). NULL on rows from before 0038.
  body: text("body"),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
}, (table) => ({
  orgSubscriptionIdx: index("reminder_logs_org_subscription_idx").on(table.orgId, table.subscriptionId),
  orgCreatedIdx: index("reminder_logs_org_created_idx").on(table.orgId, table.createdAt),
  providerMessageIdx: index("reminder_logs_provider_message_idx").on(table.providerMessageId),
}));

// WhatsApp Cloud API inbox: messages to and from MemberBook's business number
// (support chats from owners, replies from members to reminders).
export const whatsappMessages = sqliteTable("whatsapp_messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  waMessageId: text("wa_message_id"), // Meta's message id (wamid...)
  direction: text("direction").notNull(), // in, out
  phone: text("phone").notNull(), // the other party, digits with country code
  contactName: text("contact_name"),
  type: text("type").notNull(), // text, image, button, ...
  body: text("body").notNull(),
  status: text("status").notNull(), // received, sent, delivered, read, failed
  error: text("error"),
  readAt: text("read_at"), // when an admin opened an inbound message
  media: text("media"), // JSON { mediaId, key, name, type, size } for photos/files people send
  // out / note rows: admin, ai or system (NULL on old rows = admin). direction "note" is
  // a log line shown in the inbox (e.g. "AI handed this to Pravin: refund"), never sent.
  sentBy: text("sent_by"),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
}, (table) => ({
  waMessageIdUnique: uniqueIndex("whatsapp_messages_wa_id_unique").on(table.waMessageId),
  phoneIdx: index("whatsapp_messages_phone_idx").on(table.phone, table.createdAt),
}));

// One row per WhatsApp contact for AI auto-replies (server/utils/inbox-agent.ts).
export const whatsappConversations = sqliteTable("whatsapp_conversations", {
  phone: text("phone").primaryKey(),
  mode: text("mode").notNull().default("auto"), // auto = AI answers, human = Pravin answers
  handoffReason: text("handoff_reason"),
  handoffAt: text("handoff_at"),
  orgId: integer("org_id").references(() => organizations.id), // business set up for this contact
  notes: text("notes"), // the AI's running notes about this contact
  claimedAt: text("claimed_at"), // an AI run is answering this chat
  alertedAt: text("alerted_at"), // emailed the admin that a message went unanswered
  updatedAt: text("updated_at").notNull().$defaultFn(() => new Date().toISOString()),
});

// Emails to support@memberbook.in, answered by the AI like WhatsApp (server/utils/email-inbox.ts).
export const emailThreads = sqliteTable("email_threads", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  address: text("address").notNull().unique(), // sender, lowercased
  name: text("name"),
  subject: text("subject"), // latest subject they used
  mode: text("mode").notNull().default("auto"), // auto = AI answers, human = Pravin answers
  handoffReason: text("handoff_reason"),
  handoffAt: text("handoff_at"),
  notes: text("notes"),
  claimedAt: text("claimed_at"),
  alertedAt: text("alerted_at"),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
  updatedAt: text("updated_at").notNull().$defaultFn(() => new Date().toISOString()),
});

export const emailMessages = sqliteTable("email_messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  threadId: integer("thread_id").notNull().references(() => emailThreads.id),
  direction: text("direction").notNull(), // in, out, note
  messageId: text("message_id"), // RFC 5322 Message-ID, with <>
  referencesHeader: text("references_header"),
  subject: text("subject"),
  body: text("body").notNull(),
  attachments: text("attachments"), // JSON [{ name, type, size }] (not stored)
  status: text("status").notNull(), // received, sent, failed, note
  error: text("error"),
  sentBy: text("sent_by"), // out/note: ai, admin, system
  readAt: text("read_at"),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
}, (table) => ({
  threadIdx: index("email_messages_thread_idx").on(table.threadId, table.id),
  messageIdIdx: index("email_messages_message_id_idx").on(table.messageId),
}));

export const appSettings = sqliteTable("app_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: text("updated_at").notNull().$defaultFn(() => new Date().toISOString()),
});

// Phones that get admin inbox alerts (Web Push, server/utils/web-push.ts).
export const pushSubscriptions = sqliteTable("push_subscriptions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  device: text("device"),
  lastSentAt: text("last_sent_at"),
  lastError: text("last_error"),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
});

export const inquiries = sqliteTable("inquiries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  name: text("name").notNull(),
  phone: text("phone"),
  email: text("email"),
  interest: text("interest"),
  followUpDate: text("follow_up_date"),
  status: text("status").notNull().default("new"), // new, contacted, converted, lost
  notes: text("notes"),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
}, (table) => ({
  orgIdx: index("inquiries_org_idx").on(table.orgId),
}));

export const librarySeats = sqliteTable("library_seats", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  seatNumber: text("seat_number").notNull(),
  seatLabel: text("seat_label"),
  timePreference: text("time_preference"), // "day", "evening", "flexible", "all-day"
  genderPreference: text("gender_preference"), // "male", "female", "any"
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  displayOrder: integer("display_order").notNull(),
  notes: text("notes"),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
}, (table) => ({
  orgIdx: index("library_seats_org_idx").on(table.orgId),
}));

export const seatBatches = sqliteTable("seat_batches", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  name: text("name").notNull(),
  startTime: text("start_time"), // "09:00" optional, for display
  endTime: text("end_time"), // "12:00" optional
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  displayOrder: integer("display_order").notNull().default(0),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
}, (table) => ({
  orgNameUnique: uniqueIndex("seat_batches_org_name_unique").on(table.orgId, table.name),
}));

export const memberSeatAssignments = sqliteTable("member_seat_assignments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  memberId: integer("member_id").notNull().references(() => members.id),
  seatId: integer("seat_id").notNull().references(() => librarySeats.id),
  batchId: integer("batch_id").references(() => seatBatches.id),
  assignedAt: text("assigned_at").notNull().$defaultFn(() => new Date().toISOString()),
  assignedBy: integer("assigned_by").notNull().references(() => users.id),
  notes: text("notes"),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
}, (table) => ({
  memberOrgBatchUnique: uniqueIndex("member_seat_assignments_member_org_batch_unique")
    .on(table.memberId, table.orgId, table.batchId),
}));

export const checkIns = sqliteTable("check_ins", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  memberId: integer("member_id").notNull().references(() => members.id),
  checkedInBy: integer("checked_in_by").notNull().references(() => users.id),
  checkedInAt: text("checked_in_at").notNull().$defaultFn(() => new Date().toISOString()),
  checkedOutAt: text("checked_out_at"),
  checkedOutBy: integer("checked_out_by").references(() => users.id),
  durationMinutes: integer("duration_minutes"),
  autoCheckedOut: integer("auto_checked_out", { mode: "boolean" }).notNull().default(false),
  subscriptionStatus: text("subscription_status").notNull(), // active, expired, inactive, none
  seatId: integer("seat_id").references(() => librarySeats.id),
  seatNumber: text("seat_number"), // Denormalized for history
  batchId: integer("batch_id").references(() => seatBatches.id),
  batchName: text("batch_name"), // Denormalized for history
  notes: text("notes"),
  source: text("source").notNull().default("staff"), // staff, self (member scanned the QR at the door)
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
}, (table) => ({
  orgCheckedInIdx: index("check_ins_org_checked_in_idx").on(table.orgId, table.checkedInAt),
  memberIdx: index("check_ins_member_idx").on(table.memberId),
}));

export const orgInvites = sqliteTable("org_invites", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orgId: integer("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  invitedByUserId: integer("invited_by_user_id").notNull().references(() => users.id),
  token: text("token").notNull().unique(),
  role: text("role").notNull().default("staff"), // staff, or owner for a business we set up for its owner
  status: text("status").notNull().default("pending"), // pending, accepted, expired, revoked
  expiresAt: text("expires_at").notNull(),
  acceptedByUserId: integer("accepted_by_user_id").references(() => users.id),
  acceptedAt: text("accepted_at"),
  revokedByUserId: integer("revoked_by_user_id").references(() => users.id),
  revokedAt: text("revoked_at"),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
  updatedAt: text("updated_at").notNull().$defaultFn(() => new Date().toISOString()),
});

// Data an owner sends us once (files and/or pasted text) for the AI loading routine.
export const dataUploads = sqliteTable("data_uploads", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  uploadedBy: integer("uploaded_by").references(() => users.id), // null = added by admin
  source: text("source").notNull().default("owner"), // owner, admin
  files: text("files").notNull().default("[]"), // JSON: [{ key, name, type, size }]
  text: text("text"), // pasted list
  note: text("note"), // anything the owner wants us to know
  status: text("status").notNull().default("pending"), // pending, processing, done, failed
  result: text("result"), // JSON: { plansCreated, membersLoaded, skipped: [{ name, reason }] }
  message: text("message"), // shown to the owner, e.g. why it failed
  claimedAt: text("claimed_at"),
  processedAt: text("processed_at"),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
}, table => ({
  statusIdx: index("data_uploads_status_idx").on(table.status, table.createdAt),
  orgIdx: index("data_uploads_org_idx").on(table.orgId, table.createdAt),
}));

export const expenseCategories = sqliteTable("expense_categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  name: text("name").notNull(),
  description: text("description"),
  color: text("color").notNull().default("slate"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  isSystem: integer("is_system", { mode: "boolean" }).notNull().default(false),
  displayOrder: integer("display_order").notNull().default(0),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
}, (table) => ({
  orgNameUnique: uniqueIndex("expense_categories_org_name_unique").on(table.orgId, table.name),
}));

export const expenses = sqliteTable("expenses", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  categoryId: integer("category_id").notNull().references(() => expenseCategories.id),
  amount: integer("amount").notNull(), // in paise
  date: text("date").notNull(), // YYYY-MM-DD
  paymentMethod: text("payment_method").notNull().default("cash"), // cash, upi, card, bank_transfer
  vendorName: text("vendor_name"),
  description: text("description").notNull(),
  notes: text("notes"),
  isRecurring: integer("is_recurring", { mode: "boolean" }).notNull().default(false),
  recurringFrequency: text("recurring_frequency"),
  createdBy: integer("created_by").notNull().references(() => users.id),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
}, (table) => ({
  orgDateIdx: index("expenses_org_date_idx").on(table.orgId, table.date),
}));

export const onboardingProgress = sqliteTable("onboarding_progress", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orgId: integer("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  orgSetupCompleted: integer("org_setup_completed", { mode: "boolean" }).notNull().default(true),
  staffOnboardingCompleted: integer("staff_onboarding_completed", { mode: "boolean" }).notNull().default(false),
  plansSetupCompleted: integer("plans_setup_completed", { mode: "boolean" }).notNull().default(false),
  businessSetupCompleted: integer("business_setup_completed", { mode: "boolean" }).notNull().default(false),
  dashboardTourCompleted: integer("dashboard_tour_completed", { mode: "boolean" }).notNull().default(false),
  completedAt: text("completed_at"),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
  updatedAt: text("updated_at").notNull().$defaultFn(() => new Date().toISOString()),
}, (table) => ({
  orgIdUnique: uniqueIndex("onboarding_progress_org_unique").on(table.orgId),
}));

export const contactSubmissions = sqliteTable("contact_submissions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  email: text("email").notNull(),
  businessName: text("business_name").notNull(),
  message: text("message").notNull(),
  status: text("status").notNull().default("new"), // new, contacted, resolved
  sourcePage: text("source_page"),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
});

export const adminAuditLogs = sqliteTable("admin_audit_logs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  action: text("action").notNull(),
  targetUserId: integer("target_user_id").references(() => users.id),
  targetOrgId: integer("target_org_id").references(() => organizations.id),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  metadata: text("metadata"),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
});

// Admin CRM: where each business stands with us and when to follow up.
export const adminOrgCrm = sqliteTable("admin_org_crm", {
  orgId: integer("org_id").primaryKey().references(() => organizations.id),
  stage: text("stage"), // null = not set; see ADMIN_STAGES in server/utils/business-health.ts
  followUpOn: text("follow_up_on"), // YYYY-MM-DD (IST), null = no follow-up planned
  followUpReason: text("follow_up_reason"),
  updatedAt: text("updated_at").notNull().$defaultFn(() => new Date().toISOString()),
}, table => ({
  followUpIdx: index("admin_org_crm_follow_up_idx").on(table.followUpOn),
}));

// Free-text notes the admin keeps about a business (calls, promises, context).
export const adminOrgNotes = sqliteTable("admin_org_notes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  body: text("body").notNull(),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
}, table => ({
  orgIdx: index("admin_org_notes_org_idx").on(table.orgId, table.createdAt),
}));

export const authRateLimits = sqliteTable("auth_rate_limits", {
  key: text("key").primaryKey(),
  windowStart: integer("window_start").notNull(),
  count: integer("count").notNull().default(0),
});

// One row per user, org and IST day the user opened the app (return-visit tracking).
export const userActivityDays = sqliteTable("user_activity_days", {
  userId: integer("user_id").notNull().references(() => users.id),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  day: text("day").notNull(), // YYYY-MM-DD in IST
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
}, (table) => ({
  pk: primaryKey({ columns: [table.userId, table.orgId, table.day] }),
  orgDayIdx: index("user_activity_days_org_idx").on(table.orgId, table.day),
}));

// One row per page view on the public site (first-party analytics, no IP or user agent stored).
export const siteVisits = sqliteTable("site_visits", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  visitorId: text("visitor_id").notNull(),
  day: text("day").notNull(), // YYYY-MM-DD in IST
  path: text("path").notNull(),
  isLanding: integer("is_landing", { mode: "boolean" }).notNull().default(false),
  source: text("source"), // e.g. Google, WhatsApp, Instagram, Direct
  medium: text("medium"), // search, social, referral, paid, direct, email
  campaign: text("campaign"),
  referrerHost: text("referrer_host"),
  country: text("country"),
  region: text("region"),
  city: text("city"),
  device: text("device"), // mobile, tablet, desktop
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
}, (table) => ({
  dayIdx: index("site_visits_day_idx").on(table.day),
  visitorIdx: index("site_visits_visitor_idx").on(table.visitorId, table.createdAt),
}));

// A filled online joining form (/join/<token>), waiting for the owner to add the person as a member.
export const joinRequests = sqliteTable("join_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  email: text("email"),
  gender: text("gender"),
  birthDate: text("birth_date"),
  address: text("address"),
  planId: integer("plan_id"), // the plan they picked (the owner can change it when adding)
  startDate: text("start_date"),
  goal: text("goal"),
  health: text("health"), // comma-separated HealthKey list, "" = none ticked, null = section off
  healthNote: text("health_note"),
  emergencyName: text("emergency_name"),
  emergencyRelation: text("emergency_relation"),
  emergencyPhone: text("emergency_phone"),
  whatsappConsent: integer("whatsapp_consent", { mode: "boolean" }).notNull().default(false),
  rulesAcceptedAt: text("rules_accepted_at"),
  answers: text("answers"), // JSON [{ q, a }] for the owner's own questions
  photoKey: text("photo_key"),
  status: text("status").notNull().default("pending"), // pending, added, declined
  memberId: integer("member_id"),
  handledAt: text("handled_at"),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
}, table => ({
  orgStatusIdx: index("join_requests_org_status_idx").on(table.orgId, table.status, table.createdAt),
}));

// Uses of the free tools and online-form milestones, counted on /admin/analytics. No personal data.
export const toolEvents = sqliteTable("tool_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  tool: text("tool").notNull(), // membership_form
  action: text("action").notNull(), // pdf, word, print, blank_pdf, blank_word, use_online, form_link_made, form_filled, form_member_added
  visitorId: text("visitor_id"),
  orgId: integer("org_id"),
  day: text("day").notNull(), // YYYY-MM-DD IST
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
}, table => ({
  toolDayIdx: index("tool_events_tool_day_idx").on(table.tool, table.day),
}));

// One row per scan of a business's review poster QR (or tap on its /r/ link).
export const reviewLinkScans = sqliteTable("review_link_scans", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  source: text("source").notNull().default("qr"), // qr (poster), wa (WhatsApp message link)
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
}, table => ({
  orgCreatedIdx: index("review_link_scans_org_created_idx").on(table.orgId, table.createdAt),
}));

// Add-on services a business has switched on. Also the per-business feature
// flag: admin_enabled lets one business use an add-on before it opens to all.
export const orgAddOns = sqliteTable("org_add_ons", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  addOn: text("add_on").notNull(), // see ADD_ONS in shared/utils/add-ons.ts
  status: text("status").notNull().default("off"), // off, active, notify (asked to hear when it's ready)
  adminEnabled: integer("admin_enabled", { mode: "boolean" }).notNull().default(false),
  price: integer("price").notNull().default(0), // paise per billing period, locked when started
  billingCycle: text("billing_cycle").notNull().default("monthly"), // plans: monthly or yearly (prepaid period length)
  trialEndsOn: text("trial_ends_on"), // YYYY-MM-DD (IST), billing starts the day after
  paidUntil: text("paid_until"), // prepaid add-ons: YYYY-MM-DD (IST) paid through, set when the admin verifies payment
  startedAt: text("started_at"),
  notifyRequestedAt: text("notify_requested_at"),
  cancelledAt: text("cancelled_at"),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
  updatedAt: text("updated_at").notNull().$defaultFn(() => new Date().toISOString()),
}, table => ({
  orgAddOnUnique: uniqueIndex("org_add_ons_org_add_on_unique").on(table.orgId, table.addOn),
}));

// Work for the hourly delivery routine: website builds and changes, review
// reply drafts and review summaries.
export const serviceRequests = sqliteTable("service_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  type: text("type").notNull(), // website_build, website_change, review_reply, review_summary
  // new -> working -> needs_review (websites: admin checks) -> ready (owner can publish) -> done
  // or failed / cancelled
  status: text("status").notNull().default("new"),
  input: text("input").notNull().default("{}"), // JSON: what the owner asked for
  result: text("result"), // JSON: { text } for reviews, { summary } for websites
  adminNote: text("admin_note"), // admin's change request when sending a draft back
  message: text("message"), // shown to the owner (why it failed, what changed)
  requestedBy: integer("requested_by").references(() => users.id),
  claimedAt: text("claimed_at"),
  deliveredAt: text("delivered_at"),
  reviewedAt: text("reviewed_at"),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
  updatedAt: text("updated_at").notNull().$defaultFn(() => new Date().toISOString()),
}, table => ({
  statusIdx: index("service_requests_status_idx").on(table.status, table.createdAt),
  orgIdx: index("service_requests_org_idx").on(table.orgId, table.createdAt),
}));

// The website we build for a business, served at /s/<slug>.
export const orgWebsites = sqliteTable("org_websites", {
  orgId: integer("org_id").primaryKey().references(() => organizations.id),
  slug: text("slug").notNull(),
  status: text("status").notNull().default("draft"), // draft, live, off
  details: text("details").notNull().default("{}"), // JSON: WebsiteDetails the owner confirmed
  files: text("files").notNull().default("[]"), // JSON: [{ key, name, type, size, kind: logo|photo }]
  draftHtml: text("draft_html"),
  draftApprovedAt: text("draft_approved_at"), // admin checked the draft
  liveHtml: text("live_html"),
  publishedAt: text("published_at"),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
  updatedAt: text("updated_at").notNull().$defaultFn(() => new Date().toISOString()),
}, table => ({
  slugUnique: uniqueIndex("org_websites_slug_unique").on(table.slug),
}));

// Monthly bill for paid add-ons once their free month ends. Paid to
// MemberBook's UPI ID; the admin verifies the UPI reference by hand.
export const addOnBills = sqliteTable("add_on_bills", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  period: text("period").notNull(), // YYYY-MM
  amount: integer("amount").notNull(), // paise
  items: text("items").notNull().default("[]"), // JSON: [{ addOn, name, amount }]
  status: text("status").notNull().default("due"), // due, claimed (owner entered a UPI ref), paid, waived
  upiRef: text("upi_ref"),
  claimedAt: text("claimed_at"),
  paidAt: text("paid_at"),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
  updatedAt: text("updated_at").notNull().$defaultFn(() => new Date().toISOString()),
}, table => ({
  orgPeriodUnique: uniqueIndex("add_on_bills_org_period_unique").on(table.orgId, table.period),
  statusIdx: index("add_on_bills_status_idx").on(table.status),
}));

// A business's own WhatsApp Business account, connected through Meta's
// embedded signup ("Connect with WhatsApp"). When connected and its reminder
// template is approved, automatic reminders go out from the business's own
// number instead of MemberBook's. The access token is encrypted at rest
// (server/utils/whatsapp-own.ts).
export const orgWhatsappAccounts = sqliteTable("org_whatsapp_accounts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orgId: integer("org_id").notNull().references(() => organizations.id),
  wabaId: text("waba_id").notNull(),
  phoneNumberId: text("phone_number_id").notNull(),
  displayPhoneNumber: text("display_phone_number"),
  verifiedName: text("verified_name"),
  // true = the number stays on the WhatsApp Business app too (coexistence)
  businessApp: integer("business_app", { mode: "boolean" }).notNull().default(false),
  accessTokenEnc: text("access_token_enc"), // AES-GCM, null once disconnected
  pinEnc: text("pin_enc"), // two-step verification PIN we set when registering a new number
  // true = MemberBook's own system user was given access to this account, so we
  // send with our permanent token (the signup token expires after 60 days)
  partnerAccess: integer("partner_access", { mode: "boolean" }).notNull().default(false),
  status: text("status").notNull().default("connected"), // connected, disconnected, error
  templateName: text("template_name").notNull().default("fee_reminder"),
  templateLanguage: text("template_language").notNull().default("en"),
  templateStatus: text("template_status"), // PENDING, APPROVED, REJECTED, ... (from Meta)
  lastError: text("last_error"),
  connectedBy: integer("connected_by").references(() => users.id),
  connectedAt: text("connected_at"),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
  updatedAt: text("updated_at").notNull().$defaultFn(() => new Date().toISOString()),
}, table => ({
  orgUnique: uniqueIndex("org_whatsapp_accounts_org_unique").on(table.orgId),
  phoneIdx: index("org_whatsapp_accounts_phone_idx").on(table.phoneNumberId),
  wabaIdx: index("org_whatsapp_accounts_waba_idx").on(table.wabaId),
}));

// A business that signed up from another business's referral link and loaded
// members; the referrer got REFERRAL_REWARD_DAYS of automatic reminders free.
export const referralRewards = sqliteTable("referral_rewards", {
  referredOrgId: integer("referred_org_id").primaryKey().references(() => organizations.id),
  referrerOrgId: integer("referrer_org_id").notNull().references(() => organizations.id),
  days: integer("days").notNull(),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
}, table => ({
  referrerIdx: index("referral_rewards_referrer_idx").on(table.referrerOrgId),
}));

// Cold email outreach (server/utils/outreach.ts). status: new, sent, followed_up,
// replied, unsubscribed, bounced, failed. token is the unsubscribe link key.
export const outreachLeads = sqliteTable("outreach_leads", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  email: text("email").notNull().unique(),
  businessName: text("business_name").notNull(),
  contactName: text("contact_name"),
  businessType: text("business_type"), // gym, library, coaching, other
  city: text("city"),
  sourceUrl: text("source_url"), // the public page the email was found on
  status: text("status").notNull().default("new"),
  token: text("token").notNull().unique(),
  sentAt: text("sent_at"),
  followedUpAt: text("followed_up_at"),
  clickedAt: text("clicked_at"), // first real click on an email link (?mb_lead=<id>)
  clickCount: integer("click_count").notNull().default(0),
  scannerHits: integer("scanner_hits").notNull().default(0), // link checks within 2 minutes of a send
  lastError: text("last_error"),
  notes: text("notes"),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
  updatedAt: text("updated_at").notNull().$defaultFn(() => new Date().toISOString()),
});

// WhatsApp AI front desk (server/utils/front-desk.ts): one bot per business,
// answering only from its fact sheet. A customer reaches a bot through a wa.me
// link whose prefilled text carries the bot's code.
export const frontDeskBots = sqliteTable("front_desk_bots", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(), // short code in the wa.me prefilled text, e.g. SPC7K2
  orgId: integer("org_id").references(() => organizations.id), // null = demo bot built from public info
  outreachLeadId: integer("outreach_lead_id").references(() => outreachLeads.id),
  businessName: text("business_name").notNull(),
  businessType: text("business_type").notNull(), // coaching, library, gym, studio, business
  ownerFacts: text("owner_facts"), // JSON [{topic, text}] the owner typed (org assistants); the sheet adds their plans to these
  city: text("city"),
  sheet: text("sheet").notNull(), // JSON FrontDeskFactSheet
  sourceUrls: text("source_urls"), // JSON string[] the facts were read from
  status: text("status").notNull().default("draft"), // draft, verified, failed, live, off
  verifyReport: text("verify_report"), // JSON summary of the last verifier run
  verifiedAt: text("verified_at"),
  samples: text("samples"), // JSON [{q, a}] verified example chats for the demo page and creative
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
  updatedAt: text("updated_at").notNull().$defaultFn(() => new Date().toISOString()),
});

// Which bot a WhatsApp contact is talking to right now.
export const frontDeskChats = sqliteTable("front_desk_chats", {
  phone: text("phone").primaryKey(),
  botId: integer("bot_id").notNull().references(() => frontDeskBots.id),
  startedAt: text("started_at").notNull(),
  lastAt: text("last_at").notNull(),
});

// Enquiries the front desk captured (one row per bot and phone).
export const frontDeskLeads = sqliteTable("front_desk_leads", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  botId: integer("bot_id").notNull().references(() => frontDeskBots.id),
  phone: text("phone").notNull(),
  whatsappName: text("whatsapp_name"),
  name: text("name"),
  forWhom: text("for_whom"),
  interest: text("interest"),
  wantsVisit: integer("wants_visit", { mode: "boolean" }).notNull().default(false),
  visitTime: text("visit_time"), // day and time they asked to visit, in their words; the business confirms
  inquiryId: integer("inquiry_id"), // the business's Enquiries row (assistants of a MemberBook business only)
  ownerEmailedAt: text("owner_emailed_at"), // last "new enquiry / needs you" email to the owner
  lastQuestion: text("last_question"),
  handoffReason: text("handoff_reason"), // last question the bot couldn't answer
  messages: integer("messages").notNull().default(0),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
  updatedAt: text("updated_at").notNull().$defaultFn(() => new Date().toISOString()),
}, (table) => ({
  botPhoneUnique: uniqueIndex("front_desk_leads_bot_phone_unique").on(table.botId, table.phone),
}));

// Errors seen by real people: server 5xx responses and browser errors in the app.
// Read by the daily health watch (server/utils/health-watch.ts). Kept 30 days.
// No IP, no request body; the path has ids replaced with ":id".
export const appErrors = sqliteTable("app_errors", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  source: text("source").notNull(), // server, client
  status: integer("status"), // HTTP status for server errors
  method: text("method"),
  path: text("path").notNull(),
  message: text("message").notNull(),
  detail: text("detail"), // first stack lines
  orgId: integer("org_id"), // no foreign key: robot clean-up and org deletes must not trip on it
  device: text("device"), // mobile, desktop
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
}, (table) => ({
  createdIdx: index("app_errors_created_idx").on(table.createdAt),
}));
