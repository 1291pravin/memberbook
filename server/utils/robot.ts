import { sql } from "drizzle-orm";

/**
 * The journey robot (scripts/autopilot/journey.mjs) signs up on the live site
 * like a new owner, with a throwaway account on a domain that can never get
 * mail. Everything here exists to keep those accounts harmless:
 *
 * - `.invalid` addresses never get email (owner-emails.ts `deliverable()`),
 * - robot businesses are named "Robot Test ..." so every report that skips
 *   test businesses skips them too,
 * - `cleanupRobotAccounts()` deletes robot users and the businesses only they
 *   belong to, and refuses to touch anything else.
 */

export const ROBOT_EMAIL_DOMAIN = "robot.memberbook.invalid";
const ROBOT_EMAIL_RE = /^robot-[a-z0-9-]{4,60}@robot\.memberbook\.invalid$/;

export function isRobotEmail(email: string | null | undefined): boolean {
  return !!email && ROBOT_EMAIL_RE.test(email.toLowerCase().trim());
}

/** Never delete more than this in one clean-up; a bigger number means something is wrong. */
const MAX_ROWS = 5000;
const SKIP_TABLES = new Set(["d1_migrations", "_cf_KV", "_cf_METADATA"]);

type Fk = { parent: string; from: string; to: string | null };

function q(name: string) {
  if (!/^[A-Za-z0-9_]+$/.test(name)) throw new Error(`Unexpected identifier ${name}`);
  return `"${name}"`;
}

async function rows<T = Record<string, unknown>>(query: string): Promise<T[]> {
  return await db.all(sql.raw(query)) as T[];
}

/**
 * Delete every robot user, every business whose members are all robot users,
 * and every row that hangs off them (found through the database's own foreign
 * keys, so new tables are covered without changes here). Runs as one batch:
 * if anything fails, nothing is deleted.
 */
export async function cleanupRobotAccounts(opts: { olderThanMinutes?: number; dryRun?: boolean } = {}) {
  const cutoff = new Date(Date.now() - (opts.olderThanMinutes ?? 0) * 60000).toISOString();

  const users = await rows<{ id: number; email: string }>(
    `SELECT id, email FROM users WHERE email LIKE '%@${ROBOT_EMAIL_DOMAIN}' AND created_at <= '${cutoff}'`,
  );
  const robotUserIds = users.filter(u => isRobotEmail(u.email)).map(u => Number(u.id));
  if (!robotUserIds.length) return { users: 0, organizations: 0, rows: 0, tables: {} as Record<string, number> };
  const idList = robotUserIds.join(",");

  // A business is the robot's only if it has members and every one of them is a robot.
  const orgs = await rows<{ id: number; name: string }>(`
    SELECT o.id, o.name FROM organizations o
    WHERE EXISTS (SELECT 1 FROM org_memberships m WHERE m.org_id = o.id AND m.user_id IN (${idList}))
      AND NOT EXISTS (SELECT 1 FROM org_memberships m WHERE m.org_id = o.id AND m.user_id NOT IN (${idList}))
  `);
  for (const o of orgs) {
    if (!/^robot test/i.test(String(o.name))) throw new Error(`Refusing to delete business ${o.id}: not named "Robot Test"`);
  }
  const robotOrgIds = orgs.map(o => Number(o.id));

  // Foreign-key graph of the whole database.
  const tables = (await rows<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'`,
  )).map(t => t.name).filter(t => !SKIP_TABLES.has(t) && /^[A-Za-z0-9_]+$/.test(t));
  const fks = new Map<string, Fk[]>();
  for (const t of tables) {
    const list = await rows<{ table: string; from: string; to: string | null }>(`SELECT "table", "from", "to" FROM pragma_foreign_key_list('${t}')`);
    fks.set(t, list.map(f => ({ parent: f.table, from: f.from, to: f.to })));
  }

  // Walk outwards from the robot users and businesses until no new rows turn up.
  const doomed = new Map<string, Set<number>>();
  const add = (t: string, ids: number[]) => {
    const set = doomed.get(t) ?? new Set<number>();
    let grew = false;
    for (const id of ids) if (!set.has(id)) { set.add(id); grew = true; }
    doomed.set(t, set);
    return grew;
  };
  add("users", (await rows<{ r: number }>(`SELECT rowid AS r FROM users WHERE id IN (${idList})`)).map(r => Number(r.r)));
  if (robotOrgIds.length) {
    add("organizations", (await rows<{ r: number }>(`SELECT rowid AS r FROM organizations WHERE id IN (${robotOrgIds.join(",")})`)).map(r => Number(r.r)));
  }
  const fixed = { users: doomed.get("users")!.size, organizations: doomed.get("organizations")?.size ?? 0 };

  for (let pass = 0, changed = true; changed && pass < 20; pass++) {
    changed = false;
    for (const t of tables) {
      for (const fk of fks.get(t) ?? []) {
        const parentRows = doomed.get(fk.parent);
        if (!parentRows?.size) continue;
        const key = fk.to ? q(fk.to) : "rowid";
        const found = await rows<{ r: number }>(
          `SELECT rowid AS r FROM ${q(t)} WHERE ${q(fk.from)} IN (SELECT ${key} FROM ${q(fk.parent)} WHERE rowid IN (${[...parentRows].join(",")}))`,
        );
        if (found.length && add(t, found.map(r => Number(r.r)))) changed = true;
      }
    }
    const total = [...doomed.values()].reduce((n, s) => n + s.size, 0);
    if (total > MAX_ROWS) throw new Error(`Refusing to delete ${total} rows (limit ${MAX_ROWS})`);
  }
  // A robot row must never pull in a real user or business.
  if (doomed.get("users")!.size !== fixed.users || (doomed.get("organizations")?.size ?? 0) !== fixed.organizations) {
    throw new Error("Refusing to delete: robot data points at a real user or business");
  }

  // Children before parents.
  const order: string[] = [];
  const seen = new Set<string>();
  const visit = (t: string, stack: Set<string>) => {
    if (seen.has(t) || stack.has(t)) return;
    stack.add(t);
    for (const [child, list] of fks) {
      if (child !== t && list.some(f => f.parent === t) && doomed.get(child)?.size) visit(child, stack);
    }
    stack.delete(t);
    seen.add(t);
    order.push(t);
  };
  for (const t of doomed.keys()) if (doomed.get(t)!.size) visit(t, new Set());

  const counts: Record<string, number> = {};
  for (const t of order) counts[t] = doomed.get(t)!.size;
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  if (!opts.dryRun) {
    const stmts = [
      db.run(sql.raw("PRAGMA defer_foreign_keys = on")),
      ...order.map(t => db.run(sql.raw(`DELETE FROM ${q(t)} WHERE rowid IN (${[...doomed.get(t)!].join(",")})`))),
    ];
    await db.batch(stmts as unknown as Parameters<typeof db.batch>[0]);
  }
  return { users: fixed.users, organizations: fixed.organizations, rows: total, tables: counts };
}
