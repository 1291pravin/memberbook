import { describe, expect, it } from "vitest";
import { brandedEmail } from "../../server/utils/email-layout";
import { reminderReplyEmailText } from "../../server/utils/owner-reminders";

describe("reminder reply email", () => {
  it("quotes the member's reply with Reply on WhatsApp and a link to the reminders page", () => {
    const t = reminderReplyEmailText({ ownerName: "ravi patil", businessName: "Iron Temple Gym", memberName: "Priya Kumar", memberPhone: "919876500012", reply: "Will pay\n on Friday" });
    expect(t.startsWith("Hi Ravi,")).toBe(true);
    expect(t).toContain("\"Will pay on Friday\"");
    const html = brandedEmail({ subject: "Priya Kumar replied", body: t }).html;
    expect(html).toContain("https://wa.me/919876500012");
    expect(html).toContain(">Reply on WhatsApp</a>");
    expect(html).toContain("dashboard/reminders");
  });
});

describe("paid claim email", () => {
  it("tells the owner who says they paid and links to Fees due", async () => {
    const { paidClaimEmailText } = await import("../../server/utils/owner-reminders");
    const t = paidClaimEmailText({ ownerName: "ishant", businessName: "The Absolute Fit Gym", memberName: "Prashant Kandera", what: "Monthly renewal", amount: "₹700", at: "1 Dec, 9:06 pm" });
    expect(t.startsWith("Hi Ishant,")).toBe(true);
    expect(t).toContain("Prashant Kandera tapped \"I have paid\" on the pay link for ₹700 (Monthly renewal) at 1 Dec, 9:06 pm.");
    const html = brandedEmail({ subject: "Prashant says they paid", body: t }).html;
    expect(html).toContain("dashboard/collections");
    expect(html).toContain(">Check and confirm</a>");
  });
});
