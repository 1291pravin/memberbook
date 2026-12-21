import { describe, expect, it } from "vitest";
import { wroteWithoutAnswer } from "../../server/utils/admin-contact";

const now = new Date("2026-12-21T07:00:00Z").getTime();
const day = 86400000;
const iso = (msAgo: number) => new Date(now - msAgo).toISOString();

describe("wroteWithoutAnswer", () => {
  it("closes when we wrote long enough ago and they never answered", () => {
    const c = { lastOut: iso(10 * day), lastIn: null, lastOutVia: "email" as const };
    expect(wroteWithoutAnswer(c, iso(14 * day), 7, now)).toBe(c);
  });
  it("keeps it open while we are still inside the waiting days", () => {
    expect(wroteWithoutAnswer({ lastOut: iso(3 * day), lastIn: null, lastOutVia: "email" }, null, 7, now)).toBeNull();
  });
  it("keeps it open when they wrote back after us", () => {
    expect(wroteWithoutAnswer({ lastOut: iso(10 * day), lastIn: iso(9 * day), lastOutVia: "WhatsApp" }, null, 7, now)).toBeNull();
  });
  it("keeps it open when our last message came before the item started", () => {
    expect(wroteWithoutAnswer({ lastOut: iso(30 * day), lastIn: null, lastOutVia: "email" }, iso(20 * day), 7, now)).toBeNull();
  });
  it("keeps it open when we never wrote", () => {
    expect(wroteWithoutAnswer({ lastOut: null, lastIn: null, lastOutVia: null }, null, 0, now)).toBeNull();
    expect(wroteWithoutAnswer(undefined, null, 0, now)).toBeNull();
  });
});
