import { eq } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";

/**
 * Posting MemberBook's daily Shorts to the @MemberBook YouTube channel through
 * Buffer (free plan, API included). YouTube's own Data API forces uploads from
 * unaudited projects to private, so Buffer publishes for us.
 * An admin saves the Buffer API key once (POST /api/admin/social/buffer/key);
 * it is stored AES-GCM encrypted in app_settings with the organization and the
 * YouTube channel ids. Videos are fetched by Buffer from our public R2 copy
 * (/social-media/<name>, uploaded with PUT /api/admin/social/media/<name>).
 */
const KEY = "buffer";
const API = "https://api.buffer.com";

type Stored = { key: string; orgId: string; channelId: string; channelName: string; savedAt: string };

async function read(): Promise<Stored | null> {
  const [row] = await db.select({ value: schema.appSettings.value }).from(schema.appSettings)
    .where(eq(schema.appSettings.key, KEY)).limit(1);
  if (!row) return null;
  const v = JSON.parse(row.value) as Stored;
  const plain = await decryptSecret(v.key);
  if (!plain) throw createError({ statusCode: 500, statusMessage: "Buffer key could not be decrypted (encryption key changed?)" });
  return { ...v, key: plain };
}

async function gql<T>(key: string, query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const r = await fetch(API, {
    method: "POST",
    headers: { "Authorization": `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  const j = await r.json().catch(() => ({})) as { data?: T; errors?: { message: string }[] };
  if (!r.ok || j.errors?.length || !j.data) {
    throw createError({ statusCode: 502, statusMessage: `Buffer: ${j.errors?.map(e => e.message).join("; ") || r.status}` });
  }
  return j.data;
}

/** Check the key, find the organization and its YouTube channel, save it encrypted. */
export async function saveBufferKey(key: string) {
  const { account } = await gql<{ account: { organizations: { id: string }[] } }>(key, `{ account { organizations { id } } }`);
  for (const org of account.organizations) {
    const { channels } = await gql<{ channels: { id: string; service: string; name: string; isLocked: boolean }[] }>(key,
      `query($id: OrganizationId!) { channels(input: { organizationId: $id }) { id service name isLocked } }`, { id: org.id });
    const yt = channels.find(c => c.service === "youtube" && !c.isLocked);
    if (yt) {
      const v: Stored = { key: await encryptSecret(key), orgId: org.id, channelId: yt.id, channelName: yt.name, savedAt: new Date().toISOString() };
      const value = JSON.stringify(v);
      await db.insert(schema.appSettings).values({ key: KEY, value, updatedAt: v.savedAt })
        .onConflictDoUpdate({ target: schema.appSettings.key, set: { value, updatedAt: v.savedAt } });
      return { channelName: yt.name, channels: channels.map(c => `${c.service}:${c.name}`) };
    }
  }
  throw createError({ statusCode: 400, statusMessage: "Key works, but no unlocked YouTube channel is connected in Buffer" });
}

export async function bufferStatus() {
  const v = await read();
  if (!v) return { connected: false };
  // YouTube channels have a daily posting limit counted in the channel's own time zone.
  const d = await gql<{ channel: { timezone: string }; dailyPostingLimits: { limit: number | null; sent: number; scheduled: number; isAtLimit: boolean }[] }>(v.key,
    `query($id: ChannelId!) { channel(input: { id: $id }) { timezone } dailyPostingLimits(input: { channelIds: [$id] }) { limit sent scheduled isAtLimit } }`, { id: v.channelId })
    .catch(e => ({ error: String(e?.statusMessage || e) }));
  return { connected: true, channelName: v.channelName, savedAt: v.savedAt, ...("error" in d ? d : { timezone: d.channel.timezone, today: d.dailyPostingLimits[0] }) };
}

async function stored() {
  const v = await read();
  if (!v) throw createError({ statusCode: 409, statusMessage: "Buffer is not connected yet (POST /api/admin/social/buffer/key)" });
  return v;
}

const POST_FIELDS = `id status externalLink sentAt error { message supportUrl } metrics { type name value }`;
type BufferPost = { id: string; status: string; externalLink: string | null; sentAt: string | null; error: { message: string; supportUrl?: string } | null; metrics: { type: string; name: string; value: number }[] | null };

/** Publish a Short now. videoUrl must be public (our /social-media/<name>). */
export async function postYouTubeShort(o: { videoUrl: string; title: string; description: string; categoryId?: string }) {
  const v = await stored();
  const data = await gql<{ createPost: { post?: BufferPost; message?: string } }>(v.key, `
    mutation($input: CreatePostInput!) {
      createPost(input: $input) {
        ... on PostActionSuccess { post { ${POST_FIELDS} } }
        ... on MutationError { message }
      }
    }`, {
    input: {
      channelId: v.channelId,
      text: o.description,
      schedulingType: "automatic",
      mode: "shareNow",
      assets: [{ video: { url: o.videoUrl } }],
      metadata: { youtube: { title: o.title.slice(0, 100), privacy: "public", madeForKids: false, categoryId: o.categoryId || "27", type: "short" } },
    },
  });
  if (!data.createPost.post) throw createError({ statusCode: 502, statusMessage: `Buffer: ${data.createPost.message || "post not created"}` });
  return data.createPost.post;
}

/** A post's state; externalLink is the YouTube URL once sent, metrics refresh about daily. */
export async function bufferPost(id: string) {
  const v = await stored();
  const data = await gql<{ post: BufferPost }>(v.key, `query($id: PostId!) { post(input: { id: $id }) { ${POST_FIELDS} } }`, { id });
  return data.post;
}
