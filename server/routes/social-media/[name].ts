import { blob } from "@nuxthub/blob";

/** Public copies of MemberBook's own promo reels (uploaded by admins) for Instagram and Buffer to fetch. HEAD too: Buffer checks the URL with HEAD first. */
export default defineEventHandler(async (event) => {
  if (event.method !== "GET" && event.method !== "HEAD") throw createError({ statusCode: 405 });
  const name = getRouterParam(event, "name") || "";
  if (!/^[\w.-]+\.mp4$/.test(name)) throw createError({ statusCode: 404 });
  setResponseHeader(event, "X-Robots-Tag", "noindex");
  return blob.serve(event, `social/${name}`);
});
