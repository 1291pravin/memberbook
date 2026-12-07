import { describe, expect, it } from "vitest";
import { helpButtonAccount } from "../../server/utils/inbox-agent";

describe("helpButtonAccount", () => {
  it("reads the account tag the Help button adds", () => {
    expect(helpButtonAccount("Hi MemberBook team, I need help with Aashyog (account aashyog-mxdki0wq).\n\nHow do I add phones?")).toBe("aashyog-mxdki0wq");
  });
  it("ignores messages without a tag", () => {
    expect(helpButtonAccount("Hi MemberBook team, I need help with Aashyog.")).toBeNull();
    expect(helpButtonAccount("(ref ABC123)")).toBeNull();
    expect(helpButtonAccount(null)).toBeNull();
  });
});
