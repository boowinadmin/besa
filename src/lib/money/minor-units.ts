/**
 * Integer-only helpers for money in minor units. Every function throws on
 * non-integer or unsafe input so float math can never leak into balances.
 */
export class MoneyError extends Error {
  override name = "MoneyError";
}

export function assertMinorUnits(value: number, label = "amount"): number {
  if (!Number.isSafeInteger(value)) {
    throw new MoneyError(`${label} must be a safe integer in minor units, got ${value}`);
  }
  return value;
}

export function assertNonNegative(value: number, label = "amount"): number {
  assertMinorUnits(value, label);
  if (value < 0) throw new MoneyError(`${label} must be >= 0, got ${value}`);
  return value;
}

export function addMinor(...values: number[]): number {
  const total = values.reduce((sum, v) => sum + assertMinorUnits(v), 0);
  return assertMinorUnits(total, "sum");
}

export function subtractMinor(a: number, b: number): number {
  return assertMinorUnits(assertMinorUnits(a) - assertMinorUnits(b), "difference");
}

/**
 * Multiply by a basis-point rate (1 bps = 0.01%) using integer math only,
 * rounding half up. Uses BigInt for the intermediate product to avoid overflow.
 */
export function applyBasisPoints(amountMinor: number, bps: number): number {
  assertNonNegative(amountMinor);
  assertNonNegative(bps, "bps");
  const product = BigInt(amountMinor) * BigInt(bps);
  const rounded = (product + 5_000n) / 10_000n;
  return assertMinorUnits(Number(rounded), "fee");
}

/**
 * Parse a user-entered decimal string ("1234.5", "1234,50") into minor units
 * without ever going through a float.
 */
export function parseDecimalToMinor(input: string): number {
  const normalized = input.trim().replace(/\s/g, "").replace(",", ".");
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(normalized);
  if (!match) throw new MoneyError(`Invalid amount: "${input}"`);
  const whole = match[1] ?? "0";
  const fraction = (match[2] ?? "").padEnd(2, "0");
  return assertMinorUnits(Number(BigInt(whole) * 100n + BigInt(fraction)), "parsed amount");
}

/** Render minor units as a plain decimal string ("1234.50") for Intl formatting. */
export function minorToDecimalString(amountMinor: number): string {
  assertMinorUnits(amountMinor);
  const negative = amountMinor < 0;
  const abs = BigInt(Math.abs(amountMinor));
  const whole = abs / 100n;
  const fraction = (abs % 100n).toString().padStart(2, "0");
  return `${negative ? "-" : ""}${whole}.${fraction}`;
}
