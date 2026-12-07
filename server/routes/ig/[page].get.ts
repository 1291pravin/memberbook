/** memberbook.in/ig/<gym|library|coaching>: Instagram Reel link, see server/utils/social-link.ts. */
export default defineEventHandler(event => socialRedirect(event, "ig", getRouterParam(event, "page")));
