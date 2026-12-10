import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Currency } from "@/lib/money/currency";
import { Money } from "./money";

interface Fees {
  currency: Currency;
  subtotal_cents: number;
  platform_fee_cents: number;
  total_buyer_payable_cents: number;
  provider_net_payout_cents: number;
  fee_rule?: "new_marketplace" | "repeat" | "escrow_link";
}

/** The four explicit line items, always shown together. */
export function FeeBreakdown({ f, lang, t }: { f: Fees; lang: Locale; t: Dictionary }) {
  const rows: [string, number, boolean?][] = [
    [t.fees.subtotal, f.subtotal_cents],
    [`${t.fees.platformFee}${f.fee_rule ? ` · ${t.fees.rules[f.fee_rule]}` : ""}`, f.platform_fee_cents],
    [t.fees.buyerPays, f.total_buyer_payable_cents, true],
    [t.fees.providerGets, f.provider_net_payout_cents],
  ];
  return (
    <dl className="space-y-2 text-sm">
      {rows.map(([label, cents, strong]) => (
        <div key={label} className={`flex justify-between gap-4 ${strong ? "border-t pt-2 font-semibold" : ""}`}>
          <dt className={strong ? "" : "text-muted-foreground"}>{label}</dt>
          <dd><Money cents={cents} currency={f.currency} lang={lang} /></dd>
        </div>
      ))}
    </dl>
  );
}
