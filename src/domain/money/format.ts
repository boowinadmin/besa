import type { Locale } from "@/i18n/config";
import type { Currency } from "./currency";
import { minorToDecimalString } from "./minor-units";

const INTL_LOCALE: Record<Locale, string> = { sq: "sq-AL", en: "en-GB" };

/**
 * Format minor units for display. The decimal string is passed straight to
 * Intl (string input is exact), so no float conversion happens.
 * ALL is shown without decimals when the qindarka part is zero.
 */
export function formatMoney(amountMinor: number, currency: Currency, locale: Locale): string {
  const decimal = minorToDecimalString(amountMinor);
  const wholeOnly = currency === "ALL" && decimal.endsWith(".00");
  const formatter = new Intl.NumberFormat(INTL_LOCALE[locale], {
    style: "currency",
    currency,
    minimumFractionDigits: wholeOnly ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return formatter.format(decimal as `${number}`);
}
