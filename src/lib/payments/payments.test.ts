import { describe, expect, it } from "vitest";

import { ManualBankProvider } from "./manual-bank-provider";
import { extractReferenceCode, generateReferenceCode, normalizeReferenceCode } from "./reference-code";

const provider = new ManualBankProvider(
  {
    beneficiaryName: "BesaEscrow",
    bankName: "Test Bank",
    swiftBic: "TESTALTR",
    ibanByCurrency: { ALL: "AL47212110090000000235698741", EUR: "AL35202111090000000001234567" },
  },
  () => new Date("2026-12-10T12:00:00Z")
);

describe("reference codes", () => {
  it("generates valid, normalizable codes", () => {
    for (let i = 0; i < 500; i++) {
      const code = generateReferenceCode();
      expect(code).toMatch(/^BESA-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);
      expect(normalizeReferenceCode(code.toLowerCase().replace(/-/g, " "))).toBe(code);
    }
  });

  it("catches single-character typos", () => {
    const code = generateReferenceCode();
    const last = code.at(-2) === "0" ? "1" : "0";
    const typo = `${code.slice(0, -2)}${last}${code.slice(-1)}`;
    expect(normalizeReferenceCode(typo)).toBeNull();
  });

  it("finds the code inside a bank description", () => {
    const code = generateReferenceCode();
    expect(extractReferenceCode(`Pagese per fushaten ${code.toLowerCase()} faleminderit`)).toBe(code);
  });
});

describe("manual bank provider", () => {
  it("routes ALL over IPSA and EUR over SEPA", () => {
    expect(provider.createFundingInstructions({ escrowId: "e", currency: "ALL", amountMinor: 1 }).rail).toBe("IPSA");
    expect(provider.createFundingInstructions({ escrowId: "e", currency: "EUR", amountMinor: 1 }).rail).toBe("SEPA");
  });

  it("matches only exact reference, currency and amount", () => {
    const expected = provider.createFundingInstructions({ escrowId: "e", currency: "EUR", amountMinor: 10_500 });
    const base = { currency: "EUR" as const, amountMinor: 10_500, bankTransactionId: "t", receivedAt: new Date() };
    const description = `Ref ${expected.referenceCode}`;
    expect(provider.matchIncomingTransfer(expected, { ...base, description }).status).toBe("matched");
    expect(provider.matchIncomingTransfer(expected, { ...base, description, amountMinor: 10_499 }).status).toBe(
      "amount_mismatch"
    );
    expect(provider.matchIncomingTransfer(expected, { ...base, description, currency: "ALL" }).status).toBe(
      "currency_mismatch"
    );
    expect(provider.matchIncomingTransfer(expected, { ...base, description: "no code" }).status).toBe(
      "reference_not_found"
    );
  });
});
