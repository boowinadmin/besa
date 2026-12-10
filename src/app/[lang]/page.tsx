import Link from "next/link";

import { Money } from "@/components/deals/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { pageContext } from "@/i18n/page";
import { calculateFees } from "@/lib/fees";

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang, t } = await pageContext(params);
  const q = calculateFees({ subtotalCents: 30_000, currency: "EUR", rule: "new_marketplace" });

  return (
    <>
      <section className="grid items-center gap-8 lg:grid-cols-[1fr_360px] lg:gap-16">
        <div className="flex flex-col gap-5">
          <Badge variant="secondary">{t.home.eyebrow}</Badge>
          <h1 className="text-3xl font-bold tracking-tight text-balance md:text-5xl">{t.home.headline}</h1>
          <p className="max-w-2xl text-base text-muted-foreground md:text-lg">{t.home.subhead}</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button size="lg" asChild><Link href={`/${lang}/creators`}>{t.home.ctaPrimary}</Link></Button>
            <Button size="lg" variant="outline" asChild><Link href={`/${lang}/escrow-link/new`}>{t.home.ctaSecondary}</Link></Button>
          </div>
        </div>
        <Card>
          <CardHeader><CardTitle className="text-sm text-muted-foreground">{t.home.feeExampleTitle}</CardTitle></CardHeader>
          <CardContent>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">{t.home.feeExampleDeal}</dt><dd><Money cents={q.subtotal_cents} currency="EUR" lang={lang} /></dd></div>
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">{t.home.feeExampleFee}</dt><dd><Money cents={q.platform_fee_cents} currency="EUR" lang={lang} /></dd></div>
              <div className="flex justify-between gap-4 border-t pt-2 font-semibold"><dt>{t.home.feeExampleTotal}</dt><dd><Money cents={q.total_buyer_payable_cents} currency="EUR" lang={lang} /></dd></div>
            </dl>
          </CardContent>
        </Card>
      </section>

      <section className="flex flex-col gap-6">
        <h2 className="text-xl font-semibold md:text-2xl">{t.home.stepsTitle}</h2>
        <ol className="grid gap-4 md:grid-cols-3">
          {t.home.steps.map((step, i) => (
            <li key={step.title} className="rounded-xl border p-5">
              <span className="text-sm font-semibold text-primary">0{i + 1}</span>
              <h3 className="mt-2 font-medium">{step.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold md:text-2xl">{t.home.feesTitle}</h2>
        <dl className="grid gap-3 md:grid-cols-3">
          {t.home.fees.map((f) => (
            <div key={f.label} className="rounded-xl border p-5">
              <dt className="text-sm text-muted-foreground">{f.label}</dt>
              <dd className="mt-1 text-lg font-semibold">{f.value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
