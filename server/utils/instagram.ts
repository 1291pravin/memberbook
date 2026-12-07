import { eq } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";

/**
 * Posting MemberBook's own daily Reels to @memberbook.in through the
 * Instagram API with Instagram Login (Standard Access is enough for our own
 * account; no Facebook Page needed). The long-lived token lives in
 * app_settings (key below) so it can be refreshed without a deploy; an admin
 * sets it once with POST /api/admin/social/instagram/token.
 * Flow: upload mp4 to R2 (PUT /api/admin/social/media/<name>, served publicly
 * at /social-media/<name>), POST .../instagram/publish to create the Reel
 * container, then GET .../instagram/publish?container=<id> until it is posted.
 */
const KEY = "instagram_token";
const IG_API = "https://graph.instagram.com/v24.0";
// New Meta apps only offer "API setup with Unified login": its dashboard gives a
// Facebook-style (EAA…) system-user token that never expires and works on the
// Facebook Graph host with the Instagram user id.
const FB_API = "https://graph.facebook.com/v24.0";

type Stored = { token: string; userId: string; username: string; refreshedAt: string; host?: "ig" | "fb" };
const apiOf = (v: Stored) => v.host === "fb" ? FB_API : IG_API;

// The token is stored AES-GCM encrypted (encryptSecret, as for Razorpay keys).
// A row saved before encryption ("EAA…"/"IG…" in clear) is re-encrypted on first read.
async function read(): Promise<Stored | null> {
  const [row] = await db.select({ value: schema.appSettings.value }).from(schema.appSettings)
    .where(eq(schema.appSettings.key, KEY)).limit(1);
  if (!row) return null;
  const v = JSON.parse(row.value) as Stored;
  if (v.token.startsWith("v1.")) {
    const plain = await decryptSecret(v.token);
    if (!plain) throw createError({ statusCode: 500, statusMessage: "Instagram token could not be decrypted (encryption key changed?)" });
    v.token = plain;
  }
  else {
    await write(v);
  }
  return v;
}

async function write(v: Stored) {
  const value = JSON.stringify({ ...v, token: await encryptSecret(v.token) });
  const updatedAt = new Date().toISOString();
  await db.insert(schema.appSettings).values({ key: KEY, value, updatedAt })
    .onConflictDoUpdate({ target: schema.appSettings.key, set: { value, updatedAt } });
}

async function ig<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, init);
  const data = await r.json().catch(() => ({})) as T & { error?: { message?: string } };
  if (!r.ok || data.error) throw createError({ statusCode: 502, statusMessage: `Instagram: ${data.error?.message || r.status}` });
  return data;
}

/** Save a token (from the Meta app dashboard) after checking which account it belongs to. */
export async function saveInstagramToken(token: string, igUserId?: string) {
  let v: Stored;
  if (token.startsWith("EAA")) {
    if (!igUserId) throw createError({ statusCode: 400, statusMessage: "userId (Instagram account id) required for a Facebook-login token" });
    const me = await ig<{ id: string; username?: string }>(`${FB_API}/${encodeURIComponent(igUserId)}?fields=id,username&access_token=${encodeURIComponent(token)}`);
    v = { token, userId: String(me.id), username: me.username || "", refreshedAt: new Date().toISOString(), host: "fb" };
  }
  else {
    const me = await ig<{ user_id?: string; id?: string; username?: string }>(`${IG_API}/me?fields=user_id,username&access_token=${encodeURIComponent(token)}`);
    v = { token, userId: String(me.user_id || me.id), username: me.username || "", refreshedAt: new Date().toISOString(), host: "ig" };
  }
  await write(v);
  return { userId: v.userId, username: v.username };
}

/** The token, refreshed when it is over 20 days old (long-lived tokens last 60 days). */
async function token(): Promise<Stored> {
  const v = await read();
  if (!v) throw createError({ statusCode: 409, statusMessage: "Instagram is not connected yet (POST /api/admin/social/instagram/token)" });
  if (v.host !== "fb" && Date.now() - Date.parse(v.refreshedAt) > 20 * 864e5) {
    try {
      const r = await ig<{ access_token: string }>(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(v.token)}`);
      v.token = r.access_token; v.refreshedAt = new Date().toISOString();
      await write(v);
    }
    catch (e) { console.error("instagram token refresh failed", e); }
  }
  return v;
}

export async function instagramStatus() {
  const v = await read();
  return v ? { connected: true, username: v.username, refreshedAt: v.refreshedAt } : { connected: false };
}

/** Step 1: create a Reel container from a public video URL. */
export async function createReel(videoUrl: string, caption: string, thumbOffsetMs?: number) {
  const v = await token();
  const body = new URLSearchParams({ media_type: "REELS", video_url: videoUrl, caption: caption.slice(0, 2200), share_to_feed: "true", access_token: v.token });
  if (thumbOffsetMs) body.set("thumb_offset", String(Math.round(thumbOffsetMs)));
  const r = await ig<{ id: string }>(`${apiOf(v)}/${v.userId}/media`, { method: "POST", body });
  return { container: r.id };
}

/** Step 2 (poll): publish once Instagram has processed the video; returns the permalink when posted. */
export async function publishReel(container: string) {
  const v = await token();
  const st = await ig<{ status_code?: string; status?: string }>(`${apiOf(v)}/${encodeURIComponent(container)}?fields=status_code,status&access_token=${encodeURIComponent(v.token)}`);
  if (st.status_code === "IN_PROGRESS") return { state: "processing" as const };
  if (st.status_code !== "FINISHED") return { state: "failed" as const, detail: st.status || st.status_code };
  const pub = await ig<{ id: string }>(`${apiOf(v)}/${v.userId}/media_publish`, { method: "POST", body: new URLSearchParams({ creation_id: container, access_token: v.token }) });
  const m = await ig<{ permalink?: string }>(`${apiOf(v)}/${pub.id}?fields=permalink&access_token=${encodeURIComponent(v.token)}`);
  return { state: "posted" as const, mediaId: pub.id, permalink: m.permalink };
}

/** Recent posts with likes/comments and, when the token allows it, views and reach. */
export async function instagramMediaStats(limit = 25) {
  const v = await token();
  const t = encodeURIComponent(v.token);
  const list = await ig<{ data: Array<{ id: string; caption?: string; permalink?: string; timestamp?: string; like_count?: number; comments_count?: number; media_product_type?: string }> }>(
    `${apiOf(v)}/${v.userId}/media?fields=id,caption,permalink,timestamp,like_count,comments_count,media_product_type&limit=${limit}&access_token=${t}`);
  return await Promise.all(list.data.map(async (m) => {
    let views: number | null = null; let reach: number | null = null; let insightsError: string | undefined;
    try {
      const ins = await ig<{ data: Array<{ name: string; values?: Array<{ value: number }>; total_value?: { value: number } }> }>(
        `${apiOf(v)}/${m.id}/insights?metric=views,reach&access_token=${t}`);
      for (const d of ins.data) {
        const val = d.total_value?.value ?? d.values?.[0]?.value ?? null;
        if (d.name === "views") views = val; else if (d.name === "reach") reach = val;
      }
    }
    catch (e) { insightsError = (e as { statusMessage?: string }).statusMessage; }
    return { id: m.id, permalink: m.permalink, timestamp: m.timestamp, type: m.media_product_type, caption: (m.caption || "").slice(0, 80), likes: m.like_count ?? null, comments: m.comments_count ?? null, views, reach, insightsError };
  }));
}
