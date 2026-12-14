#!/usr/bin/env node
/**
 * Posts a finished episode to YouTube Shorts through Buffer (server/utils/buffer.ts),
 * no browser needed: uploads reel-yt.mp4 to R2, asks Buffer to publish it now,
 * polls until Buffer has sent it, prints the YouTube link.
 *
 *   MEMBERBOOK_ADMIN_TOKEN=... node scripts/reels/post-youtube.mjs <episode dir>
 *
 * Exit 3 = Buffer not connected yet (queue the episode instead).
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
  if (!r.ok) throw new Error(`${r.status} ${j.statusMessage || j.message || ""}`);
  return j;
};

const st = await api("/api/admin/social/buffer/status");
if (!st.connected) { console.error("Buffer not connected"); process.exit(3); }
const name = `${spec.id}-yt.mp4`;
await api(`/api/admin/social/media/${name}`, { method: "PUT", headers: { "Content-Type": "video/mp4" }, body: readFileSync(join(dir, "reel-yt.mp4")) });
const post = await api("/api/admin/social/buffer/youtube", {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ media: name, title: spec.post.youtube_title, description: spec.post.youtube_description }),
});
console.log("buffer post", post.id, post.status);
for (let i = 0; i < 40; i++) {
  const p = i ? await api(`/api/admin/social/buffer/post?id=${post.id}`) : post;
  if (p.status === "sent" && p.externalLink) { console.log("POSTED", p.externalLink); process.exit(0); }
  if (p.status === "error") { console.error("FAILED", p.error?.message); process.exit(1); }
  await new Promise(r => setTimeout(r, 15000));
}
console.error("not sent after 10 min; buffer post", post.id);
process.exit(1);
