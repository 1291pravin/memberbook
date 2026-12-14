/** "Ask us": this owner's questions and our answers (the app polls this while waiting). */
export default defineEventHandler(async (event) => {
  const access = event.context.access;
  setHeader(event, "Cache-Control", "no-store");
  return await askThread(access.userId);
});
