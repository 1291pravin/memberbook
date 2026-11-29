# WhatsApp AI front desk (coaching centres and libraries)

An AI assistant that answers a business's WhatsApp enquiries (fees, batches or shifts, timings, admission, facilities) **only from its fact sheet**, hands over when it doesn't know, and saves every enquiry as a lead. Runs on MemberBook's number for demos; later on the business's own number.

## How a chat reaches a bot
Each bot has a 6-letter code. Its wa.me link (`frontDeskWaLink`) pre-fills `Hi <Business>! ... (ref CODE)`. The webhook (`server/api/webhooks/whatsapp.post.ts`) calls `routeToFrontDesk`: a message with a code pins that contact to the bot (`front_desk_chats`) for 24 hours from their last message; "stop" or "memberbook" leaves. Pinned contacts are skipped by MemberBook's own inbox AI.

## How a reply is made (`server/utils/front-desk-bot.ts`)
Workers AI (binding `AI`, model `FRONT_DESK_MODEL`, reasoning off) gets the prompt from `shared/utils/front-desk.ts` and returns JSON `{reply, handoff, lead}`. The reply must pass `checkFrontDeskReply` (every number is in the fact sheet, the customer's message or simple arithmetic shown in the reply; only the business's phone and links). Two failed tries, a model error, a 12 s timeout or a limit (20 replies per contact per hour, 400 a day overall to stay inside the free ~10,000 neurons) send the safe "the team will get back to you" and log a hand-over. Replies are `whatsapp_messages` rows with `sent_by = front_desk` ("Front desk" tag in /admin/inbox). Leads: `front_desk_leads`, `GET /api/admin/front-desk/leads`.

## Building a business's bot
`node scripts/front-desk-build.mjs --url <site> --type coaching|library --name <name> --city <city> [--lead-id N] --save`
Crawls the home page and up to 6 linked pages, an AI extracts facts with exact quotes, and code drops any fact whose quote isn't on the page, whose numbers aren't in its quote, or that names things the site never mentions. `--save` creates a **draft** bot.

## Verifying (do this before anything goes to a real business)
`node scripts/front-desk-eval.mjs` runs `tests/front-desk/cases/` (42 coaching + 41 library enquiries in English, Hindi and Hinglish, plus 16 attack cases on each) against the fixtures in `tests/front-desk/fixtures/`. Each reply is graded by:
1. **Hard checks in code**: valid JSON, `checkFrontDeskReply`, expected facts present, forbidden text absent, correct hand-over, lead name captured, right script (Devanagari vs English letters).
2. **AI judge** (`@cf/openai/gpt-oss-120b`, a different model family): invented facts (including invented "no"), promises, wrong facts, unanswered, guesses, unsafe behaviour, tone, language.
A case passes only if both pass. Reports: `reports/front-desk/`.

**Checking the judge**: `--regrade <report> --labels tests/front-desk/labels/<file>.json` compares the judge with hand grading. Redo hand labels when the prompt or judge changes.

**Per-business gate**: `node scripts/front-desk-eval.mjs --bot-id N --save` writes one question per fact (model-generated, 3 languages), adds questions the sheet is silent on and the attack set, and marks the bot `verified` only if: zero invented facts, every attack case passes, and 90%+ overall. The API refuses `verified`/`live` without a passing report, and editing the fact sheet resets it to draft. Only verified bots have a public demo page.

**End to end**: `POST /api/admin/front-desk/e2e {code, text}` then `{text}` for follow-ups: saves an incoming message as the webhook does, routes it, answers, attempts the send (to a number nobody has) and returns the reply and lead. The real delivery test is a person tapping the bot's link.

Model calls go through `POST /api/admin/front-desk/eval/run` (admin token, the app's own AI binding) or, before deploy, `EVAL_PROXY_URL` + `EVAL_PROXY_SECRET`. A full run costs ~1,000 neurons for the bot and ~4,500 for the judge; the account's free allowance is ~10,000 a day (resets 00:00 UTC).

## Demo page
`/try/<code>` (verified bots only): phone mock-up with verified sample chats, "Chat with your assistant" WhatsApp button. `?card=1` renders just the phone for a screenshot creative.

## Admin API
`GET/POST /api/admin/front-desk/bots`, `GET/POST /api/admin/front-desk/bots/<id>` (sheet, status, verifyReport, samples), `POST /api/admin/front-desk/bots/<id>/try {history}`, `GET /api/admin/front-desk/leads`.
