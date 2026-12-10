import { describe, expect, it } from "vitest";

import { ManualBankTransferProvider } from "./manual-bank-provider";
import { extractReferenceCode, generateBioCode, normalizeReferenceCode, referenceCodeFor } from "./reference-code";

const provider = new ManualBankTransferProvider({
  beneficiaryName: "BesaEscrow sh.p.k.",
  bankName: "Test Bank",
  swiftBic: "TESTALTR",
  ibanByCurrency: { ALL: "AL47212110090000000235698741", EUR: "AL35202111090000000001234567" },
  referenceSecret: "test-secret",
});
const created = new Date("2026-12-10T12:00:00Z");

describe("reference codes", () => {
  it("are deterministic per deal and well-formed", () => {
    const a = referenceCodeFor("deal-1", 2026, "s");
    expect(a).toBe(referenceCodeFor("deal-1", 2026, "s"));
    expect(a).not.toBe(referenceCodeFor("deal-2", 2026, "s"));
    expect(a).not.toBe(referenceCodeFor("deal-1", 2026, "s", 1));
    expect(a).toMatch(/^ESC-2026-[0-9A-HJKMNP-TV-Z]{6}$/);
  });

  it("survive retyping and catch typos", () => {
    for (let i = 0; i < 300; i++) {
      const code = referenceCodeFor(`deal-${i}`, 2026, "s");
      expect(normalizeReferenceCode(code.toLowerCase().replace(/-/g, " "))).toBe(code);
      const last = code.at(-2) === "0" ? "1" : "0";
      expect(normalizeReferenceCode(`${code.slice(0, -2)}${last}${code.slice(-1)}`)).toBeNull();
    }
  });

  it("are found inside a bank description", () => {
    const code = referenceCodeFor("x", 2026, "s");
    expect(extractReferenceCode(`Pagese fushata ${code.toLowerCase()} faleminderit`)).toBe(code);
  });

  it("bio codes look like BESA-4829", () => expect(generateBioCode()).toMatch(/^BESA-\d{4}$/));
});

describe("ManualBankTransferProvider", () => {
  it("routes ALL over IPSA and EUR over SEPA with a 48h deadline", () => {
    const all = provider.createEscrowIntent({ dealId: "d", currency: "ALL", amountCents: 100, createdAt: created });
    expect(all.rail).toBe("IPSA");
    expect(all.bank.iban).toBe("AL47212110090000000235698741");
    expect(all.expiresAt.toISOString()).toBe("2026-12-12T12:00:00.000Z");
    expect(provider.createEscrowIntent({ dealId: "d", currency: "EUR", amountCents: 1, createdAt: created }).rail).toBe("SEPA");
  });

  it("confirms only exact reference, currency and amount", () => {
    const e = provider.createEscrowIntent({ dealId: "d", currency: "EUR", amountCents: 22_400, createdAt: created });
    const t = { currency: "EUR" as const, amountCents: 22_400, description: `ref ${e.referenceCode}`, bankTransactionId: "1" };
    expect(provider.confirmFunding(e, t).status).toBe("matched");
    expect(provider.confirmFunding(e, { ...t, amountCents: 22_399 }).status).toBe("amount_mismatch");
    expect(provider.confirmFunding(e, { ...t, currency: "ALL" }).status).toBe("currency_mismatch");
    expect(provider.confirmFunding(e, { ...t, description: "no code" }).status).toBe("reference_not_found");
  });

  it("queues payouts for manual sending", () => {
    expect(
      provider.triggerPayout({ payoutId: "p", currency: "ALL", amountCents: 1, iban: "x", accountHolderName: "y", reference: "z" })
    ).toEqual({ status: "pending_manual", rail: "IPSA" });
  });
});
