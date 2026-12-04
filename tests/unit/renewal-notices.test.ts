import { describe, expect, it } from "vitest";
import { brandedEmail } from "../../server/utils/email-layout";
import { renewalNoticeSubject, renewalNoticeText } from "../../server/utils/renewal-notices";

const n = { businessName: "Iron Den Gym", ownerName: "rahul verma", planName: "Autopilot plan", amount: 19900, endsOn: "2026-12-13", inTrial: true, yearly: false };

describe("renewal notice email", () => {
  it("tells a trial owner when it ends, the price and how to pay", () => {
    expect(renewalNoticeSubject(n)).toBe("Your free Autopilot trial for Iron Den Gym ends on 13 December");
    const t = renewalNoticeText(n);
    expect(t.startsWith("Hi Rahul,")).toBe(true);
    expect(t).toContain("₹199 a month");
    expect(t).toContain("nothing is charged");
    const html = brandedEmail({ subject: "x", body: t }).html;
    expect(html).toContain(">Pay ₹199 by UPI</a>");
    expect(html).toContain("dashboard/billing");
  });

  it("words a paid renewal and a yearly price", () => {
    const paid = { ...n, inTrial: false, yearly: true, amount: 199000, ownerName: null };
    expect(renewalNoticeSubject(paid)).toBe("Autopilot for Iron Den Gym renews on 13 December");
    const t = renewalNoticeText(paid);
    expect(t.startsWith("Hello,")).toBe(true);
    expect(t).toContain("₹1,990 a year");
  });

  it("shows what the trial did, and nothing when it sent none", () => {
    expect(renewalNoticeText({ ...n, results: { sent: 7, paidCount: 3, paidAmount: 210000 } }))
      .toContain("MemberBook sent 7 WhatsApp reminders for you, and 3 members paid ₹2,100 after one.");
    expect(renewalNoticeText({ ...n, results: { sent: 1, paidCount: 0, paidAmount: 0 } }))
      .toContain("MemberBook sent 1 WhatsApp reminder for you.");
    expect(renewalNoticeText({ ...n, results: { sent: 0, paidCount: 0, paidAmount: 0 } })).not.toContain("So far");
    expect(renewalNoticeText({ ...n, inTrial: false, results: { sent: 5, paidCount: 1, paidAmount: 100 } })).not.toContain("So far");
  });
});
