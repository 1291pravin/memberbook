#!/usr/bin/env node
/**
 * Posts a finished episode to Instagram as a Reel through the app's admin API
 * (server/utils/instagram.ts): uploads reel-ig.mp4 to R2, creates the
 * container, polls until Instagram has processed it, publishes, prints the link.
 *
 *   MEMBERBOOK_ADMIN_TOKEN=... node scripts/reels/post-instagram.mjs <episode dir>
 *
 * Exit 3 = Instagram not connected yet (queue the episode instead).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2];
const BASE = (process.env.MEMBERBOOK_URL || "https://memberbook.in").replace(/\/$/, "");
const H = { Authorization: `Bearer ${process.env.MEMBERBOOK_ADMIN_TOKEN}` };
const spec = JSON.parse(readFileSync(join(dir, "episode.json"), "utf8"));
const api = async (path, init = {}) => {
  const r = await fetch(BASE + path, { ...init, headers: { ...H, ...(init.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(`${r.status} ${j.statusMessage || j.message || ""}`); e.status = r.status; throw e; }
  return j;
};

const st = await api("/api/admin/social/instagram/status");
if (!st.connected) { console.error("Instagram not connected"); process.exit(3); }
const name = `${spec.id}.mp4`;
await api(`/api/admin/social/media/${name}`, { method: "PUT", headers: { "Content-Type": "video/mp4" }, body: readFileSync(join(dir, "reel-ig.mp4")) });
const { container } = await api("/api/admin/social/instagram/publish", {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ media: name, caption: spec.post.instagram_caption, thumbOffsetMs: 900 }),
});
for (let i = 0; i < 40; i++) {
  await new Promise(r => setTimeout(r, 15000));
  const r = await api(`/api/admin/social/instagram/publish?container=${container}`);
  if (r.state === "posted") { console.log("POSTED", r.permalink || r.mediaId); process.exit(0); }
  if (r.state === "failed") { console.error("FAILED", r.detail); process.exit(1); }
}
console.error("still processing after 10 min; container", container);
process.exit(1);
