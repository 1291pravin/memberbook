/** memberbook.in/yt/<gym|library|coaching>: YouTube Shorts link, see server/utils/social-link.ts. */
export default defineEventHandler(event => socialRedirect(event, "yt", getRouterParam(event, "page")));
