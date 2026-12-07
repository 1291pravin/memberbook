import { blob } from "@nuxthub/blob";

/** Public copies of MemberBook's own promo reels (uploaded by admins) for Instagram to fetch. */
export default defineEventHandler(async (event) => {
  const name = getRouterParam(event, "name") || "";
  if (!/^[\w.-]+\.mp4$/.test(name)) throw createError({ statusCode: 404 });
  setResponseHeader(event, "X-Robots-Tag", "noindex");
  return blob.serve(event, `social/${name}`);
});
