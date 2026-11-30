/** The owner's WhatsApp reminders: allowance used, money paid after, ticks and replies. */
export default defineEventHandler(async (event) => {
  return await getOwnerReminderReport(event.context.access.orgId);
});
