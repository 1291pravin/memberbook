/**
 * After a deploy, a phone that still has the old app open asks for JS chunks
 * that no longer exist ("Importing a module script failed." on Safari,
 * "Failed to fetch dynamically imported module" on Chrome). The fix is one
 * page reload, which fetches the new version. See chunk-reload.client.ts.
 */

const CHUNK_LOAD_ERROR = /Importing a module script failed|Failed to fetch dynamically imported module|error loading dynamically imported module|Unable to preload CSS|Loading chunk [\w-]+ failed/i;

/** At most one automatic reload per tab in this window, so a broken deploy can never loop. */
export const CHUNK_RELOAD_WINDOW_MS = 5 * 60_000;
export const CHUNK_RELOAD_KEY = "mb:chunk-reload-at";

export function isChunkLoadError(err: unknown): boolean {
  const message = typeof err === "string"
    ? err
    : String((err as { message?: unknown } | null | undefined)?.message ?? "");
  return CHUNK_LOAD_ERROR.test(message);
}

/** True when the last automatic reload (epoch ms as a string, or null) is old enough to try again. */
export function canReloadForChunkError(lastReloadAt: string | null, now: number): boolean {
  const last = Number(lastReloadAt);
  if (!lastReloadAt || !Number.isFinite(last)) return true;
  // A clock that went backwards counts as "long ago".
  return now - last >= CHUNK_RELOAD_WINDOW_MS || now < last;
}
