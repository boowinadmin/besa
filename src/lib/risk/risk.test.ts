import { describe, expect, it } from "vitest";

import { computeSplit } from "@/lib/settlement";
import { evaluateFlags } from "./flags";
import { containsContact, redactContacts } from "./redact";

describe("contact redaction", () => {
  it("masks phones, emails and messenger links", () => {
    expect(redactContacts("Më shkruaj +355 69 123 4567 ose klea@gmail.com")).toBe("Më shkruaj [•••] ose [•••]");
    expect(redactContacts("WhatsApp wa.me/355691234567")).not.toMatch(/\d{7}/);
    expect(containsContact("Postimi del më 12.12, çmimi 300 euro")).toBe(false);
  });
});

describe("collusion flags", () => {
  const base = {
    subtotalCents: 10_000,
    currency: "EUR" as const,
    buyerIpHashes: ["a"],
    providerIpHashes: ["b"],
    buyerIbanHashes: [],
    providerIbanHashes: ["x"],
    buyerCreatedAt: new Date("2026-01-01"),
    providerCreatedAt: new Date("2026-01-01"),
    now: new Date("2026-12-10"),
  };
  it("flags nothing for a normal deal", () => expect(evaluateFlags(base)).toEqual([]));
  it("flags shared IP and IBAN", () => {
    const kinds = evaluateFlags({ ...base, providerIpHashes: ["a"], buyerIbanHashes: ["x"] }).map((f) => f.kind);
    expect(kinds).toEqual(["shared_ip", "shared_iban"]);
  });
  it("flags deals over €500 on brand-new accounts", () => {
    const f = evaluateFlags({ ...base, subtotalCents: 50_001, buyerCreatedAt: new Date("2026-12-08") });
    expect(f.map((x) => x.kind)).toEqual(["high_value_new_account"]);
    expect(evaluateFlags({ ...base, subtotalCents: 50_000, buyerCreatedAt: new Date("2026-12-08") })).toEqual([]);
  });
});

describe("split settlement", () => {
  it("keeps the fee only on the provider share", () => {
    expect(computeSplit({ provider_net_cents: 18_000, platform_fee_cents: 2_160 }, 9_000)).toEqual({
      provider_amount_cents: 9_000,
      fee_kept_cents: 1_080,
      buyer_amount_cents: 10_080,
    });
    const all = computeSplit({ provider_net_cents: 18_000, platform_fee_cents: 2_160 }, 0);
    expect(all.buyer_amount_cents).toBe(20_160);
    expect(() => computeSplit({ provider_net_cents: 100, platform_fee_cents: 12 }, 101)).toThrow();
  });
});
