import type { H3Event } from "h3";
import { and, asc, eq, gte, ne, sql } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";
import type { OnlineFormSettings, ToolEventAction } from "~~/shared/utils/membership-form";
import { MEMBERSHIP_FORM_TOOL, defaultOnlineSettings, parseOnlineSettings } from "~~/shared/utils/membership-form";

/**
 * Online joining form: a business shares /join/<token> (link or QR). A person
 * fills it on their phone; it waits as a join request until the owner adds
 * them as a member (with plan and due date) or declines it.
 */

const APP = "https://memberbook.in";

function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(9));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** The business's joining form token and settings, making the token on first use. */
export async function ensureJoinForm(orgId: number, reset = false) {
  const [org] = await db.select({ token: schema.organizations.joinFormToken, settings: schema.organizations.joinFormSettings })
    .from(schema.organizations).where(eq(schema.organizations.id, orgId)).limit(1);
  if (org?.token && !reset) return { token: org.token, settings: parseOnlineSettings(org.settings), created: false };
  const token = newToken();
  await db.update(schema.organizations).set({ joinFormToken: token }).where(eq(schema.organizations.id, orgId));
  return { token, settings: parseOnlineSettings(org?.settings), created: !org?.token };
}

export async function saveJoinFormSettings(orgId: number, settings: OnlineFormSettings) {
  await db.update(schema.organizations).set({ joinFormSettings: JSON.stringify(settings) }).where(eq(schema.organizations.id, orgId));
}

export async function getOrgByJoinToken(token: string) {
  if (!/^[A-Za-z0-9_-]{8,40}$/.test(token)) return null;
  const [org] = await db.select({
    id: schema.organizations.id,
    name: schema.organizations.name,
    type: schema.organizations.type,
    settings: schema.organizations.joinFormSettings,
  }).from(schema.organizations).where(eq(schema.organizations.joinFormToken, token)).limit(1);
  if (!org) return null;
  return { id: org.id, name: org.name, type: org.type, settings: org.settings ? parseOnlineSettings(org.settings) : defaultOnlineSettings() };
}

export async function activePlans(orgId: number) {
  return db.select({
    id: schema.subscriptionPlans.id,
    name: schema.subscriptionPlans.name,
    price: schema.subscriptionPlans.price,
    durationType: schema.subscriptionPlans.durationType,
    durationValue: schema.subscriptionPlans.durationValue,
  }).from(schema.subscriptionPlans)
    .where(and(eq(schema.subscriptionPlans.orgId, orgId), eq(schema.subscriptionPlans.active, true)))
    .orderBy(asc(schema.subscriptionPlans.price));
}

export function joinPhotoKeyPrefix(orgId: number) {
  return `joins/${orgId}/`;
}

/** Count a use of the membership form tool or online form. Never throws. */
export async function recordToolEvent(action: ToolEventAction | "form_link_made" | "form_filled" | "form_member_added", opts: { visitorId?: string | null; orgId?: number | null } = {}) {
  try {
    await db.insert(schema.toolEvents).values({
      tool: MEMBERSHIP_FORM_TOOL,
      action,
      visitorId: opts.visitorId ?? null,
      orgId: opts.orgId ?? null,
      day: todayIST(),
      createdAt: new Date().toISOString(),
    });
  }
  catch (err) {
    console.warn("tool event failed", err);
  }
}

export async function pendingJoinCount(orgId: number) {
  const [row] = await db.select({ n: sql<number>`count(*)` }).from(schema.joinRequests)
    .where(and(eq(schema.joinRequests.orgId, orgId), eq(schema.joinRequests.status, "pending")));
  return Number(row?.n ?? 0);
}

export function joinFormEmailText(opts: { ownerName: string | null; businessName: string; name: string; planName: string | null; pending: number }) {
  const first = String(opts.ownerName || "").trim().split(/\s+/)[0];
  const more = opts.pending > 1 ? ` You have ${opts.pending} forms waiting.` : "";
  return [
    first ? `Hi ${first},` : "Hello,",
    `${opts.name} just filled the joining form for ${opts.businessName}${opts.planName ? ` and picked the ${opts.planName} plan` : ""}.${more}`,
    "Open it to check their details and add them as a member. Their fee due date and WhatsApp reminders are set up when you add them.",
    `[See joining forms](${APP}/dashboard/joining-form)`,
  ].join("\n\n");
}

/** Email the owners about a new form, at most once every 30 minutes per business. Runs after the response. */
export function emailOwnersAboutJoinSoon(event: H3Event, orgId: number, requestId: number) {
  const job = (async () => {
    const since = new Date(Date.now() - 30 * 60000).toISOString();
    const [recent] = await db.select({ n: sql<number>`count(*)` }).from(schema.joinRequests)
      .where(and(eq(schema.joinRequests.orgId, orgId), ne(schema.joinRequests.id, requestId), gte(schema.joinRequests.createdAt, since)));
    if (Number(recent?.n ?? 0) > 0) return;
    const [req] = await db.select({ name: schema.joinRequests.name, planName: schema.subscriptionPlans.name })
      .from(schema.joinRequests)
      .leftJoin(schema.subscriptionPlans, eq(schema.subscriptionPlans.id, schema.joinRequests.planId))
      .where(eq(schema.joinRequests.id, requestId)).limit(1);
    if (!req) return;
    const pending = await pendingJoinCount(orgId);
    const owners = await db.all<{ email: string | null; name: string | null; org_name: string }>(sql`
      SELECT u.email, u.name, o.name AS org_name FROM org_memberships om
      JOIN users u ON u.id = om.user_id JOIN organizations o ON o.id = om.org_id
      WHERE om.org_id = ${orgId} AND om.role = 'owner'`);
    for (const o of owners) {
      if (!o.email || !/@/.test(o.email) || /\.invalid$/i.test(o.email)) continue;
      await sendNewEmail({
        to: o.email,
        name: o.name,
        subject: `New joining form: ${req.name}`,
        text: joinFormEmailText({ ownerName: o.name, businessName: o.org_name, name: req.name, planName: req.planName, pending }),
        by: "system",
      });
    }
  })().catch(err => console.error("[join-form-email]", err));
  const ctx = event.context.cloudflare?.context as { waitUntil?: (p: Promise<unknown>) => void } | undefined;
  if (ctx?.waitUntil) ctx.waitUntil(job);
  else if (typeof event.waitUntil === "function") event.waitUntil(job);
}
