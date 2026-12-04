import { describe, expect, it } from "vitest";
import { brandedEmail } from "../../server/utils/email-layout";
import { lapseNoticeSubject, lapseNoticeText, lapseWhatsAppLine, renewalNoticeSubject, renewalNoticeText, renewalWhatsAppLine } from "../../server/utils/renewal-notices";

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

describe("lapse notice email", () => {
  const l = { businessName: "Iron Den Gym", ownerName: "rahul", planName: "Autopilot plan", amount: 19900, endedOn: "2026-12-13", wasTrial: true, owing: 12, amountOwed: 1440000 };
  it("says reminders stopped, who owes now and how to switch back on", () => {
    expect(lapseNoticeSubject(l)).toBe("12 members at Iron Den Gym owe fees, and automatic reminders are off");
    const t = lapseNoticeText(l);
    expect(t).toContain("Your free Autopilot trial ended on 13 December");
    expect(t).toContain("12 members owe ₹14,400");
    expect(t).toContain("[Pay ₹199 by UPI](https://memberbook.in/dashboard/billing)");
    expect(t).toContain("Nothing is charged");
  });
  it("leaves out the owing line when nobody owes", () => {
    const t = lapseNoticeText({ ...l, owing: 0, amountOwed: 0, wasTrial: false });
    expect(lapseNoticeSubject({ ...l, owing: 0 })).toBe("Automatic fee reminders for Iron Den Gym are off");
    expect(t).toContain("Autopilot ran out on 13 December");
    expect(t).not.toContain("Right now");
  });
});

describe("plan notice WhatsApp line", () => {
  it("is one line with the date, price and what happens", () => {
    const r = renewalWhatsAppLine(n);
    expect(r).toBe("Your free Autopilot trial ends on 13 December. To keep automatic fee reminders on after that, pay ₹199 a month by UPI on your plan page.");
    const l = lapseWhatsAppLine({ planName: "Autopilot plan", amount: 19900, endedOn: "2026-12-13", wasTrial: true, owing: 1, amountOwed: 80000 });
    expect(l).toBe("Your free Autopilot trial ended on 13 December, so automatic fee reminders are off. 1 member owes ₹800 right now. Pay ₹199 by UPI on your plan page to switch them back on.");
    for (const x of [r, l]) expect(x).not.toMatch(/\n|\t| {4}/);
  });
});
