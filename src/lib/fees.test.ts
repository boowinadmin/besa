import { describe, expect, it } from "vitest";

import { allocateByBps, calculateFees, marketplaceRule } from "./fees";
import { MoneyError } from "./money/minor-units";

describe("fee engine", () => {
  it("new marketplace deal: 12% buyer fee, 0% provider fee", () => {
    const f = calculateFees({ subtotalCents: 20_000, currency: "EUR", rule: "new_marketplace" });
    expect(f).toMatchObject({
      subtotal_cents: 20_000,
      platform_fee_cents: 2_400,
      total_buyer_payable_cents: 22_400,
      provider_net_payout_cents: 20_000,
    });
  });

  it("repeat pair drops to 4%", () => {
    expect(marketplaceRule(0)).toBe("new_marketplace");
    expect(marketplaceRule(1)).toBe("repeat");
    expect(calculateFees({ subtotalCents: 20_000, currency: "EUR", rule: "repeat" }).platform_fee_cents).toBe(800);
  });

  it("marketplace rules ignore a client-chosen fee payer", () => {
    const f = calculateFees({ subtotalCents: 10_000, currency: "EUR", rule: "new_marketplace", feePayer: "provider" });
    expect(f.provider_fee_cents).toBe(0);
  });

  it("escrow link: 2.5% with €5 minimum and configurable payer", () => {
    expect(calculateFees({ subtotalCents: 10_000, currency: "EUR", rule: "escrow_link" }).platform_fee_cents).toBe(500);
    expect(calculateFees({ subtotalCents: 100_000, currency: "EUR", rule: "escrow_link" }).platform_fee_cents).toBe(2_500);
    const p = calculateFees({ subtotalCents: 100_000, currency: "EUR", rule: "escrow_link", feePayer: "provider" });
    expect(p).toMatchObject({ total_buyer_payable_cents: 100_000, provider_net_payout_cents: 97_500 });
    const s = calculateFees({ subtotalCents: 100_100, currency: "EUR", rule: "escrow_link", feePayer: "split" });
    expect(s.platform_fee_cents).toBe(2_503);
    expect([s.buyer_fee_cents, s.provider_fee_cents]).toEqual([1_251, 1_252]);
  });

  it("lek escrow links have a 500 L minimum", () => {
    expect(calculateFees({ subtotalCents: 200_000, currency: "ALL", rule: "escrow_link" }).platform_fee_cents).toBe(50_000);
  });

  it("rounds half up to the cent", () => {
    expect(calculateFees({ subtotalCents: 1_005, currency: "EUR", rule: "repeat" }).platform_fee_cents).toBe(40); // 40.2
    expect(calculateFees({ subtotalCents: 1_013, currency: "EUR", rule: "repeat" }).platform_fee_cents).toBe(41); // 40.52
  });

  it("always satisfies total = net + fee", () => {
    for (let s = 100; s < 5_000_000; s += 9_973)
      for (const rule of ["new_marketplace", "repeat", "escrow_link"] as const)
        for (const feePayer of ["buyer", "provider", "split"] as const) {
          if (rule === "escrow_link" && feePayer !== "buyer" && s <= 500) continue;
          const f = calculateFees({ subtotalCents: s, currency: "EUR", rule, feePayer });
          expect(f.total_buyer_payable_cents).toBe(f.provider_net_payout_cents + f.platform_fee_cents);
        }
  });

  it("rejects zero, floats and fees larger than the payout", () => {
    expect(() => calculateFees({ subtotalCents: 0, currency: "EUR", rule: "repeat" })).toThrow(MoneyError);
    expect(() => calculateFees({ subtotalCents: 10.5, currency: "EUR", rule: "repeat" })).toThrow(MoneyError);
    expect(() =>
      calculateFees({ subtotalCents: 400, currency: "EUR", rule: "escrow_link", feePayer: "provider" })
    ).toThrow(MoneyError);
  });

  it("allocates milestones exactly", () => {
    expect(allocateByBps(100_001, [3000, 4000, 3000])).toEqual([30_000, 40_000, 30_001]);
    expect(() => allocateByBps(100, [5000, 4000])).toThrow(MoneyError);
  });
});
