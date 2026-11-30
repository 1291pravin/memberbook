/** Fee reminders one business has sent: who, the text, delivery status, replies and payments after. */
export default defineEventHandler(async (event) => {
  await requireAdminAccess(event);
  const orgId = readOrgIdParam(event);
  const reminders = await getReminderHistory(orgId, 300);
  return { reminders: reminders.map(({ phone: _phone, ...r }) => r) };
});
