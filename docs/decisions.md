# MemberBook decision log

Claude runs MemberBook's product and business decisions (Pravin, 4 Dec 2026). Every decision that changes what we build, sell, charge or send gets one line here. The Monday review checks each line whose check date has passed and adds the outcome.

Format: `date | decision | why | measure | check on | outcome`

## Decision rules

- **Claude decides alone:** what to build and in what order, copy and SEO pages, free tools, pricing experiments for new signups, cold email inside the 20-a-day cap from support@memberbook.in, small UI changes (checked on phone screenshots, shown to Pravin in the Monday report).
- **Merging PRs:** Claude merges any PR without asking, including UI changes (Pravin, 4 Dec 2026). UI changes still get Claude's own phone-screenshot check, and the screenshots go in the Monday report.
- **Ask Pravin first:** spending money (total budget cap ₹500), logins, OTPs and terms, hard-to-undo Meta/WhatsApp steps, big new user flows, price rises for existing customers, anything sent to a real customer outside the approved channels.
- **Never:** paid ads, asking Pravin to call or message anyone, email from a personal Gmail, plain-text email to owners, claims on public pages the product can't back up.

## Goals to 15 Jan 2027

| Metric | 4 Dec 2026 | Target 15 Jan |
| --- | --- | --- |
| Paying businesses | 0 | 3 |
| Google clicks per week | 57 | 150 |
| Real signups in last 28 days | 3 | 12 |
| New signups loading members on day one | low | 50% |

## Log

2026-12-04 | Six-week plan: priorities are (1) smooth Absolute Fit trial end on 13 Dec, (2) day-one setup emails for empty accounts, (3) SEO: retitle revenue calculator and tuition reminder guide, then 2 library/coaching pages or tools a week, (4) front desk demo emails to coaching centres | first revenue; signups leave empty; SEO is the only channel growing | targets above | 2026-12-15, 2027-01-05, 2027-01-15 |
2026-12-04 | Not doing for now: ads, calls, Shopify, clinics, own-number WhatsApp until Meta app review passes | budget cap, no founder outreach, focus | n/a | 2027-01-15 |
2026-12-04 | Front desk demo emails: correction, all 14 were already sent on 1-2 Dec (Pravin OK then); 0 replies so far. Next: one follow-up to the 14 around 8 Dec, matching the cold-email rule of one follow-up | the first email alone rarely gets a reply | replies, bot taps (front_desk_leads), /try visits | 2027-01-05 (keep or drop) |
2026-12-04 | Small UI changes merged after Claude's own phone-screenshot check, shown in the Monday report (Pravin OK); big new flows still go to Pravin first | speed | n/a | n/a |
2026-12-04 | Judge city pages and free tools on Search Console data | they are too new to judge before then | impressions, clicks, position per page | 2026-12-15 |
2026-12-04 | Gym calculator now shows profit after costs and is retitled "Gym Profit Calculator"; tuition guide retitled to "How to ask for tuition fees politely" (PR #120) | top queries ask for profit and polite wording; pages rank ~8 with almost no clicks | clicks and CTR per page in Search Console | 2026-12-18 |
2026-12-04 | Trial-end email now shows what the trial did: reminders sent and members who paid after one (PR #121). First real send: Absolute Fit on 10 Dec | owners pay for results they have seen | Absolute Fit pays by 13-15 Dec | 2026-12-15 |
2026-12-04 | Day-one setup emails: already covered (welcome email at signup with WhatsApp/upload links, due-dates email after upload, one follow-up after 5 days from the daily run). No new build now. Gap noted: emailed register photos are not loaded, because inbound email keeps only attachment names | only ~3 real signups a month, so traffic matters more than another email | share of signups loading members on day one | 2026-12-15 |
2026-12-04 | Claude merges any PR without asking Pravin, UI included (Pravin: "feel free to merge prs") | speed | n/a | n/a |
2026-12-04 | Lapse emails: day after a plan/trial runs out unpaid, and 7 days later, with members owing now (PR #122) | silent pause lost the owner; first case Absolute Fit 14 Dec if unpaid | lapsed owners who pay within 14 days | 2026-12-29 |
2026-12-04 | Autopilot loop: daily health watch + journey robot on the live site + one fix a day with auto-revert (docs/autopilot.md); error log for 5xx and browser errors | Pravin asked for a system that improves itself from logs and real journeys; owners leave silently (org 51) | robot passes daily; stuck-owner issues fall; first real fix shipped by the loop | 2026-12-18 |
2026-12-04 | Razorpay for MemberBook's own plan billing ON HOLD until at least 2 businesses pay; plan bills stay UPI + manual check (Pravin) | not worth the KYC effort before revenue | paying businesses count | every Monday report: when it reaches 2, ask Pravin to start Razorpay KYC (steps ready) |
2026-12-05 | Autopilot: health watch leaves out team-owned businesses (Pravin's Gmail and +aliases, memberbook.in); orgs 43-45 were showing as stuck real owners. Judged, no code fix: 131026 failures are owners' numbers not on WhatsApp; the 6 subrequest failures were 30 Nov, fixed by PR #95; org 50/51 names-only lists handled by PR #117 and the due-dates email; org 48 upload failed on logo photos (owner's file) | first autopilot run was red mostly on our own test data | stuck-owner issues reflect only real signups | 2026-12-12 |
2026-12-07 | Weekly review: no check dates passed yet. Numbers: 0 paying (target 3), Google 47 clicks in the 6 days to 5 Dec (40 the week before; target 150/wk), 3 real signups in 28 days (target 12), 0 of 3 loaded members with phones and due dates on day one (target 50%), 0 replies to cold email or front desk emails | weekly cadence | as listed | 2026-12-14 |
2026-12-07 | This week: (1) Absolute Fit trial end: daily run checks the 10 Dec renewal bill, trial-results email and WhatsApp notice went out, then the 13-15 Dec payment; (2) front desk: one follow-up to the 14 demo emails ~8 Dec (front desk thread); (3) SEO loop Thursday: 2 library/coaching pages or tools | first revenue is Absolute Fit; front desk needs a second touch; SEO is the only channel growing | Absolute Fit pays; front desk replies; clicks/week | 2026-12-14 |
2026-12-07 | SEO 4-week check (Search Console, 9 Nov to 6 Dec): 147 Google clicks vs 97 (brand 73 vs 67; non-brand ~74 vs ~30); /guides brought 40 clicks. Low CTR on the tuition reminder guide (1,293 impr / 3 clicks), calculator (2,194 / 13) and gym income post (430 / 0). No new retitle: all three were already retitled 1-4 Dec (PRs #120 and earlier), so most of this window predates them. Judge them on 18 Dec as planned | avoid changing titles again before Google has shown the new ones | clicks and CTR per page | 2026-12-18 |
2026-12-08 | Front desk: one follow-up email built (PR #137); test copy to support@ checked; sending to the 14 leads on 9 Dec 08:23 IST, before the cold-email run so it stays inside 20/day. 0 replies and 0 clicks from the first email | one follow-up is the cold-email rule | replies, bot taps, /try visits | 2027-01-05 (keep or drop) |
2026-12-08 | Fee register guide gets a free printable PDF + Excel register (PR #138) | ~60 impressions/90d at position 3-11, 0 clicks; the "format" title gave nothing to download | clicks to the guide, downloads (cta download_monthly-fee-register-format_*) | 2026-12-29 |
2026-12-08 | Next SEO candidate: coaching fee receipt queries (~120 impressions/90d, position 9-10, 0 clicks) go to the receipt generator; left for the Thursday SEO loop | biggest coaching cluster with no clicks | clicks | 2026-12-10 |
2026-12-09 | Sent the one front desk follow-up to all 14 coaching leads at 08:23 IST (14/14 ok, inside the 20-a-day cap) | last nudge before judging the channel | replies or /try clicks | 2027-01-05 | pending
2026-12-09 | Google readers to signups (PR below): sticky "Start free" bar on phone for guides, blog posts and tools after ~700px of scrolling (dismissible, hidden when logged in); "Receipt downloaded" next-step card on the coaching receipt generator; calculator CTA now "See who owes you, free"; onboarding pre-fills business type (and institute name) from the page they came from | 28d: Google brought 102 visitors and 3 signups; guide/tool readers view one page and leave (pageViews ≈ visitors), the only CTAs sat at the top and bottom of 5,000px pages | signups with signup_landing on /guides, /blog, /tools; GA4 primary_cta_click sticky_start_free, receipt_after_download | 2026-12-23 |
2026-12-09 | Retitled blog "gym owner income" (432 impr, pos ~4, 0 clicks in 28d: the old title gave the ₹ answer away) and the fee reminder templates guide to target "fees reminder message / fees due message" (381 impr, pos 11, 0 clicks) | snippet answered the query or missed the searched words | CTR and clicks per page in Search Console | 2026-12-23 |
2026-12-09 | Not retitling the calculator or tuition reminder guide again yet: changed 4 Dec, judge on 18 Dec as logged | let Google show the new titles first | n/a | 2026-12-18 |
