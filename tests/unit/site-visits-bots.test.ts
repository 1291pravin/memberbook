import { describe, expect, it } from "vitest";
import type { H3Event } from "h3";
import { isBot, isDatacenterVisit } from "../../server/utils/site-analytics";

const eventWithAsn = (asn: number | undefined) => ({ context: { cloudflare: { request: { cf: { asn } } } } }) as unknown as H3Event;

describe("site visit bot filter", () => {
  it("skips crawlers and Google fetchers but keeps phones", () => {
    expect(isBot("Google-Safety")).toBe(true);
    expect(isBot("Google-NotebookLM")).toBe(true);
    expect(isBot("Mozilla/5.0 (X11; Linux x86_64) HeadlessChrome/120")).toBe(true);
    expect(isBot("Mozilla/5.0 (Linux; Android 14; SM-A146B) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36")).toBe(false);
  });

  it("skips cloud networks, keeps Indian mobile networks", () => {
    expect(isDatacenterVisit(eventWithAsn(396982))).toBe(true); // Google Cloud
    expect(isDatacenterVisit(eventWithAsn(132203))).toBe(true); // Tencent
    expect(isDatacenterVisit(eventWithAsn(55836))).toBe(false); // Jio
    expect(isDatacenterVisit(eventWithAsn(45609))).toBe(false); // Airtel
    expect(isDatacenterVisit(eventWithAsn(undefined))).toBe(false);
  });
});
