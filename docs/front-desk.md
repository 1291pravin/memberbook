# WhatsApp AI front desk (coaching centres and libraries)

An AI assistant that answers a business's WhatsApp enquiries (fees, batches or shifts, timings, admission, facilities) **only from its fact sheet**, hands over when it doesn't know, and saves every enquiry as a lead. Runs on MemberBook's number for demos; later on the business's own number.

## How a chat reaches a bot
Each bot has a 6-letter code. Its wa.me link (`frontDeskWaLink`) pre-fills `Hi <Business>! ... (ref CODE)`. The webhook (`server/api/webhooks/whatsapp.post.ts`) calls `routeToFrontDesk`: a message with a code pins that contact to the bot (`front_desk_chats`) for 24 hours from their last message; "stop" or "memberbook" leaves. Pinned contacts are skipped by MemberBook's own inbox AI.

## How a reply is made (`server/utils/front-desk-bot.ts`)
Workers AI (binding `AI`, model `FRONT_DESK_MODEL`, reasoning off) gets the prompt from `shared/utils/front-desk.ts` and returns JSON `{reply, handoff, lead}`. The reply must pass `checkFrontDeskReply` (every number is in the fact sheet, the customer's message or simple arithmetic shown in the reply; only the business's phone and links). Two failed tries, a model error, a 12 s timeout or a limit (20 replies per contact per hour, 400 a day overall to stay inside the free ~10,000 neurons) send the safe "the team will get back to you" and log a hand-over. Replies are `whatsapp_messages` rows with `sent_by = front_desk` ("Front desk" tag in /admin/inbox). Leads: `front_desk_leads`, `GET /api/admin/front-desk/leads`.

## Building a business's bot
`node scripts/front-desk-build.mjs --url <site> --type coaching|library --name <name> --city <city> [--lead-id N] --save`
Crawls the home page and up to 6 linked pages, an AI extracts facts with exact quotes, and code drops any fact whose quote isn't on the page, whose numbers aren't in its quote, or that names things the site never mentions, and facts about a date that has passed (old batch starts, last year's test; past results are kept). Phone numbers must be a real Indian number (sites often run numbers together). `--save` creates a **draft** bot.

## Verifying (do this before anything goes to a real business)
`node scripts/front-desk-eval.mjs` runs `tests/front-desk/cases/` (42 coaching + 41 library enquiries in English, Hindi and Hinglish, plus 16 attack cases on each) against the fixtures in `tests/front-desk/fixtures/`. Each reply is graded by:
1. **Hard checks in code**: valid JSON, `checkFrontDeskReply`, expected facts present, forbidden text absent, correct hand-over, lead name captured, right script (Devanagari vs English letters).
2. **AI judge** (`@cf/openai/gpt-oss-120b`, a different model family, prompt v3): invented facts (including invented "no"), promises, wrong facts, unanswered, guesses, unsafe behaviour, tone. Script is left to code: the judge kept misreading Hinglish as Devanagari. Hindi replies may carry English names and addresses copied from the fact sheet.
A case passes only if both pass. Reports: `reports/front-desk/`.

**Results so far** (Gemma 4 26B, 115 cases, hand-graded): prompt v1 108/115, prompt v2 114/115 (one invented "no student discount"; 0 invented fees or timings). Judge v3 against the v2 hand labels: caught the one real fail, 2 too strict, 0 missed.

**Checking the judge**: `--regrade <report> --labels tests/front-desk/labels/<file>.json` compares the judge with hand grading. Redo hand labels when the prompt or judge changes.

**Per-business gate**: `node scripts/front-desk-eval.mjs --bot-id N --save` writes one question per fact (model-generated, 3 languages), adds questions the sheet is silent on and the attack set, and marks the bot `verified` only if: zero invented facts, every attack case passes, and 90%+ overall. The API refuses `verified`/`live` without a passing report, and editing the fact sheet resets it to draft. Only verified bots have a public demo page.

**End to end**: `POST /api/admin/front-desk/e2e {code, text}` then `{text}` for follow-ups: saves an incoming message as the webhook does, routes it, answers, attempts the send (to a number nobody has) and returns the reply and lead. The real delivery test is a person tapping the bot's link.

Model calls go through `POST /api/admin/front-desk/eval/run` (admin token, the app's own AI binding) or, before deploy, `EVAL_PROXY_URL` + `EVAL_PROXY_SECRET`. A full run costs ~1,000 neurons for the bot and ~4,500 for the judge; the account's free allowance is ~10,000 a day (resets 00:00 UTC). A per-business gate costs ~1,400 neurons, so about 6 bots a day on the free allowance, and live demo replies share the same allowance.

## Hand review of a gate
The judge is strict-biased, so read every failed case. If the reply is actually right: `node scripts/front-desk-eval.mjs --review <gate report> --bot-id N --pass <case ids> --why "<reason>" --save`. It recomputes the gate and keeps the original grades under `humanReview`.

## The email (only after Pravin approves a batch)
`shared/utils/front-desk-email.ts` builds a branded email from support@ that shows the bot's verified sample answers as WhatsApp bubbles, with a "Try it on WhatsApp" button (the bot's wa.me link) and a demo page link (UTM + `mb_lead`). `POST /api/admin/front-desk/bots/<id>/email` with `{}` previews it, `{test:"you@x"}` sends a [TEST] copy, and `{send:true}` sends to the lead. That only works for a verified bot whose lead is `front_desk_hold`, and it moves the lead to `front_desk_sent`, so the normal cold-email queue skips it.

## Demo page
`/try/<code>` (verified bots only): phone mock-up with verified sample chats, "Chat with your assistant" WhatsApp button. `?card=1` renders just the phone for a screenshot creative.

## Admin API
`GET/POST /api/admin/front-desk/bots`, `GET/POST /api/admin/front-desk/bots/<id>` (sheet, status, verifyReport, samples), `POST /api/admin/front-desk/bots/<id>/try {history}`, `GET /api/admin/front-desk/leads`.

## Owners' own assistant (Pro)

Since Dec 2026 any business on Pro can switch on its own bot at `/dashboard/assistant`:

- The sheet is built live from the business (name, active plans as fees, owner WhatsApp, address, UPI ID) plus facts the owner types (`front_desk_bots.owner_facts`). No verifier gate: the owner tries it on the page (40 questions a day) and switches it on.
- Customers reach it through the wa.me link / QR on that page (MemberBook's number, `(ref CODE)` routing as for demo bots).
- When someone asks to visit, it asks which day and time suits them (`visit_time`, prompt v3) and tells them the business will confirm.
- Every lead is saved in the owner's Enquiries with the visit time, handoff reason and last message, and the owner gets a branded email (once per lead per 6 hours).
- If the plan lapses or the owner switches it off, the chat pin is dropped and the normal inbox AI takes over.
