# Daily reels (Instagram Reels + YouTube Shorts)

One short faceless video a day for gym, library and coaching owners: Hindi
voice, English captions, one real problem, MemberBook as the fix, CTA to a
tracked link. Run by the daily scheduled task; the log of what was made and
posted is `/mnt/project-files/marketing/daily-videos-log.md` (project files),
episodes live in `/mnt/project-files/reels/daily/<id>/`.

## Make one

```bash
pip install edge-tts numpy          # ffmpeg, node and Playwright are preinstalled
node scripts/reels/check-episode.mjs <dir>/episode.json      # honesty check, must pass
python3 scripts/reels/make.py <dir>/episode.json /tmp/ep --stills   # review frames first
python3 scripts/reels/make.py <dir>/episode.json /tmp/ep            # ~3 min: reel-ig.mp4, reel-yt.mp4, cover.jpg
```

Copy `reel-ig.mp4`, `reel-yt.mp4`, `cover.jpg` into the episode folder.
`make.py` reuses `work/timing.json` if present; pass `--revoice` after changing Hindi lines.

## episode.json

```jsonc
{
  "id": "2026-12-07-library-fee-chasing",   // date + slug, also the uploaded file name
  "vertical": "library",                    // gym | library | coaching (sets the emoji)
  "page": "library",                        // CTA → memberbook.in/ig/<page>, memberbook.in/yt/<page>
  "biz": "Gyan Study Library",              // fictional business shown in mock-ups
  "scenes": [ { "type": "...", ...props, "lines": [ { "hi": "Hindi spoken (Devanagari)", "en": "English caption, *highlight*" } ] } ],
  "post": { "instagram_caption": "...", "youtube_title": "... #shorts", "youtube_description": "..." }
}
```

Scene types (`template.html`): `hook` {emoji, text, sub} · `big` {emoji, text, sub} ·
`chat` {name, bubbles:[{from:"me"|"them", text, time, at:lineIndex}], stamp, stampAt} ·
`register` {title, rows:[{name, amt, status|paid}]} · `brand` {text} ·
`reminder` {member, what, amount, due, tags} (real fee_reminder_v2 wording) ·
`paid` {amount, tag} · `app` {subtitle, title, items:[{name, sub, badge, tone: ok|wa|""}]} ·
`cards` {items:[{emoji, title, sub}]} · `cta` {text, url:"memberbook.in/{v}/{p}"} (always last).
`<br>` breaks a line, `*word*` highlights it. Mock-ups carry an "Illustration · sample names" label.

Shape that works: hook (1 line) → 2-3 problem scenes → brand → 2-3 solution scenes
→ price cards → CTA; 35-45 s; captions ≤ ~14 words a line.

## AI upgrades (16 Dec 2026)
- `"bg": "<what to show>"` on a dark scene (hook, big, chat, register) puts a Workers AI photo behind it with a slow zoom (cached in `<episode>/bg/`). Use flux-1-schnell only, at most 4 a day: the free Workers AI allowance (10k neurons/day) is shared with the WhatsApp front-desk bots.
- Voice: Sarvam AI Bulbul v3 (`"voice": {"engine": "sarvam", "speaker": "shubh"}`, the default) through `POST /api/admin/social/sarvam/tts`; falls back to edge-tts if Sarvam isn't connected. `"engine": "edge"` forces the old voice.
- Hook: the first scene should state the pain in under 2 s, over a real-looking photo.

## Cartoon style (17 Dec 2026)
- `"style": "cartoon"` on the episode: light mint background, flat cartoon people, every scene light.
- Scene `story` {title, badge, stars, set:false, people:[{who: owner|member|student|lady|parent, mood: happy|sad|shock|meh, pose: stand|wave|point|phone, flip, x, top, at}], says:[{who: 0|1, text, small, top, at}]}: a little shop-counter story with speech bubbles.
- `"comment": "SEAT"` makes the Instagram CTA say "Comment SEAT, we'll DM you the link". Only use it once comment-to-DM is live, or nobody gets the link.

## Honesty

Only features that ship today (find them in the code first). Reminders are
English only, no Android/iOS app, no offline mode. Prices and trial come from
`shared/utils/plans.ts` (app free, Autopilot ₹199/mo after a 14-day trial, Pro ₹499/mo).
Names and numbers in scenes are illustrations, never customer claims.

## Post

- Instagram: `MEMBERBOOK_ADMIN_TOKEN=... node scripts/reels/post-instagram.mjs <dir>`
  (uploads to R2, publishes through the Instagram API, prints the permalink;
  exit 3 = not connected yet, so queue it). Token: `POST /api/admin/social/instagram/token`.
- YouTube: `MEMBERBOOK_ADMIN_TOKEN=... node scripts/reels/post-youtube.mjs <dir>`
  (uploads reel-yt.mp4 to R2, Buffer's free plan publishes it to @MemberBook as a
  public Short, prints the link; exit 3 = Buffer not connected, so queue it).
  Key: `POST /api/admin/social/buffer/key`. YouTube's own API keeps unaudited uploads
  private, so we don't use it; Studio in Pravin's Chrome is only a fallback.
- Never open instagram.com in Pravin's Chrome (a bot check followed browser use, Dec 2026).
- If posting fails, mark the episode `queued` in the log and post it next run.

## Tappable path (Pravin, 8 Dec 2026)
Nobody types a URL from a video, so every episode must point to a tap:
- The CTA scene shows "Tap the link in our bio" (Instagram) / "Tap @MemberBook for the link" (YouTube) under the URL pill.
- YouTube picks a late frame (the CTA) as the Shorts-grid thumbnail, so the CTA `text` must restate the pain as a question a scroller recognises, e.g. "Only 3 reviews? Fix it *free*", not a generic slogan.
- The CTA's last spoken line must say the link is in the profile, e.g. "लिंक प्रोफ़ाइल में है, आज ही फ्री में शुरू करो।"
- Instagram caption: "👉 Tap the link in our bio (@memberbook.in)". Instagram bio link = memberbook.in/ig/home.
- YouTube: put https://memberbook.in/yt/<page> first in the description, and (optional, needs Chrome + channel phone verification) add it as a pinned comment and set the Short's "Related video" to the demo video.
