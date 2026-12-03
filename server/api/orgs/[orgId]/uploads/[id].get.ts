import { and, asc, between, eq, sql } from "drizzle-orm";

/**
 * One upload, for the live progress screen (/dashboard/upload/<id>).
 * Once it's done, also returns what we loaded so the owner can see it worked:
 * a few member names, the plans, and how many still lack a phone or due date.
 */
export default defineEventHandler(async (event) => {
  const access = event.context.access;
  const id = Number(getRouterParam(event, "id"));
  if (!Number.isInteger(id) || id < 1) throw createError({ statusCode: 400, statusMessage: "Invalid upload" });

  const [u] = await db.select().from(schema.dataUploads)
    .where(and(eq(schema.dataUploads.id, id), eq(schema.dataUploads.orgId, access.orgId))).limit(1);
  if (!u) throw createError({ statusCode: 404, statusMessage: "Upload not found" });

  const base = {
    id: u.id,
    status: u.status,
    files: parseUploadFiles(u.files).map(f => ({ name: f.name, type: f.type })),
    hasText: Boolean(u.text),
    result: parseUploadResult(u.result),
    message: u.message,
    createdAt: u.createdAt,
    claimedAt: u.claimedAt,
    processedAt: u.processedAt,
    now: new Date().toISOString(),
  };
  if (u.status !== "done" || !u.claimedAt || !u.processedAt) return { ...base, loaded: null };

  // Rows this load created: the loader writes them between claim and finish.
  const from = u.claimedAt;
  const to = new Date(new Date(u.processedAt).getTime() + 5000).toISOString();
  const inWindow = and(eq(schema.members.orgId, access.orgId), between(schema.members.createdAt, from, to));
  const [names, [counts], plans] = await Promise.all([
    db.select({ name: schema.members.name }).from(schema.members).where(inWindow).orderBy(asc(schema.members.id)).limit(8),
    db.select({
      total: sql<number>`count(*)`,
      withoutPhone: sql<number>`coalesce(sum(case when coalesce(trim(${schema.members.phone}), '') = '' then 1 else 0 end), 0)`,
    }).from(schema.members).where(inWindow),
    db.select({ name: schema.subscriptionPlans.name, price: schema.subscriptionPlans.price, durationType: schema.subscriptionPlans.durationType, durationValue: schema.subscriptionPlans.durationValue })
      .from(schema.subscriptionPlans)
      .where(and(eq(schema.subscriptionPlans.orgId, access.orgId), between(schema.subscriptionPlans.createdAt, from, to)))
      .orderBy(asc(schema.subscriptionPlans.id)).limit(6),
  ]);
  return {
    ...base,
    loaded: {
      names: names.map(n => n.name),
      members: Number(counts?.total ?? 0),
      withoutPhone: Number(counts?.withoutPhone ?? 0),
      plans,
    },
  };
});
