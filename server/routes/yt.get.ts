/** memberbook.in/yt: YouTube Shorts link to the gym page, see server/utils/social-link.ts. */
export default defineEventHandler(event => socialRedirect(event, "yt", "gym"));
