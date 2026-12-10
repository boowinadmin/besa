import { z } from "zod";

import { CURRENCIES } from "@/domain/money/currency";
import { MoneyError, parseDecimalToMinor } from "@/domain/money/minor-units";

export const currencySchema = z.enum(CURRENCIES);

/** Integer minor units, bounded to what Postgres bigint and JS can both hold exactly. */
export const minorUnitsSchema = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);

/** Accepts a user-typed decimal string ("1500", "1500,50") and yields minor units. */
export const decimalAmountSchema = z
  .string()
  .trim()
  .min(1)
  .transform((value, ctx) => {
    try {
      return parseDecimalToMinor(value);
    } catch (error) {
      ctx.addIssue({ code: "custom", message: error instanceof MoneyError ? error.message : "Invalid amount" });
      return z.NEVER;
    }
  })
  .pipe(minorUnitsSchema.positive());
