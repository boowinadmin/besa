import type { Currency } from "@/domain/money/currency";
import { addMinor, applyBasisPoints, assertNonNegative, MoneyError, subtractMinor } from "@/domain/money/minor-units";
import { DEFAULT_FEE_PAYER, DEFAULT_FEE_SCHEDULE, type FeePayer, type FeeSchedule } from "./schedule";

export interface FeeQuoteInput {
  /** Agreed deal price in minor units. */
  amountMinor: number;
  currency: Currency;
  feePayer?: FeePayer;
  schedule?: FeeSchedule;
}

export interface FeeQuote {
  amountMinor: number;
  currency: Currency;
  feePayer: FeePayer;
  platformFeeMinor: number;
  buyerFeeShareMinor: number;
  sellerFeeShareMinor: number;
  /** What the buyer must transfer into escrow. */
  buyerTotalMinor: number;
  /** What the seller receives on release (the pass-through amount). */
  sellerPayoutMinor: number;
}

export function computePlatformFee(amountMinor: number, currency: Currency, schedule: FeeSchedule): number {
  const pct = applyBasisPoints(amountMinor, schedule.rateBps);
  const withMin = Math.max(pct, schedule.minFeeMinor[currency]);
  const cap = schedule.maxFeeMinor?.[currency];
  return cap === undefined ? withMin : Math.min(withMin, cap);
}

function splitFee(fee: number, payer: FeePayer): { buyer: number; seller: number } {
  if (payer === "buyer") return { buyer: fee, seller: 0 };
  if (payer === "seller") return { buyer: 0, seller: fee };
  const buyer = Math.floor(fee / 2);
  return { buyer, seller: fee - buyer };
}

/**
 * Pure, integer-only fee quote. Invariant (checked):
 *   buyerTotal === sellerPayout + platformFee
 * which is exactly how a funding ledger entry splits pass-through vs fee.
 */
export function quoteFees(input: FeeQuoteInput): FeeQuote {
  const amountMinor = assertNonNegative(input.amountMinor);
  if (amountMinor === 0) throw new MoneyError("amount must be greater than zero");
  const feePayer = input.feePayer ?? DEFAULT_FEE_PAYER;
  const schedule = input.schedule ?? DEFAULT_FEE_SCHEDULE;

  const platformFeeMinor = computePlatformFee(amountMinor, input.currency, schedule);
  const share = splitFee(platformFeeMinor, feePayer);
  const buyerTotalMinor = addMinor(amountMinor, share.buyer);
  const sellerPayoutMinor = subtractMinor(amountMinor, share.seller);

  if (sellerPayoutMinor <= 0) {
    throw new MoneyError("fee exceeds the seller's share of the deal amount");
  }
  if (buyerTotalMinor !== sellerPayoutMinor + platformFeeMinor) {
    throw new MoneyError("fee quote invariant violated");
  }

  return {
    amountMinor,
    currency: input.currency,
    feePayer,
    platformFeeMinor,
    buyerFeeShareMinor: share.buyer,
    sellerFeeShareMinor: share.seller,
    buyerTotalMinor,
    sellerPayoutMinor,
  };
}
