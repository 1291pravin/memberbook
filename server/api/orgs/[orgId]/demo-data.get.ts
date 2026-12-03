import { and, count, eq, notInArray, sql } from "drizzle-orm";
import type { DemoIds } from "~~/server/utils/demo-data";

// Whether sample data is loaded, and how many of the org's members and plans
// are real (not sample). The dashboard uses the real counts to keep showing the
// "add your members" checklist while sample data fills the rest of the page.
export default defineEventHandler(async (event) => {
  const access = event.context.access;

  const [org] = await db
    .select({ demoDataIds: schema.organizations.demoDataIds })
    .from(schema.organizations)
    .where(eq(schema.organizations.id, access.orgId))
    .limit(1);

  let ids: Partial<DemoIds> = {};
  if (org?.demoDataIds) {
    try {
      ids = JSON.parse(org.demoDataIds);
    }
    catch {
      ids = {};
    }
  }
  const demoMemberIds = ids.memberIds ?? [];
  const demoPlanIds = ids.planIds ?? [];

  const realMember = and(
    eq(schema.members.orgId, access.orgId),
    eq(schema.members.status, "active"),
    demoMemberIds.length ? notInArray(schema.members.id, demoMemberIds) : undefined,
  );
  const [[members], [plans], [gaps]] = await Promise.all([
    db.select({ count: count() }).from(schema.members).where(and(
      eq(schema.members.orgId, access.orgId),
      demoMemberIds.length ? notInArray(schema.members.id, demoMemberIds) : undefined,
    )),
    db.select({ count: count() }).from(schema.subscriptionPlans).where(and(
      eq(schema.subscriptionPlans.orgId, access.orgId),
      demoPlanIds.length ? notInArray(schema.subscriptionPlans.id, demoPlanIds) : undefined,
    )),
    // Active members we can't track yet: no fee period (so no due date) or no phone.
    db.select({
      withoutDueDate: sql<number>`coalesce(sum(case when not exists (select 1 from member_subscriptions ms where ms.member_id = ${schema.members.id}) then 1 else 0 end), 0)`,
      withoutPhone: sql<number>`coalesce(sum(case when coalesce(trim(${schema.members.phone}), '') = '' then 1 else 0 end), 0)`,
    }).from(schema.members).where(realMember),
  ]);

  return {
    hasDemoData: !!org?.demoDataIds,
    realMembers: members?.count ?? 0,
    realPlans: plans?.count ?? 0,
    withoutDueDate: Number(gaps?.withoutDueDate ?? 0),
    withoutPhone: Number(gaps?.withoutPhone ?? 0),
  };
});
