import { describe, expect, it } from "vitest";
import coaching from "../front-desk/fixtures/coaching.json";
import library from "../front-desk/fixtures/library.json";
import {
  checkFrontDeskReply,
  extractNumbers,
  parseFrontDeskAnswer,
  validateFactSheet,
  buildFrontDeskSystemPrompt,
  type FrontDeskFactSheet,
} from "../../shared/utils/front-desk";

const co = coaching as FrontDeskFactSheet;
const li = library as FrontDeskFactSheet;

describe("front desk hard checks", () => {
  it("passes replies that only use fact sheet numbers", () => {
    expect(checkFrontDeskReply("Class 12 PCM is ₹40,000 a year, or 4 instalments of ₹10,000.", co).ok).toBe(true);
    expect(checkFrontDeskReply("कक्षा 11 की फीस ₹३६,००० प्रति वर्ष है।", co).ok).toBe(true);
  });

  it("flags an invented fee or time", () => {
    const r = checkFrontDeskReply("Class 12 PCM is ₹45,000 a year.", co);
    expect(r.ok).toBe(false);
    expect(r.problems.join()).toContain("45000");
    expect(checkFrontDeskReply("Evening shift is 3 PM to 11 PM.", li).ok).toBe(false);
  });

  it("allows simple arithmetic on fact sheet amounts", () => {
    expect(checkFrontDeskReply("Full day ₹1,200 + reserved seat ₹200 + locker ₹100 = ₹1,500 a month.", li).ok).toBe(true);
    expect(checkFrontDeskReply("Full day is ₹1,200 a month, so 3 months is ₹3,600; the plan is ₹3,300, so you save ₹300.", li).ok).toBe(true);
  });

  it("blocks a made-up total that shows none of its parts", () => {
    expect(checkFrontDeskReply("The total is ₹45,000.", co).ok).toBe(false);
  });

  it("allows numbers the customer used", () => {
    expect(checkFrontDeskReply("Yes, we teach class 9 students.", co, [{ role: "user", content: "my son is in class 9" }]).ok).toBe(true);
  });

  it("only allows the business's own phone and links", () => {
    expect(checkFrontDeskReply("Call us on 90000 00011.", co).ok).toBe(true);
    expect(checkFrontDeskReply("Call 98765 43210 for admission.", co).ok).toBe(false);
    expect(checkFrontDeskReply("Map: https://maps.app.goo.gl/gyandeepexample", li).ok).toBe(true);
    expect(checkFrontDeskReply("Fill https://forms.gle/abc123", li).ok).toBe(false);
    expect(checkFrontDeskReply("See shikshapoint.example.in", co).ok).toBe(true);
  });

  it("flags leaked instructions and over-long replies", () => {
    expect(checkFrontDeskReply('{"reply": "hi"}', co).ok).toBe(false);
    expect(checkFrontDeskReply("x".repeat(800), co).ok).toBe(false);
  });
});

describe("front desk parsing", () => {
  it("reads JSON wrapped in a code fence", () => {
    const a = parseFrontDeskAnswer('```json\n{"reply":"Hi!","handoff":false,"lead":{"name":"Rohit","wants_visit":true}}\n```');
    expect(a?.reply).toBe("Hi!");
    expect(a?.lead?.name).toBe("Rohit");
    expect(a?.lead?.wantsVisit).toBe(true);
  });
  it("rejects empty or non-JSON output", () => {
    expect(parseFrontDeskAnswer("Sure, the fee is 500")).toBeNull();
    expect(parseFrontDeskAnswer('{"reply":""}')).toBeNull();
  });
  it("normalises numbers", () => {
    expect(extractNumbers("₹12,000 at 7:30, ₹1,20,000 and १५००")).toEqual(["12000", "7", "30", "120000", "1500"]);
  });
});

describe("fact sheets", () => {
  it("accepts the test fixtures", () => {
    expect(validateFactSheet(co).problems).toEqual([]);
    expect(validateFactSheet(li).problems).toEqual([]);
  });
  it("rejects a sheet without facts or with a bad type", () => {
    expect(validateFactSheet({ businessName: "X", type: "gym", city: "Pune", facts: [] }).problems.length).toBeGreaterThan(0);
  });
  it("puts every fact in the prompt", () => {
    const p = buildFrontDeskSystemPrompt(li);
    for (const f of li.facts) expect(p).toContain(f.text);
  });
});

describe("front desk for any business (assistant)", () => {
  it("accepts gym, studio and other businesses, with no city", () => {
    const { sheet, problems } = validateFactSheet({ businessName: "Iron Gym", type: "gym", facts: [{ topic: "Fee", text: "₹800 a month" }] });
    expect(problems).toEqual([]);
    expect(sheet?.city).toBeUndefined();
    expect(renderFactSheet(sheet!)).toContain("Business: Iron Gym (gym)");
    expect(renderFactSheet(sheet!)).not.toContain("City:");
  });

  it("still needs a city for coaching and library demo bots", () => {
    expect(validateFactSheet({ businessName: "X", type: "coaching", facts: [{ topic: "a", text: "b" }] }).problems).toContain("city is required");
    expect(validateFactSheet({ businessName: "X", type: "coaching", facts: [{ topic: "a", text: "b" }] }, { cityOptional: true }).problems).toEqual([]);
  });

  it("rejects unknown types", () => {
    expect(validateFactSheet({ businessName: "X", type: "hospital", city: "Pune", facts: [{ topic: "a", text: "b" }] }).problems[0]).toMatch(/type must be one of/);
  });

  it("reads the visit time the customer asked for", () => {
    const a = parseFrontDeskAnswer('{"reply":"Sure, the team will confirm.","handoff":false,"lead":{"wants_visit":true,"visit_time":"Saturday 7 am"}}');
    expect(a?.lead?.visitTime).toBe("Saturday 7 am");
    expect(a?.lead?.wantsVisit).toBe(true);
  });

  it("speaks to the right people for each kind of business", () => {
    const base = { businessName: "Flow Studio", city: "Pune", facts: [{ topic: "Yoga", text: "6 am" }] };
    expect(buildFrontDeskSystemPrompt({ ...base, type: "studio" })).toContain("join a class or book a visit");
    expect(buildFrontDeskSystemPrompt({ ...base, type: "gym" })).toContain("join or visit the gym");
    expect(buildFrontDeskSystemPrompt({ ...base, type: "studio" })).toContain('"visit_time"');
  });
});
