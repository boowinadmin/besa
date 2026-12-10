/**
 * Supported settlement currencies. Amounts are always stored as integers in
 * the currency's minor unit (EUR cents, ALL qindarka) — never as floats.
 */
export const CURRENCIES = ["EUR", "ALL"] as const;
export type Currency = (typeof CURRENCIES)[number];

/** Minor units per major unit (ISO 4217 exponent 2 for both EUR and ALL). */
export const MINOR_UNIT_FACTOR: Record<Currency, number> = {
  EUR: 100,
  ALL: 100,
};

export function isCurrency(value: string): value is Currency {
  return (CURRENCIES as readonly string[]).includes(value);
}
