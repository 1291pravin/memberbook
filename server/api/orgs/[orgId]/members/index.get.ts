import { eq, and, like, or, sql, lt, between, desc, asc, count } from "drizzle-orm";

export default defineEventHandler(async (event) => {
  const access = event.context.access;
  const query = getQuery(event);
  const search = query.search as string | undefined;
  const status = query.status as string | undefined;
  const subscription = query.subscription as string | undefined;
  const payment = query.payment as string | undefined;
  const planId = query.planId ? Number(query.planId) : undefined;
  const sort = (query.sort as string) || "newest";
  const { page, limit, offset } = parsePagination(event, 20);

  const today = todayIST();
  const weekStr = dateIST(7);

  // Subquery: latest subscription per member
  const latestSub = db
    .select({
      memberId: schema.memberSubscriptions.memberId,
      maxId: sql<number>`MAX(${schema.memberSubscriptions.id})`.as("max_id"),
      })
    .from(schema.memberSubscriptions)
    .where(eq(schema.memberSubscriptions.orgId, access.orgId))
    .groupBy(schema.memberSubscriptions.memberId)
    .as("latest_sub");

  // Base query: members left-joined with their latest subscription + plan
  const conditions = [eq(schema.members.orgId, access.orgId)];

  if (status && status !== "all") {
    conditions.push(eq(schema.members.status, status));
  }

  if (search) {
    conditions.push(
      or(
        like(schema.members.name, `%${search}%`),
        like(schema.members.phone, `%${search}%`),
      )!,
    );
  }

  // "Action Required" combined filter: expired, expiring soon, no subscription, or unpaid/partial
  const actionRequired = query.actionRequired as string | undefined;
  if (actionRequired === "true") {
    conditions.push(
      or(
        lt(schema.memberSubscriptions.endDate, today),
        between(schema.memberSubscriptions.endDate, today, weekStr),
        sql`${latestSub.maxId} IS NULL`,
        eq(schema.memberSubscriptions.paymentStatus, "unpaid"),
        eq(schema.memberSubscriptions.paymentStatus, "partial"),
      )!,
    );
  } else {
    // Subscription filter conditions on the joined subscription
    if (subscription === "expired") {
      conditions.push(lt(schema.memberSubscriptions.endDate, today));
    } else if (subscription === "expiring") {
      conditions.push(between(schema.memberSubscriptions.endDate, today, weekStr));
    } else if (subscription === "no-subscription") {
      conditions.push(sql`${latestSub.maxId} IS NULL`);
    }

    // Payment status filter on the latest subscription
    if (payment === "unpaid") {
      conditions.push(eq(schema.memberSubscriptions.paymentStatus, "unpaid"));
    } else if (payment === "partial") {
      conditions.push(eq(schema.memberSubscriptions.paymentStatus, "partial"));
    } else if (payment === "unpaid-or-partial") {
      conditions.push(
        or(
          eq(schema.memberSubscriptions.paymentStatus, "unpaid"),
          eq(schema.memberSubscriptions.paymentStatus, "partial"),
        )!,
      );
    }
  }

  // Plan filter on the latest subscription
  if (planId) {
    conditions.push(eq(schema.memberSubscriptions.planId, planId));
  }

  const whereClause = and(...conditions);

  // Count and page queries are independent; run them concurrently to save a D1 round trip.
  const [[{ total }], memberList] = await Promise.all([
    // Count query for pagination
    db
      .select({ total: count() })
      .from(schema.members)
      .leftJoin(latestSub, eq(schema.members.id, latestSub.memberId))
      .leftJoin(schema.memberSubscriptions, eq(latestSub.maxId, schema.memberSubscriptions.id))
      .where(whereClause),

    // Data query with pagination
    db
      .select({
        id: schema.members.id,
        orgId: schema.members.orgId,
        name: schema.members.name,
        phone: schema.members.phone,
        email: schema.members.email,
        status: schema.members.status,
        notes: schema.members.notes,
        photoKey: schema.members.photoKey,
        createdAt: schema.members.createdAt,
        subscriptionStartDate: schema.memberSubscriptions.startDate,
        subscriptionEndDate: schema.memberSubscriptions.endDate,
        subscriptionAmount: schema.memberSubscriptions.amount,
        // Only needed for part-paid periods ("₹300 due since ...").
        subscriptionPaid: sql<number | null>`CASE WHEN ${schema.memberSubscriptions.paymentStatus} = 'partial' THEN (SELECT COALESCE(SUM(p.amount), 0) FROM payments p WHERE p.subscription_id = ${schema.memberSubscriptions.id}) END`,
        subscriptionStatus: schema.memberSubscriptions.status,
        paymentStatus: schema.memberSubscriptions.paymentStatus,
        planName: schema.subscriptionPlans.name,
      })
      .from(schema.members)
      .leftJoin(latestSub, eq(schema.members.id, latestSub.memberId))
      .leftJoin(schema.memberSubscriptions, eq(latestSub.maxId, schema.memberSubscriptions.id))
      .leftJoin(schema.subscriptionPlans, eq(schema.memberSubscriptions.planId, schema.subscriptionPlans.id))
      .where(whereClause)
      .orderBy(
        sort === "name-asc" ? asc(schema.members.name)
          : sort === "name-desc" ? desc(schema.members.name)
            : sort === "oldest" ? asc(schema.members.createdAt)
              : desc(schema.members.createdAt),
      )
      .limit(limit)
      .offset(offset),
  ]);

  const { pagination } = buildPaginatedResponse(memberList, total, { page, limit, offset });
  return { members: memberList, pagination };
});
