/** Fee reminders one business has sent: who, the text, delivery status, replies and payments after. */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const orgId = readOrgIdParam(event);
  return { reminders: await getReminderHistory(orgId, 300) };
});
