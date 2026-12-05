import { describe, expect, it } from "vitest";
import { deviceFromUa, summarizePayPage, type PayLinkEventRow } from "../../server/utils/pay-link-events";

const ev = (type: PayLinkEventRow["type"], at: string, detail: string | null = null): PayLinkEventRow =>
  ({ subscription_id: 1, kind: "renewal", type, detail, device: "android", created_at: at });

describe("pay link events", () => {
  it("tells phones apart", () => {
    expect(deviceFromUa("Mozilla/5.0 (Linux; Android 14; SM-A146B)")).toBe("android");
    expect(deviceFromUa("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)")).toBe("ios");
    expect(deviceFromUa("WhatsApp/2.24")).toBe("other");
  });

  it("returns nothing when the member never opened the link", () => {
    expect(summarizePayPage([])).toBeNull();
  });

  it("separates opening the link, the UPI app opening by itself, and deliberate pay taps", () => {
    const s = summarizePayPage([
      ev("open", "2026-12-05T10:00:00Z"),
      ev("upi_auto", "2026-12-05T10:00:01Z"),
      ev("open", "2026-12-06T09:00:00Z"),
      ev("upi_tap", "2026-12-06T09:00:10Z", "Google Pay"),
      ev("upi_copy", "2026-12-06T09:01:00Z"),
    ])!;
    expect(s.opens).toBe(2);
    expect(s.firstOpenAt).toBe("2026-12-05T10:00:00Z");
    expect(s.upiOpens).toBe(2);
    expect(s.payTaps).toBe(2);
    expect(s.lastPayTapAt).toBe("2026-12-06T09:01:00Z");
    expect(s.apps).toEqual(["Google Pay", "copied UPI ID"]);
  });
});
