import { describe, expect, it } from "vitest";
import { feeStatus } from "../../app/utils/fee-status";

const today = "2026-12-15";

describe("fee status in plain words", () => {
  it("no fee period", () => {
    expect(feeStatus(null, today)).toMatchObject({ tone: "gray", label: "No fee set", action: "set" });
  });
  it("unpaid period that started already", () => {
    expect(feeStatus({ startDate: "2026-12-12", endDate: "2027-01-11", paymentStatus: "unpaid", amount: 80000 }, today))
      .toMatchObject({ tone: "red", label: "₹800 due since 12 Dec", action: "pay", owed: 80000 });
  });
  it("part paid shows what is left", () => {
    expect(feeStatus({ startDate: "2026-12-15", endDate: "2027-01-14", paymentStatus: "partial", amount: 80000, totalPaid: 50000 }, today))
      .toMatchObject({ tone: "red", label: "₹300 due today", owed: 30000 });
  });
  it("paid, next fee soon", () => {
    expect(feeStatus({ startDate: "2026-11-17", endDate: "2026-12-15", paymentStatus: "paid", amount: 80000 }, today))
      .toMatchObject({ tone: "amber", label: "₹800 due tomorrow", action: "renew" });
  });
  it("paid, period over", () => {
    expect(feeStatus({ startDate: "2026-11-01", endDate: "2026-11-30", paymentStatus: "paid", amount: 80000 }, today))
      .toMatchObject({ tone: "red", label: "₹800 due since 1 Dec", action: "renew" });
  });
  it("paid well ahead", () => {
    expect(feeStatus({ startDate: "2026-12-15", endDate: "2027-03-14", paymentStatus: "paid", amount: 210000 }, today))
      .toMatchObject({ tone: "green", label: "Paid till 14 Mar 2027", action: "none" });
  });
});
