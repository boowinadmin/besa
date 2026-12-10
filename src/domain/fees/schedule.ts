import type { Currency } from "@/domain/money/currency";

export const FEE_PAYERS = ["buyer", "seller", "split"] as const;
export type FeePayer = (typeof FEE_PAYERS)[number];

export interface FeeSchedule {
  /** Percentage fee in basis points (100 bps = 1%). */
  rateBps: number;
  /** Minimum fee per currency, in minor units. */
  minFeeMinor: Record<Currency, number>;
  /** Optional maximum fee per currency, in minor units. */
  maxFeeMinor?: Partial<Record<Currency, number>>;
}

/**
 * ASSUMPTION (pending product decision): 5% platform fee, minimum €2 / 200 L.
 * Change here only; the engine and ledger read from this schedule.
 */
export const DEFAULT_FEE_SCHEDULE: FeeSchedule = {
  rateBps: 500,
  minFeeMinor: { EUR: 200, ALL: 20_000 },
};

/** ASSUMPTION: the buyer pays the fee on top of the deal price by default. */
export const DEFAULT_FEE_PAYER: FeePayer = "buyer";
