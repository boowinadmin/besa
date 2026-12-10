import { describe, expect, it } from "vitest";

import { MoneyError } from "@/domain/money/minor-units";
import { quoteFees } from "./fee-engine";

describe("fee engine", () => {
  it("buyer pays the fee on top", () => {
    const q = quoteFees({ amountMinor: 10_000, currency: "EUR", feePayer: "buyer" });
    expect(q).toMatchObject({ platformFeeMinor: 500, buyerTotalMinor: 10_500, sellerPayoutMinor: 10_000 });
  });

  it("seller pays the fee out of the payout", () => {
    const q = quoteFees({ amountMinor: 10_000, currency: "EUR", feePayer: "seller" });
    expect(q).toMatchObject({ buyerTotalMinor: 10_000, sellerPayoutMinor: 9_500 });
  });

  it("split gives the odd unit to the seller side", () => {
    const q = quoteFees({ amountMinor: 10_020, currency: "EUR", feePayer: "split" });
    expect(q.platformFeeMinor).toBe(501);
    expect(q.buyerFeeShareMinor + q.sellerFeeShareMinor).toBe(501);
    expect(q.buyerFeeShareMinor).toBe(250);
  });

  it("applies the per-currency minimum", () => {
    expect(quoteFees({ amountMinor: 1_000, currency: "EUR" }).platformFeeMinor).toBe(200);
    expect(quoteFees({ amountMinor: 100_000, currency: "ALL" }).platformFeeMinor).toBe(20_000);
  });

  it("keeps the ledger invariant for many amounts", () => {
    for (let amount = 50_000; amount < 2_000_000; amount += 7_919) {
      for (const feePayer of ["buyer", "seller", "split"] as const) {
        const q = quoteFees({ amountMinor: amount, currency: "ALL", feePayer });
        expect(q.buyerTotalMinor).toBe(q.sellerPayoutMinor + q.platformFeeMinor);
        expect(Number.isInteger(q.platformFeeMinor)).toBe(true);
      }
    }
  });

  it("rejects zero, floats, and fees larger than the deal when seller pays", () => {
    expect(() => quoteFees({ amountMinor: 0, currency: "EUR" })).toThrow(MoneyError);
    expect(() => quoteFees({ amountMinor: 99.5, currency: "EUR" })).toThrow(MoneyError);
    expect(() => quoteFees({ amountMinor: 150, currency: "EUR", feePayer: "seller" })).toThrow(MoneyError);
  });
});
