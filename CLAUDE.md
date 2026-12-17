# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

MemberBook is a multi-tenant SaaS application for managing memberships, subscriptions, and payments — targeting gyms, libraries, and tuition centers. Built as a Nuxt 4 full-stack app deployed to Cloudflare Workers.

## Development Workflow

Work directly with Claude for all development tasks (features, bug fixes, UI changes, etc.). Claude will:

- Read existing code before making changes
- Plan implementations before writing code
- Iterate based on errors and feedback
- Follow established project patterns

**Optional agents for specific reviews:**

- **code-reviewer** — Use before merging PRs: "Review this PR before merge"
- **security-auditor** — Use for periodic audits: "Audit all API routes for security"
- **data-migrator** — Use for importing member data from external sources

## Commands

- `npm run dev` — Start development server
- `npm run build` — Production build
- `npm run preview` — Preview production build locally
- `npx eslint .` — Lint the project
- `npx drizzle-kit generate` — Generate DB migration from schema changes
- `npx drizzle-kit migrate` — Apply migrations locally

## Scripts

- `node scripts/add-staff.mjs <email> <org-id>` — Add a user as staff to an org (remote D1)
  - `--role owner` to add as owner instead of staff
  - `--local` to run against local D1

## Tech Stack

- **Framework:** Nuxt 4.3 (Vue 3.5, Vue Router 4)
- **Styling:** Tailwind CSS 4 via Vite plugin
- **Database:** Drizzle ORM with Cloudflare D1 (SQLite)
- **Auth:** nuxt-auth-utils (session-based + Google OAuth)
- **Deployment:** cloudflare Workers edge deployment
- **Linting:** ESLint with @nuxt/eslint preset

## Architecture

### Multi-Tenancy Model

All data is scoped to an organization (`orgId`). Users belong to organizations via `orgMemberships` with roles: `owner` or `staff`. The `useOrg()` composable on the frontend and `requireOrgAccess(event)` on the server enforce org context throughout.

### Authentication

Two auth methods: email/password and Google OAuth. Session management via `nuxt-auth-utils`. Server-side helpers in `server/utils/auth.ts` (`requireAuth`, `findUserByEmail`, `findUserByGoogleId`).

### Server API Pattern

All org-scoped API routes live under `server/api/orgs/[orgId]/` and use `requireOrgAccess(event)` to validate the user has membership in the org. This returns `{ userId, orgId, role }`. Owner-only routes additionally call `requireOwner(access)`.

Resources: members, payments, plans, inquiries, staff — all nested under the org.

### Frontend Routing & Middleware

- **`auth`** middleware — requires login, redirects to `/login`
- **`guest`** middleware — redirects logged-in users to `/dashboard`
- **`org-required`** middleware — requires auth + active org, redirects to `/onboarding`

Dashboard pages use the `dashboard` layout (sidebar on desktop, bottom nav on mobile). Public pages use `default` layout.

### Database Schema

Defined in `server/db/schema.ts` using Drizzle ORM. Monetary amounts (price, amount) are stored in **paise** (integer, 1/100 of INR). Migrations go in `server/db/migrations/sqlite/`.

Key tables: `users`, `organizations`, `orgMemberships`, `subscriptionPlans`, `members`, `memberSubscriptions`, `payments`, `inquiries`.

### Reusable Components

UI primitives in `app/components/`: `AppButton`, `AppInput`, `AppSelect`, `AppCard`, `AppModal`, `AppBadge`, `AppEmptyState`, `AppSearchBar`, `AppStatCard`. Use these instead of raw HTML elements for consistency.

### Key Composables

- `useOrg()` — current org state, `loadOrgs()`, `setOrg()`, `clearOrg()`, computed `orgId`
- `useApi()` — typed `$fetch` wrapper with Content-Type header
- `useFormatCurrency()` — currency formatting
- `useWhatsApp()` — WhatsApp messaging integration

### Design System - Text Colors

**IMPORTANT:** Use accessible text colors that meet WCAG AA/AAA standards (7:1 contrast ratio on white backgrounds):

- **Primary text:** `text-slate-800` — Dark, high contrast (14:1 ratio) — Use for headings, member names, important content
- **Secondary text:** `text-slate-600` — Medium contrast (7.1:1 ratio) — Use for descriptions, metadata, phone numbers, dates
- **Labels:** `text-slate-700` — Strong contrast (10.7:1 ratio) — Use for form labels, card titles, subheadings
- **Disabled/muted:** `text-slate-500` — Lower contrast (4.6:1 ratio) — Use sparingly, only for truly de-emphasized content
- **Placeholders:** `placeholder-slate-500` — Use for input placeholders
- **Icons (empty states):** `text-slate-400` — Use for decorative icons only

**Never use:**

- `text-slate-300` or `text-slate-400` for readable text (fails WCAG AA)
- `text-slate-500` for important information (barely passes AA, fails AAA)

## Public pages: only promise what ships

Every public page (home, /gym /library /tuition, /features, /member-management-software, guides, blog, city pages, tools, llms.txt, JSON-LD) must match the product as it is today:

- No invented customers, counts, ratings, reviews, testimonials, "most popular" or "industry average" figures. Illustrations must say they are illustrations.
- A title that says template, format, download, PDF or generator must give the visitor something to copy, download or use on that page.
- Prices and trial length come from `shared/utils/plans.ts`. Reminders are English only; there is no Android/iOS app, no offline mode, no book lending, no clinics.
- Before saying a feature exists, find it in the code. Before linking a CTA with `?param=`, make sure the target page reads it.
- Run `node scripts/check-claims.mjs` (seconds, no install) before pushing any copy change, and `node scripts/check-site.mjs` to crawl the live site for broken links, downloads, assets and JSON-LD. Both also run in `.github/workflows/site-checks.yml`. When a claim becomes true, update the script; when a false claim is found, add it to `FALSE_CLAIMS` there.

## Autopilot (self-improving loop)

Every morning the daily owner run executes `node scripts/autopilot/run.mjs`: the health watch (`GET /api/admin/health-watch`, `server/utils/health-watch.ts`: funnel of real signups and ranked stuck points, uploads, reminder failures, errors) plus the journey robot (`scripts/autopilot/journey.mjs`: signs up on the live site on a phone as `robot-…@robot.memberbook.invalid`, business "Robot Test …", walks onboarding → names-only list → Home → import with dates → Fees due → other pages, then deletes itself via `POST /api/admin/robot/cleanup`). Server 5xx and browser errors from real people land in `app_errors`. On a red/amber day Claude fixes one problem with a PR, merges, re-runs after deploy and reverts if it got worse. Rules: `docs/autopilot.md`. When you change onboarding, Home or Fees due copy/selectors, run the robot (`--keep` to inspect, clean up after) and update it.

## Environment Variables

Required in `.env`:

- `NUXT_SESSION_PASSWORD` — session secret (min 32 chars)
- `NUXT_OAUTH_GOOGLE_CLIENT_ID` — Google OAuth client ID
- `NUXT_OAUTH_GOOGLE_CLIENT_SECRET` — Google OAuth client secret

Optional support channels (defaults in `nuxt.config.ts`, used by `useSupport()`):

- `NUXT_PUBLIC_SUPPORT_WHATSAPP_NUMBER` — WhatsApp number for the in-app help button (with country code, digits only)
- `NUXT_PUBLIC_SUPPORT_WHATSAPP_LIVE` — set to `true` once the support number is connected to the Cloud API; until then every "message us on WhatsApp" link is hidden and "Send us your register" goes to sign-up
- `NUXT_PUBLIC_SUPPORT_EMAIL` — support email shown on the help page (default support@memberbook.in, forwarded to Gmail by Cloudflare Email Routing; hidden when empty)
- `NUXT_PUBLIC_SUPPORT_HOURS` — support hours text, e.g. "Mon to Sat, 10 AM to 7 PM IST"

## Onboarding: quick-add, Ask us, setup-help follow-up

Sign-up step 2 asks one tap "What should MemberBook do first?" (`organizations.onboarding_goal`: reminders, who_owes, register, looking; `shared/utils/onboarding-goal.ts`), then lands on `/dashboard/quick-add` (`server/utils/quick-add.ts`): 3 members with WhatsApp number, plan (or a typed fee, which makes a "Monthly"/"3 months"/... plan) and next due date (due date → period via `periodForDueDate()` in `server/utils/data-load.ts`, same rule as AI loading). Members loaded with names only show there with empty boxes to fill. An owner with nobody added yet first sees the reminder for a made-up member ("Rahul", their cheapest plan or a typical fee, due today; `sampleReminderPreview()`, `server/utils/sample-reminder.ts`) and can send it to their own WhatsApp before typing anything; its Pay now opens a signed sample pay page (`/pay/sample<orgId>x<hmac>`) that takes no money and logs nothing. Visitors who looked at a membership/admission form page (`app/plugins/form-interest.client.ts`, `cameForAForm()`) land on `/dashboard/joining-form?new=1` instead, with a "Send this link to your members" card. After saving, the owner sees the exact `fee_reminder_v2` text a member gets with its pay link, and can send that sample to their own WhatsApp (`sent_by = 'sample'`, 3 a day). The old upload step stays at `/onboarding/wizard/upload` and the "Send register photo" link. "Ask us" (`app/components/AskUs.vue`, in the dashboard layout instead of the WhatsApp help button) saves the question in the owner's support@ email thread with Message-ID `app:<orgId>:...` (`server/utils/ask-us.ts`), so the inbox AI answers it with `context.account` (`accountSnapshot()`), the answer shows in the app and is emailed. WhatsApp chats from owners get the same snapshot as `businesses[].setup`. `onboarding:nudge` (on the `*/10` cron, 09:00-21:00 IST, one a run) sends the approved `owner_setup_help` template once to owners who ticked setup help, 2-48 h after sign-up, with fewer than 5 members ready and no message to us yet (`server/utils/setup-help.ts`); the middle line says what they wanted and where their setup stands. Plan: claude.ai artifact 7fwoiJyce3mzNx28bbKXBB.

## Fee collection (Collections page)

`/dashboard/collections` lists overdue and due-soon payments (`server/utils/collections.ts`). Reminders carry a public pay link `/pay/<token>` that opens the member's UPI app to pay the owner's UPI ID directly. Tap-to-send works today; automatic sending via Meta WhatsApp Cloud API is off until `NUXT_WHATSAPP_CLOUD_ENABLED=true` plus its secrets are set (see `docs/whatsapp-cloud-api-setup.md`). Daily job: `server/tasks/reminders/daily.ts`, cron in `wrangler.jsonc`. Workers Free allows 50 fetches per invocation, so it sends at most 30; `reminders:continue` (on the `*/10` cron, 09:00-21:00 IST) sends the rest, 25 per run (`server/utils/reminder-run.ts`). Owners set the schedule on `/dashboard/reminders` (organizations `reminder_start_day` -2/0/1 days from the day the fee is due, default 0 = on the day, a renewal being due the day after its period ends; `reminder_max_count` 1-5, default 3; `reminder_gap_days` 2-7, default 3), can pause all reminders (`reminders_paused_until`, a date or 9999-12-31) and stop them for one member (`members.reminders_stopped_at`); `reminder_days_before` now only sets how far ahead Collections lists renewals. One fee reminder per member per day; a send that failed on our side (no WhatsApp error code) is retried after an hour, WhatsApp rejections wait the usual 3 days. The free trial stops at its allowance; paid months keep sending and extras are billed on the 1st. A payment recorded without a subscription is linked to the member's oldest open balance that fits (`findOpenSubscriptionForPayment`). Owners see their own reminders on `/dashboard/reminders` (allowance used, money paid after a reminder (payment dated on or after the reminder day, entered within 7 days), delivery ticks, member replies with a Reply link to their own WhatsApp; `server/utils/owner-reminders.ts`), and a member's reply to a MemberBook-number reminder emails the owner (at most once per member per 6 hours). Thank-you receipts (org `thank_you_receipts`, template `payment_receipt_v2` with the PDF, Autopilot/Pro only, counts toward the allowance) are switched on in Fees due settings, on `/dashboard/reminders`, or with one tap from `ReceiptWhatsAppNudge` (dashboard layout), which pages show via `useReceiptNudge().show(paymentId, name)` after recording a payment; record-payment endpoints return `paymentId` for it. A member tapping "I have paid" on a pay link emails the owner once per link (`emailOwnerAboutPaidClaim`); open claims show at the top of Home and Fees due (`PaidClaimsCard`: Confirm paid, or Not received which clears the claim so reminders resume) and as a "Says paid, confirm" filter on `/dashboard/reminders`. A link stays `open` when the owner renews or records payment from the member page or Payments, so anything counting open links or claims must use `payLinkStillOwedSql()`. A member's "latest" period is the one with the latest end date, not the highest id. What members do on a pay link (opened it, UPI app opened by itself on Android, tapped pay, copied the UPI ID, "I have paid") is logged in `pay_link_events` from the page's browser script (link previews never count; signed-in team members of that business and `mb_internal` browsers are skipped; `server/utils/pay-link-events.ts`, tracked since 5 Dec 2026) and shows per reminder on `/dashboard/reminders` (plus a read → opened → UPI app → paid card) and the admin reminder card. Each reminder's text is stored in `reminder_logs.body`; admins see every reminder (text, delivery status, replies, payment after) on `/admin/businesses/<id>` (`server/utils/reminder-history.ts`). After its sends it auto-starts the 14-day free reminder trial for businesses with 5+ real members and a UPI ID (no UPI: one email asking for it), and emails the owner how to switch off (`server/utils/reminder-trials.ts`, exclusions in `AUTO_TRIAL_EXCLUDED_ORGS`). Businesses that ever had the add-on are never auto-started.

## Plans (Free, Autopilot, Pro)

Owners pick one of three plans on `/dashboard/billing` (nav "MemberBook plan"; `/dashboard/add-ons` redirects there). Catalog in `shared/utils/plans.ts`, logic in `server/utils/plans.ts` (`getOrgPlan`, `choosePlan`). Free ₹0; Autopilot ₹199/mo (500 reminders, birthday/miss-you); Pro ₹499/mo (1,500 reminders, website, review reply drafts, WhatsApp assistant; own number coming soon). Yearly = 10× monthly. Paid plans are prepaid rows in `org_add_ons` (Autopilot = `auto_reminders`, Pro = `pro`, `billing_cycle` monthly/yearly) with a 14-day trial once per plan, bills in `add_on_bills` paid by UPI to `NUXT_BILLING_UPI_ID` and verified by hand on `/admin/services`. Three days before a paid period or trial ends, `addons:billing` creates the renewal bill and emails the owner a branded pay notice (`server/utils/renewal-notices.ts`). Switching plan carries paid days over at the new price. `isAddOnActive()` gives Pro features (website, reviews, own_number) to Pro businesses; free tools (business page, poster, check-in, online payments) keep a one-tap switch on their own page. Add-ons with `ready: false` are feature-flagged: admins can switch one on for a single business from `/admin/services`. Websites, website changes and review replies/summaries go into `service_requests`, worked by a Claude scheduled task (`docs/service-delivery.md`, `scripts/services.mjs`); website drafts need admin approval, then the owner publishes. Sites are served script-free at `/s/<slug>` (and `<slug>.memberbook.in` once wildcard DNS is set). Self check-in: public `/checkin/<token>`.

## On-demand AI runs

The two AI scheduled tasks on claude.ai (load owner uploads, deliver add-on services) have no schedule. The app starts them through their API triggers the moment work is queued (`server/utils/ai-runs.ts`, `wakeAiRunSoon`), and an hourly zero-token Worker task (`ai:wake`, on the shared `*/10` cron, acting at minutes 40-49 only, since the Workers Free plan caps the account at 5 crons) re-fires a queue at most every 3 hours if work is still waiting and releases claims older than 2 hours. Needs the secrets `NUXT_AI_RUNS_UPLOADS_TOKEN` and `NUXT_AI_RUNS_SERVICES_TOKEN` (trigger IDs default in `nuxt.config.ts`); without them nothing fires.

## WhatsApp auto-reply

AI answers messages to the MemberBook WhatsApp number (`docs/whatsapp-auto-reply.md`). The webhook fires the add-on delivery task, which works the inbox first through `/api/admin/inbox-agent/*`; what the AI says lives in `server/utils/inbox-agent-playbook.ts`, the safety rules in `server/utils/inbox-agent.ts`. Money disputes and complaints go to Pravin by email. Switch it off or take over a chat on `/admin/inbox`.

## WhatsApp AI front desk (coaching centres and libraries)

Per-business bots on MemberBook's number answer enquiries only from a fact sheet, reached by a wa.me link carrying `(ref CODE)` (`server/utils/front-desk-bot.ts`, prompt and checks in `shared/utils/front-desk.ts`, Workers AI binding `AI`). Bots are built from public websites (`scripts/front-desk-build.mjs`) and must pass the verifier (`scripts/front-desk-eval.mjs`, cases in `tests/front-desk/`) before their demo page `/try/<code>` or any email goes out. See `docs/front-desk.md`.

Owners get their own bot ("WhatsApp assistant", Pro feature `front_desk`) on `/dashboard/assistant` (`server/utils/org-front-desk.ts`, API `server/api/orgs/[orgId]/assistant/`): one bot per org (`front_desk_bots.org_id`, unique), types coaching/library/gym/studio/business. Its fact sheet is rebuilt on every reply from the org's name, active plans (fees), owner WhatsApp, address and UPI plus the owner's own `owner_facts`. It answers only while `status = live` and the Pro plan/trial is active. Each lead becomes an `inquiries` row (note "From your WhatsApp assistant.", wanted visit time from `visit_time`) and the owner is emailed at most once per lead per 6 hours. "Try it" on the page is capped at 40 questions a day (`tool_events` tool `assistant`).

## WhatsApp

- Pravin's WhatsApp number: **9137849812** (+91 91378 49812)
- Use this number for sending/receiving all WhatsApp messages (outreach, customer communication, etc.)

## Git

- Do not use claude as the commit author
- Always commit and push directly to `master`. Do not create feature branches.

## Cold email outreach

Outreach to gyms, libraries and coaching centres goes out from support@memberbook.in through Resend (`server/utils/outreach.ts`), never from anyone's personal Gmail. Leads (only publicly listed emails) are added with `POST /api/admin/outreach/leads`; the task `outreach:send` (on the `*/10` cron, 12 per run between 09:00 and 12:00 IST, because Workers Free allows 50 subrequests per invocation) sends follow-ups then new leads up to 20 a day, one follow-up after 5 days, then stops. Unsubscribe page: `/unsubscribe/<token>` (plus one-click List-Unsubscribe). Needs the secret `NUXT_RESEND_API_KEY`; nothing sends until `NUXT_OUTREACH_ENABLED=true` (wrangler.jsonc vars). `POST /api/admin/outreach/test` sends a sample to support@ even while it's off. Mark replies with `POST /api/admin/outreach/leads/<id>` `{status:"replied"}`.

## Email auto-reply (support@)

Email Routing sends support@memberbook.in to the Worker (`server/plugins/inbound-email.ts`, `cloudflare:email` hook). It forwards a copy to `NUXT_INBOX_ALERT_EMAIL` first, then `server/utils/email-inbox.ts` saves real emails (bounces, auto-replies, lists, no-reply and our own addresses are skipped) as one thread per sender, marks cold-email leads replied/unsubscribed, and wakes the same AI run as WhatsApp. The AI answers via `/api/admin/inbox-agent/email/<id>/*` (playbook section "Answering email"); replies go out from support@ through Resend with In-Reply-To/References. Admin view: `/admin/inbox` Email tab. End-to-end test: `POST /api/admin/inbox/email/test` (sends from e2e-test@memberbook.in).

## AI review helper (Google reviews)

The review poster QR (`/r/<token>`, free `review_poster` add-on) now opens `/review/<token>` unless the owner switched it off (`organizations.review_helper` JSON, null = on; `shared/utils/review-helper.ts`). The customer taps what they liked (owner's own chips first, then type defaults), optional note, picks English/Hinglish/Hindi; Workers AI (`REVIEW_HELPER_MODEL`, ~5 neurons a call, `server/utils/review-helper-ai.ts`) writes 3 drafts, checked (no stars, links, "best in city", right script) with template fallback; they edit one, "Copy and open Google" copies it and opens the owner's Google link. Google rules: suggestions only, never auto-posted, everyone gets the same page (no happy-only gate) and "Go to Google" to write their own is always shown. Limits 12/h per IP, 150/day per business. Funnel in `tool_events` tool `review_helper` (write, copy, google, own); `?preview=1` (owner's "See what customers see") counts nothing.

## Gym membership form (free tool + online joining form)

`/guides/gym-membership-form-format` offers the blank form (`public/templates/gym-membership-form{,-hindi}.{pdf,docx}`). `/tools/gym-membership-form` makes a custom one (name, logo, plans, rules, English or English + Hindi; `app/components/MembershipFormSheet.vue`, PDF via html-to-image + jsPDF and Word via `docx` in `app/utils/membership-form-export.ts`; settings in `shared/utils/membership-form.ts`). "Use this form online" saves the draft in localStorage, signup prefills onboarding and lands on `/dashboard/joining-form`, which offers to copy the sections, rules and plans. Members fill `/join/<token>` (public, rate limited); each form is a `join_requests` row the owner adds as a member (`createMember()` in `server/utils/member-create.ts`, shared with Add member) or declines; owners are emailed (at most once per 30 min). No WhatsApp consent tick = reminders stopped for that member. Usage (downloads, "use online" taps, forms made/filled/added) goes to `tool_events` and shows on `/admin/analytics`.

## Online payments (owner's own Razorpay)

Free add-on `online_payments` (`/dashboard/add-ons/online-payments`). The owner pastes their own Razorpay Key ID/Secret (checked with Razorpay, stored AES-GCM encrypted via `encryptSecret`, never returned to the browser; `publicOrg()` strips them from org responses). Pay links then show "Pay now": `POST /api/pay/<token>/online` makes a Razorpay Payment Link (reference_id `<token>.<suffix>`), Razorpay redirects to `/api/pay/<token>/online-return` (signature checked, amount re-read from Razorpay), and the optional per-business webhook `/api/webhooks/razorpay/<orgId>` (`payment_link.paid`, secret we generate) covers closed pages. Both call `settleCollection()` (`server/utils/settle-collection.ts`, shared with Collections "mark paid"); `payments.external_ref` makes each Razorpay payment record once.

## Daily reels (Instagram + YouTube)

A daily scheduled task makes one faceless Hindi-voice, English-caption video for owners with `scripts/reels/` (README there; `check-episode.mjs` is the honesty check) and posts it: Instagram through the Instagram API (`server/utils/instagram.ts`, token in `app_settings`, video served from R2 at `/social-media/<name>`, `scripts/reels/post-instagram.mjs`), YouTube Shorts through Buffer's API (`server/utils/buffer.ts`, encrypted key in `app_settings`, `scripts/reels/post-youtube.mjs`), so no browser is needed. Tracked links `memberbook.in/ig/<page>` and `/yt/<page>` (`server/utils/social-link.ts`). Never LinkedIn.
