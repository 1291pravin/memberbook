import { describe, expect, it } from "vitest";
import { checkinEmailSubject, checkinEmailText } from "../../server/utils/owner-checkin";

describe("check-in email", () => {
  it("greets by first name and says how to stop", () => {
    const text = checkinEmailText({ ownerName: "aashika jain", businessName: "Aashyog", type: "studio" });
    expect(text.startsWith("Hi Aashika,")).toBe(true);
    expect(text).toContain("for Aashyog");
    expect(text).toContain("members");
    expect(text).toContain("reply \"stop\"");
    expect(checkinEmailSubject("Aashyog")).toBe("A quick check-in about Aashyog");
  });
  it("says students for tuition and falls back to Hello", () => {
    const text = checkinEmailText({ ownerName: "", businessName: "Veron Institute", type: "tuition" });
    expect(text.startsWith("Hello,")).toBe(true);
    expect(text).toContain("students");
  });
});
