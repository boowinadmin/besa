import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { quoteFees } from "@/domain/fees/fee-engine";
import { formatMoney } from "@/domain/money/format";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";

/** Live example driven by the real fee engine, so the marketing page can't drift from pricing. */
export function FeeExampleCard({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  const quote = quoteFees({ amountMinor: 3_000_000, currency: "ALL" });
  const rows = [
    [dict.home.feeExampleDeal, quote.amountMinor],
    [dict.home.feeExampleFee, quote.platformFeeMinor],
  ] as const;

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-sm text-muted-foreground">{dict.home.feeExampleTitle}</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="space-y-2 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="tabular-nums">{formatMoney(value, quote.currency, lang)}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-4 border-t pt-2 font-semibold">
            <dt>{dict.home.feeExampleTotal}</dt>
            <dd className="tabular-nums">{formatMoney(quote.buyerTotalMinor, quote.currency, lang)}</dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  );
}
