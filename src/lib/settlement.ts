/**
 * Split-settlement math for disputes. The platform keeps the fee only on the
 * share that goes to the provider; everything else returns to the buyer.
 */
import { MoneyError } from "@/lib/money/minor-units";

export interface MilestoneHeld {
  provider_net_cents: number;
  platform_fee_cents: number;
}

export interface SplitResult {
  provider_amount_cents: number;
  fee_kept_cents: number;
  buyer_amount_cents: number;
}

export function computeSplit(m: MilestoneHeld, providerAmountCents: number): SplitResult {
  if (!Number.isSafeInteger(providerAmountCents) || providerAmountCents < 0) {
    throw new MoneyError("provider amount must be a non-negative integer");
  }
  if (providerAmountCents > m.provider_net_cents) {
    throw new MoneyError("provider amount exceeds the milestone payout");
  }
  const feeKept =
    m.provider_net_cents === 0
      ? 0
      : Number((BigInt(m.platform_fee_cents) * BigInt(providerAmountCents) * 2n + BigInt(m.provider_net_cents)) /
          (2n * BigInt(m.provider_net_cents)));
  const held = m.provider_net_cents + m.platform_fee_cents;
  return {
    provider_amount_cents: providerAmountCents,
    fee_kept_cents: feeKept,
    buyer_amount_cents: held - providerAmountCents - feeKept,
  };
}
