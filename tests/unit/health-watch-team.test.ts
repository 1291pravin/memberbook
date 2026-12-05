import { describe, expect, it } from "vitest";
import { isTeamEmail } from "../../server/utils/health-watch";

describe("health watch team addresses", () => {
  it("leaves out Pravin's Gmail, its aliases, memberbook.in and robots", () => {
    expect(isTeamEmail("1291pravin@gmail.com")).toBe(true);
    expect(isTeamEmail("1291Pravin+91@gmail.com")).toBe(true);
    expect(isTeamEmail("review-test@memberbook.in")).toBe(true);
    expect(isTeamEmail("robot-abc@robot.memberbook.invalid")).toBe(true);
  });
  it("keeps real owners", () => {
    expect(isTeamEmail("kmpbpr@gmail.com")).toBe(false);
    expect(isTeamEmail("x1291pravin@gmail.com")).toBe(false);
    expect(isTeamEmail(null)).toBe(false);
  });
});
