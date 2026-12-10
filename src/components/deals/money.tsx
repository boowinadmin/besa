import type { Locale } from "@/i18n/config";
import type { Currency } from "@/lib/money/currency";
import { formatMoney } from "@/lib/money/format";

export function Money({ cents, currency, lang, className }: { cents: number; currency: Currency; lang: Locale; className?: string }) {
  return <span className={`tabular-nums ${className ?? ""}`}>{formatMoney(cents, currency, lang)}</span>;
}

export function fmtDate(iso: string | null | undefined, lang: Locale, withTime = false): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat(lang === "sq" ? "sq-AL" : "en-GB", {
    dateStyle: "medium",
    ...(withTime ? { timeStyle: "short" } : {}),
    timeZone: "Europe/Tirane",
  }).format(new Date(iso));
}
