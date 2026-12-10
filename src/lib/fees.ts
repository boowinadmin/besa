/**
 * Fee engine. Pure, integer-only. The server decides the rule from the
 * database (never from client input) and stores the returned line items.
 */
import type { Currency } from "@/lib/money/currency";
import { applyBasisPoints, assertNonNegative, MoneyError } from "@/lib/money/minor-units";

export const FEE_RULES = ["new_marketplace", "repeat", "escrow_link"] as const;
export type FeeRule = (typeof FEE_RULES)[number];

export const FEE_PAYERS = ["buyer", "provider", "split"] as const;
export type FeePayer = (typeof FEE_PAYERS)[number];

export const FEE_RATE_BPS: Record<FeeRule, number> = {
  new_marketplace: 1200,
  repeat: 400,
  escrow_link: 250,
};

/** Escrow-link minimum: €5, or 500 L for lek deals. */
export const ESCROW_LINK_MIN_FEE_CENTS: Record<Currency, number> = { EUR: 500, ALL: 50_000 };

export interface FeeInput {
  subtotalCents: number;
  currency: Currency;
  rule: FeeRule;
  /** Only escrow links may choose; marketplace rules are always buyer-paid. */
  feePayer?: FeePayer;
}

export interface FeeBreakdown {
  rule: FeeRule;
  feePayer: FeePayer;
  rateBps: number;
  subtotal_cents: number;
  platform_fee_cents: number;
  buyer_fee_cents: number;
  provider_fee_cents: number;
  total_buyer_payable_cents: number;
  provider_net_payout_cents: number;
}

/** Marketplace rule: 4% once the pair has at least one RELEASED deal, else 12%. */
export function marketplaceRule(completedDealsBetweenPair: number): FeeRule {
  return completedDealsBetweenPair >= 1 ? "repeat" : "new_marketplace";
}

function share(fee: number, payer: FeePayer): { buyer: number; provider: number } {
  if (payer === "buyer") return { buyer: fee, provider: 0 };
  if (payer === "provider") return { buyer: 0, provider: fee };
  const buyer = Math.floor(fee / 2);
  return { buyer, provider: fee - buyer };
}

export function calculateFees(input: FeeInput): FeeBreakdown {
  const subtotal = assertNonNegative(input.subtotalCents, "subtotal");
  if (subtotal === 0) throw new MoneyError("subtotal must be greater than zero");
  const rateBps = FEE_RATE_BPS[input.rule];
  const feePayer: FeePayer = input.rule === "escrow_link" ? (input.feePayer ?? "buyer") : "buyer";

  let fee = applyBasisPoints(subtotal, rateBps);
  if (input.rule === "escrow_link") fee = Math.max(fee, ESCROW_LINK_MIN_FEE_CENTS[input.currency]);

  const split = share(fee, feePayer);
  const total = subtotal + split.buyer;
  const net = subtotal - split.provider;
  if (net <= 0) throw new MoneyError("fee exceeds the provider's payout");
  if (total !== net + fee) throw new MoneyError("fee invariant violated");

  return {
    rule: input.rule,
    feePayer,
    rateBps,
    subtotal_cents: subtotal,
    platform_fee_cents: fee,
    buyer_fee_cents: split.buyer,
    provider_fee_cents: split.provider,
    total_buyer_payable_cents: total,
    provider_net_payout_cents: net,
  };
}

/**
 * Split a deal subtotal (and its net payout) across milestones by basis
 * points. Rounding remainder goes to the last milestone so sums are exact.
 */
export function allocateByBps(totalCents: number, bpsList: readonly number[]): number[] {
  const sum = bpsList.reduce((a, b) => a + b, 0);
  if (sum !== 10_000) throw new MoneyError("milestone percentages must add up to 100%");
  const parts = bpsList.map((bps) => Number((BigInt(totalCents) * BigInt(bps)) / 10_000n));
  const diff = totalCents - parts.reduce((a, b) => a + b, 0);
  parts[parts.length - 1] = (parts.at(-1) ?? 0) + diff;
  return parts;
}
