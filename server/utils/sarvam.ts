import { eq } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";

/**
 * Hindi voice for the daily reels via Sarvam AI text-to-speech (Bulbul). The API
 * key is stored AES-GCM encrypted in app_settings (POST /api/admin/social/sarvam/key)
 * and never leaves the server; scripts/reels/make.py calls POST /api/admin/social/sarvam/tts.
 */
const KEY = "sarvam_api_key";

export async function saveSarvamKey(key: string) {
  // Check the key with a one-word request before saving it.
  await sarvamTts({ text: "नमस्ते" }, key);
  const value = JSON.stringify({ key: await encryptSecret(key), savedAt: new Date().toISOString() });
  const updatedAt = new Date().toISOString();
  await db.insert(schema.appSettings).values({ key: KEY, value, updatedAt })
    .onConflictDoUpdate({ target: schema.appSettings.key, set: { value, updatedAt } });
}

async function storedKey(): Promise<string> {
  const [row] = await db.select({ value: schema.appSettings.value }).from(schema.appSettings)
    .where(eq(schema.appSettings.key, KEY)).limit(1);
  if (!row) throw createError({ statusCode: 409, statusMessage: "Sarvam is not connected yet (POST /api/admin/social/sarvam/key)" });
  const key = await decryptSecret((JSON.parse(row.value) as { key: string }).key);
  if (!key) throw createError({ statusCode: 500, statusMessage: "Sarvam key could not be decrypted" });
  return key;
}

export type TtsInput = { text: string; speaker?: string; model?: string; pace?: number; pitch?: number; loudness?: number };

/** Returns base64 WAV audio (22.05 kHz) of Hindi speech. */
export async function sarvamTts(o: TtsInput, key?: string): Promise<string> {
  const k = key || await storedKey();
  const model = o.model || "bulbul:v2";
  const body: Record<string, unknown> = {
    text: o.text, target_language_code: "hi-IN", model,
    speaker: o.speaker || (model === "bulbul:v2" ? "abhilash" : undefined),
    pace: o.pace ?? 1.1, speech_sample_rate: 22050,
  };
  if (model === "bulbul:v2") { body.pitch = o.pitch ?? 0; body.loudness = o.loudness ?? 1.2; body.enable_preprocessing = true; }
  const r = await fetch("https://api.sarvam.ai/text-to-speech", {
    method: "POST",
    headers: { "api-subscription-key": k, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({})) as { audios?: string[]; error?: { message?: string }; message?: string };
  if (!r.ok || !j.audios?.[0]) throw createError({ statusCode: 502, statusMessage: `Sarvam: ${j.error?.message || j.message || r.status}`.slice(0, 300) });
  return j.audios[0];
}
