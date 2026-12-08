import { describe, expect, it } from "vitest";
import { frontDeskEmail } from "../../shared/utils/front-desk-email";

const base = {
  appUrl: "https://memberbook.in",
  lead: { id: 7, businessName: "Lamp Classes", token: "tok" },
  bot: { code: "ABC123", businessName: "Lamp Classes", businessType: "coaching", waLink: "https://wa.me/919137849812?text=x" },
  samples: [{ q: "Fees?", a: "₹2,000 a month." }, { q: "Timing?", a: "4 to 7 PM." }, { q: "Demo?", a: "Yes, Saturday." }],
};

describe("front desk email", () => {
  it("first email shows three answers", () => {
    const m = frontDeskEmail(base);
    expect(m.subject).toBe("We built a WhatsApp assistant for Lamp Classes");
    expect(m.text.match(/Assistant:/g)?.length).toBe(3);
    expect(m.demoUrl).toContain("utm_content=demo");
  });
  it("follow-up is shorter, says it's the last one, and is tagged", () => {
    const m = frontDeskEmail({ ...base, followUp: true });
    expect(m.subject).toBe("Your WhatsApp assistant for Lamp Classes is still ready");
    expect(m.text.match(/Assistant:/g)?.length).toBe(1);
    expect(m.text).toContain("This is our last email about it.");
    expect(m.demoUrl).toContain("utm_content=follow-up");
    expect(m.html).toContain("Unsubscribe");
  });
});
