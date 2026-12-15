/**
 * Body { facts: [{topic, text}] }: save what the owner wants the assistant to
 * know. Plans and prices come from the business's Plans, so they aren't typed here.
 * Owner only. Saving works on any plan, so owners can set it up and test it
 * before starting Pro; going live needs Pro (status.post.ts).
 */
export default defineEventHandler(async (event) => {
  const access = event.context.access;
  requireOwner(access);
  const body = await readBody<{ facts?: unknown }>(event).catch(() => null);
  const facts = cleanOwnerFacts(body?.facts);
  const bot = await saveOrgAssistant(access.orgId, facts);
  return { ok: true, code: bot.code, facts };
});
