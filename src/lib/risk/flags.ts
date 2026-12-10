/** Anti-collusion rules. Pure: the server gathers the facts, this decides the flags. */
export type FlagKind = "shared_ip" | "shared_iban" | "high_value_new_account";

/** Deals above €500 on an account younger than this are flagged. */
export const HIGH_VALUE_CENTS = 50_000;
export const NEW_ACCOUNT_DAYS = 7;

export interface RiskFacts {
  subtotalCents: number;
  currency: "EUR" | "ALL";
  /** Rough EUR value of 1 ALL in cents per 100 ALL-cents, for thresholds only. */
  buyerIpHashes: readonly string[];
  providerIpHashes: readonly string[];
  buyerIbanHashes: readonly string[];
  providerIbanHashes: readonly string[];
  buyerCreatedAt: Date;
  providerCreatedAt: Date;
  now: Date;
}

/** ASSUMPTION: 1 EUR ≈ 100 ALL for flag thresholds (display/risk only, never settlement). */
export function toEurCents(cents: number, currency: "EUR" | "ALL"): number {
  return currency === "EUR" ? cents : Math.floor(cents / 100);
}

function overlaps(a: readonly string[], b: readonly string[]): string[] {
  const set = new Set(a);
  return [...new Set(b.filter((x) => set.has(x)))];
}

export function evaluateFlags(f: RiskFacts): { kind: FlagKind; details: Record<string, unknown> }[] {
  const flags: { kind: FlagKind; details: Record<string, unknown> }[] = [];
  const ips = overlaps(f.buyerIpHashes, f.providerIpHashes);
  if (ips.length) flags.push({ kind: "shared_ip", details: { matches: ips.length } });
  const ibans = overlaps(f.buyerIbanHashes, f.providerIbanHashes);
  if (ibans.length) flags.push({ kind: "shared_iban", details: { matches: ibans.length } });
  const ageDays = (d: Date) => (f.now.getTime() - d.getTime()) / 86_400_000;
  const youngest = Math.min(ageDays(f.buyerCreatedAt), ageDays(f.providerCreatedAt));
  const value = toEurCents(f.subtotalCents, f.currency);
  if (value > HIGH_VALUE_CENTS && youngest < NEW_ACCOUNT_DAYS) {
    flags.push({ kind: "high_value_new_account", details: { value_eur_cents: value, account_age_days: Math.floor(youngest) } });
  }
  return flags;
}
