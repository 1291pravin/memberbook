# Autopilot: the self-improving loop

MemberBook checks itself every morning, finds where owners get stuck or what
broke, and fixes the biggest problem with a pull request. This file is the
rulebook for the Claude run that does the fixing (step 0 of the daily owner
run, 8:47 AM IST). Pravin approved the design on 4 Dec 2026.

## What runs

| Piece | Where | What it does |
| --- | --- | --- |
| Health watch | `GET /api/admin/health-watch` (`server/utils/health-watch.ts`) | Real signups of the last 28 days: funnel (signed up → business → members → phones and due dates → UPI → reminders on → came back), plus ranked issues: no members after a day, names-only lists, uploads waiting or failed, reminder sends failing, server and browser errors in the last 24 h, unconfirmed "I have paid" claims. Read-only. Test businesses, robot businesses and orgs 2 and 4 are left out. |
| Error log | `app_errors` table, `server/plugins/error-log.ts`, `app/plugins/client-errors.client.ts`, `POST /api/client-error` | Every 5xx and every browser error a real person hits (the team's own browsers are skipped). Path with ids replaced, message, a few stack lines. Kept 30 days. |
| Journey robot | `scripts/autopilot/journey.mjs` | A phone-sized browser signs up on the live site as a new owner (gym or library, alternating by day), creates a plan, pastes a names-only list, checks Home, imports members with phones and start dates, checks Fees due lists the overdue one, opens reminders, payments, plans, billing, upload and settings. Each screen: no sideways scroll, no error text, not blank, under 8 s, no console errors, no 5xx. Screenshots of every step. |
| Robot clean-up | `POST /api/admin/robot/cleanup` (`server/utils/robot.ts`) | Deletes robot users and businesses only they belong to, following the database's foreign keys, as one batch. Refuses if a business isn't named "Robot Test …" or if robot rows point at a real user or business. |
| Runner | `scripts/autopilot/run.mjs` | Both of the above, one report: `autopilot-report/report.md`, last line `AUTOPILOT STATUS: green/amber/red`. |

## The daily loop (what the Claude run does)

1. `git pull` on master, then `node scripts/autopilot/run.mjs` (needs `MEMBERBOOK_ADMIN_TOKEN`, about a minute).
2. Also look at Workers Observability for the last 24 h, script `memberbook`, `$workers.outcome` = `exception` (fetch and scheduled). Ignore `canceled` (bots probing `.env`, `phpinfo`).
3. **Green**: nothing to do. Don't post.
4. **Amber or red**: pick ONE problem, in this order:
   1. The robot's journey fails (an owner can't get through) or a server error hits real owners.
   2. A high issue from the health watch that code can fix.
   3. A medium issue that shows up for 2+ owners.
   Skip an issue whose examples you already handled: if docs/decisions.md has an "Autopilot:" line for the same cause (fixed, or judged not fixable in code), move to the next one. Old stuck owners stay in the list for 28 days; that alone is not a reason to act again.
   Skip anything that is the owner's data (wrong phone numbers, WhatsApp 131026 "not on WhatsApp") or that needs Pravin (money, Meta, logins).
5. Find the cause before writing code: reproduce with the robot (`--keep` to look around, then clean up), read the screenshot, read the code. If the robot itself is wrong (a selector changed because the UI was improved), fix the robot, not the app.
6. Fix it on a branch, smallest change that solves it. Run `node scripts/check-claims.mjs`, `npx eslint` on changed files and the related unit tests. Add a check to the robot or the watch so the same problem is caught next time.
7. Open a PR (title starts with "Autopilot:"), merge it when checks pass (Pravin, 4 Dec 2026: merge without asking), add a line to `docs/decisions.md`.
8. Wait for the deploy (Cloudflare Workers Builds, usually 3 to 5 minutes; `GET /api/version` changes), then run `node scripts/autopilot/run.mjs` again.
9. **If the journey now fails where it passed before, or new server errors appear: revert the merge on master at once** (`git revert -m 1 <merge sha>`, push), note it in `docs/decisions.md`, and tell Pravin in one line.

## Guardrails

- At most one fix a day. After a revert, no new fix until the next day's run is green on that area.
- Never message real owners or members, never change their data, never switch on reminders or plans for anyone. The robot only touches its own `robot-…@robot.memberbook.invalid` account.
- Never send WhatsApp. Robot members have made-up numbers (90000000xx) and reminders are never switched on for robot businesses; the business is deleted at the end of every run.
- No new paid services, no Meta/WhatsApp settings, no pricing changes for existing customers (those still go to Pravin).
- Big new flows still go to Pravin first (operating plan); bug fixes, copy, layout and small UI changes merge after a phone screenshot check.
- Cost: the runner is plain Node and Playwright, no AI tokens. Tokens are spent only on red or amber days, on one fix.
- If the robot clean-up fails, run `curl -X POST $BASE/api/admin/robot/cleanup -H "authorization: Bearer $MEMBERBOOK_ADMIN_TOKEN"` with `{"dryRun":true}` first to see what it would delete.

## Changing the robot

Add a check whenever a fix lands, so the loop learns. Good checks are things an
owner would notice: a wrong number on Home, a page that tells them nothing, a
button that does nothing. Keep the run under two minutes.
