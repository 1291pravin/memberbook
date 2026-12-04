import type { H3Event } from "h3";
import { lt } from "drizzle-orm";

/**
 * Store errors real people hit, for the daily health watch. Server 5xx come
 * from the Nitro error hook (server/plugins/error-log.ts), browser errors from
 * POST /api/client-error. Never throws, never slows the response.
 */

/** "/api/orgs/51/members/1203" -> "/api/orgs/:id/members/:id"; tokens and query strings dropped. */
export function normalizeErrorPath(raw: string): string {
  const path = String(raw || "/").split(/[?#]/)[0]!.slice(0, 300);
  return path
    .split("/")
    .map(seg => (/^\d+$/.test(seg) || /^[A-Za-z0-9_-]{16,}$/.test(seg) ? ":id" : seg))
    .join("/") || "/";
}

// One row per path + message per minute per isolate, so an error loop can't flood D1.
const recent = new Map<string, number>();
function throttled(key: string) {
  const now = Date.now();
  const last = recent.get(key) ?? 0;
  if (now - last < 60000) return true;
  recent.set(key, now);
  if (recent.size > 500) recent.clear();
  return false;
}

export type AppErrorInput = {
  source: "server" | "client";
  status?: number | null;
  method?: string | null;
  path: string;
  message: string;
  detail?: string | null;
  orgId?: number | null;
  device?: string | null;
};

export async function recordAppError(input: AppErrorInput) {
  const path = normalizeErrorPath(input.path);
  const message = String(input.message || "Unknown error").replace(/\s+/g, " ").slice(0, 300);
  if (throttled(`${input.source}|${path}|${message}`)) return;
  try {
    await db.insert(schema.appErrors).values({
      source: input.source,
      status: input.status ?? null,
      method: input.method ? String(input.method).slice(0, 10) : null,
      path,
      message,
      detail: input.detail ? String(input.detail).slice(0, 1000) : null,
      orgId: input.orgId && Number.isInteger(input.orgId) ? input.orgId : null,
      device: input.device ?? null,
    });
    if (Math.random() < 0.02) {
      const cutoff = new Date(Date.now() - 30 * 86400000).toISOString();
      await db.delete(schema.appErrors).where(lt(schema.appErrors.createdAt, cutoff));
    }
  }
  catch (err) {
    console.error("[app-errors] could not save", err);
  }
}

/** Run after the response (Cloudflare waitUntil), never failing the request. */
export function recordAppErrorLater(event: H3Event | undefined, input: AppErrorInput) {
  const job = recordAppError(input);
  const ctx = event?.context.cloudflare?.context as { waitUntil?: (p: Promise<unknown>) => void } | undefined;
  if (ctx?.waitUntil) ctx.waitUntil(job);
  else if (event && typeof event.waitUntil === "function") event.waitUntil(job);
}
