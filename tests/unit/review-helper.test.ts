import { describe, expect, it } from "vitest";
import { cleanChips, fallbackReviewSuggestions, parseReviewHelperSettings, parseReviewSuggestions, reviewChips } from "../../shared/utils/review-helper";

describe("review helper", () => {
  it("keeps good drafts and drops ones that break the rules", () => {
    const raw = JSON.stringify({ suggestions: [
      "Good trainers and a clean gym, happy here.",
      "Best in the city, 5 stars!",
      "Visit www.example.com for more",
      "short",
      "Equipment is good and the staff are friendly. I like coming here.",
    ] });
    expect(parseReviewSuggestions(raw, "en")).toEqual([
      "Good trainers and a clean gym, happy here.",
      "Equipment is good and the staff are friendly. I like coming here.",
    ]);
  });

  it("checks the script matches the language", () => {
    const raw = JSON.stringify({ suggestions: ["यहाँ शांति है और AC अच्छा है।", "Yahan shanti hai aur AC accha hai."] });
    expect(parseReviewSuggestions(raw, "hi")).toEqual(["यहाँ शांति है और AC अच्छा है।"]);
    expect(parseReviewSuggestions(raw, "hinglish")).toEqual(["Yahan shanti hai aur AC accha hai."]);
    expect(parseReviewSuggestions("not json", "en")).toEqual([]);
  });

  it("writes plain fallbacks in every language", () => {
    for (const lang of ["en", "hinglish", "hi"] as const) {
      const out = fallbackReviewSuggestions({ businessName: "Iron Gym", businessType: "gym", liked: ["Trainers", "Clean"], note: "lost 6 kg", lang });
      expect(out).toHaveLength(3);
      expect(out.every(s => s.includes("Iron Gym"))).toBe(true);
      expect(out[1]).toMatch(/Lost 6 kg/);
    }
  });

  it("cleans owner chips and puts them first", () => {
    expect(cleanChips(["Trainer Amit", "trainer amit", "<b>Steam</b>", "", 5])).toEqual(["Trainer Amit", "b Steam /b", "5"]);
    expect(reviewChips("library", ["AC hall"]).slice(0, 2)).toEqual(["AC hall", "Quiet"]);
    expect(parseReviewHelperSettings(null)).toEqual({});
    expect(parseReviewHelperSettings("{\"off\":true}").off).toBe(true);
  });
});
