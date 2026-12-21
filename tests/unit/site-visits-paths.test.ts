import { describe, expect, it } from "vitest";
import { isAppPage, isBot, SITE_PAGES_SQL, trackedPath } from "../../server/utils/site-analytics";

describe("tracked page paths", () => {
  it("never stores tokens from private links", () => {
    expect(trackedPath("/pay/AbC123xyz-long-token")).toBe("/pay/:token");
    expect(trackedPath("/m/abcdef123456")).toBe("/m/:token");
    expect(trackedPath("/join/abcdef123456/")).toBe("/join/:token");
    expect(trackedPath("/checkin/abcdef123456")).toBe("/checkin/:token");
    expect(trackedPath("/review/abcdef123456")).toBe("/review/:token");
    expect(trackedPath("/review-poster/abcdef123456")).toBe("/review-poster/:token");
    expect(trackedPath("/receipt/abcdef123456.pdf")).toBe("/receipt/:token");
    expect(trackedPath("/invite/abcdef123456")).toBe("/invite/:token");
  });

  it("groups app pages by record id and keeps public pages as they are", () => {
    expect(trackedPath("/dashboard/members/412")).toBe("/dashboard/members/:id");
    expect(trackedPath("/admin/businesses/96")).toBe("/admin/businesses/:id");
    expect(trackedPath("/dashboard/members")).toBe("/dashboard/members");
    expect(trackedPath("/guides/gym-fee-reminder/")).toBe("/guides/gym-fee-reminder");
    expect(trackedPath("/p/absolute-fit")).toBe("/p/absolute-fit");
    expect(trackedPath("/")).toBe("/");
  });

  it("tells app and link pages from public website pages", () => {
    expect(isAppPage("/dashboard")).toBe(true);
    expect(isAppPage("/dashboard/members/:id")).toBe(true);
    expect(isAppPage("/admin")).toBe(true);
    expect(isAppPage("/invite/id-11")).toBe(true);
    expect(isAppPage("/review/:token")).toBe(true);
    expect(isAppPage("/review-poster/:token")).toBe(true);
    expect(isAppPage("/")).toBe(false);
    expect(isAppPage("/login")).toBe(false);
    expect(isAppPage("/gym-software/pune")).toBe(false);
    expect(isAppPage("/dashboards-guide")).toBe(false);
  });

  it("builds one SQL condition for website pages", () => {
    const text = SITE_PAGES_SQL;
    expect(text).toContain("path NOT LIKE '/dashboard/%'");
    expect(text).toContain("path NOT LIKE '/invite/%'");
  });

  it("keeps WhatsApp's in-app browser (members open their links there)", () => {
    expect(isBot("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36 WhatsApp/2.24.25.78")).toBe(false);
  });
});
