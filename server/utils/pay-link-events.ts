import type { H3Event } from "h3";
import { sql } from "drizzle-orm";
import { db } from "@nuxthub/db";

/**
 * What members do on their pay link (/pay/<token>), so owners and admins can
 * see whether a reminder's link was ignored, opened, or opened and then paid
 * some other way. The page sends these from the browser (link previews that
 * WhatsApp fetches run no script, so they never count).
 */
export const PAY_LINK_EVENT_TYPES = ["open", "upi_auto", "upi_tap", "upi_copy", "online_tap", "claim"] as const;
export type PayLinkEventType = typeof PAY_LINK_EVENT_TYPES[number];

/** The same step on the same link and phone within this window counts once. */
const DEDUPE_MS = 2 * 60000;

export function deviceFromUa(ua: string | undefined | null): "android" | "ios" | "other" {
  const s = String(ua || "");
  if (/Android/i.test(s)) return "android";
  if (/iPhone|iPad|iPod/i.test(s)) return "ios";
  return "other";
}

/** True when the visitor is signed in to the business the link belongs to (an owner or staff checking it). */
async function isTeamOfOrg(event: H3Event, orgId: number): Promise<boolean> {
  const session = await getUserSession(event).catch(() => null);
  const userId = Number((session?.user as { id?: number } | undefined)?.id);
  if (!userId) return false;
  const [row] = await db.all<{ n: number }>(sql`
    SELECT COUNT(*) AS n FROM org_memberships WHERE org_id = ${orgId} AND user_id = ${userId}`);
  return Number(row?.n ?? 0) > 0;
}

export async function recordPayLinkEvent(event: H3Event, link: { id: number; orgId: number }, type: PayLinkEventType, detail?: string | null) {
  if (await isTeamOfOrg(event, link.orgId)) return false;
  const device = deviceFromUa(getHeader(event, "user-agent"));
  const now = new Date();
  const since = new Date(now.getTime() - DEDUPE_MS).toISOString();
  const cleanDetail = detail ? String(detail).replace(/[^A-Za-z0-9 _-]/g, "").slice(0, 20) || null : null;
  const rows = await db.all<{ id: number }>(sql`
    INSERT INTO pay_link_events (org_id, link_id, type, detail, device, created_at)
    SELECT ${link.orgId}, ${link.id}, ${type}, ${cleanDetail}, ${device}, ${now.toISOString()}
    WHERE NOT EXISTS (
      SELECT 1 FROM pay_link_events
      WHERE link_id = ${link.id} AND type = ${type} AND device = ${device} AND created_at >= ${since}
    )
    RETURNING id`);
  return rows.length > 0;
}

export interface PayLinkEventRow {
  subscription_id: number;
  kind: string;
  type: PayLinkEventType;
  detail: string | null;
  device: string | null;
  created_at: string;
}

/** Every pay link step for these fees (subscription + kind), oldest first. */
export async function payLinkEventsFor(orgId: number, subscriptionIds: number[], since: string): Promise<PayLinkEventRow[]> {
  if (!subscriptionIds.length) return [];
  return selectInChunks(subscriptionIds, chunk => db.all<PayLinkEventRow>(sql`
    SELECT l.subscription_id, l.kind, e.type, e.detail, e.device, e.created_at
    FROM pay_link_events e JOIN payment_links l ON l.id = e.link_id
    WHERE e.org_id = ${orgId} AND e.created_at >= ${since}
      AND l.subscription_id IN (${sql.join(chunk.map(id => sql`${id}`), sql`, `)})
    ORDER BY e.created_at`));
}

/** What the member did on the pay link between a reminder and the next one. */
export interface PayPageActivity {
  opens: number;
  firstOpenAt: string | null;
  /** The UPI app was opened: tapped a pay button, or Android opened it by itself. */
  upiOpens: number;
  /** Tapped a pay button or copied the UPI ID (a deliberate step to pay). */
  payTaps: number;
  lastPayTapAt: string | null;
  apps: string[];
  device: string | null;
}

export function summarizePayPage(events: PayLinkEventRow[]): PayPageActivity | null {
  if (!events.length) return null;
  const of = (...t: PayLinkEventType[]) => events.filter(e => t.includes(e.type));
  const opens = of("open");
  const taps = of("upi_tap", "upi_copy", "online_tap");
  return {
    opens: opens.length,
    firstOpenAt: opens[0]?.created_at ?? null,
    upiOpens: of("upi_auto", "upi_tap").length,
    payTaps: taps.length,
    lastPayTapAt: taps.at(-1)?.created_at ?? null,
    apps: [...new Set(taps.map(e => e.type === "upi_copy" ? "copied UPI ID" : e.type === "online_tap" ? "online" : e.detail || "UPI app"))],
    device: events.at(-1)?.device ?? null,
  };
}
