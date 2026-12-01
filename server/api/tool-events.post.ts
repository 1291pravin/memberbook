import { MEMBERSHIP_FORM_TOOL, TOOL_EVENT_ACTIONS } from "~~/shared/utils/membership-form";

/** Beacon from the free tools: a download or a "use online" tap. Always 204. */
export default defineEventHandler(async (event) => {
  setResponseStatus(event, 204);
  try {
    if (isBot(getHeader(event, "user-agent") ?? "")) return null;
    const raw = await readRawBody(event);
    if (!raw || raw.length > 500) return null;
    const body = JSON.parse(raw) as { tool?: unknown; action?: unknown };
    if (body.tool !== MEMBERSHIP_FORM_TOOL || !(TOOL_EVENT_ACTIONS as readonly unknown[]).includes(body.action)) return null;
    await enforceRateLimit(`tool:${getClientIp(event)}`, { limit: 60, windowSeconds: 3600 });
    await recordToolEvent(body.action as (typeof TOOL_EVENT_ACTIONS)[number], { visitorId: ensureVisitorId(event) });
  }
  catch {
    // never an error in the browser
  }
  return null;
});
