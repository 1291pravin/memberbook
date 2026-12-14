/**
 * Save the quick-add rows. Body: { rows: [{ memberId?, name, phone, planId? | newPlan: { price, months }, dueDate }] }.
 * Returns { saved, errors: [{ index, error }], previewMemberId }.
 */
export default defineEventHandler(async (event) => {
  const access = event.context.access;
  const body = await readBody<{ rows?: unknown }>(event);
  return await saveQuickAdd(event, access, body?.rows);
});
