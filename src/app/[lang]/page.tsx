import { Camera, Check, Code2, FileCheck2, Landmark, Megaphone, Palette, Scale, ShieldCheck, UserCheck, Video } from "lucide-react";
import Link from "next/link";

import { Money } from "@/components/deals/money";
import { Button } from "@/components/ui/button";
import { pageContext } from "@/i18n/page";
import { calculateFees } from "@/lib/fees";

const CATEGORIES = [
  ["influencer", Megaphone, "from-rose-500 to-red-700"],
  ["ugc_video", Video, "from-fuchsia-500 to-purple-700"],
  ["design", Palette, "from-amber-400 to-orange-600"],
  ["web_dev", Code2, "from-sky-500 to-indigo-700"],
  ["photography", Camera, "from-emerald-500 to-teal-700"],
] as const;
const STEP_ICONS = [FileCheck2, Landmark, Check];
const TRUST_ICONS = [ShieldCheck, UserCheck, Scale];

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang, t } = await pageContext(params);
  const h = t.home;
  const q = calculateFees({ subtotalCents: 45_000, currency: "EUR", rule: "new_marketplace" });

  return (
    <>
      <section className="bleed hero-ground -mt-8 pb-28 pt-14 text-white md:-mt-12 md:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <div className="flex flex-col gap-6">
            <span className="w-fit rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-sm font-semibold backdrop-blur">{h.eyebrow}</span>
            <h1 className="text-4xl font-extrabold leading-[1.05] md:text-6xl">{h.headline}</h1>
            <p className="max-w-xl text-lg text-white/80">{h.subhead}</p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button size="lg" asChild><Link href={`/${lang}/creators`}>{h.ctaPrimary}</Link></Button>
              <Button size="lg" variant="outline" className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white" asChild>
                <Link href={`/${lang}/escrow-link/new`}>{h.ctaSecondary}</Link>
              </Button>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-md">
            <div className="absolute -inset-2 rounded-[2rem] md:-inset-6 bg-gold/20 blur-3xl" aria-hidden="true" />
            <div className="relative rounded-3xl bg-card p-6 text-foreground shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-lg font-bold">{h.heroCard.title}</p>
                  <p className="text-sm text-muted-foreground">{h.heroCard.creator}</p>
                </div>
                <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-success/12 px-3 py-1 text-xs font-bold text-success">
                  <ShieldCheck className="size-3.5" /> {h.heroCard.status}
                </span>
              </div>
              <div className="mt-6 rounded-2xl bg-muted p-4">
                <p className="text-xs font-semibold text-muted-foreground">{h.heroCard.held}</p>
                <Money cents={q.total_buyer_payable_cents} currency="EUR" lang={lang} className="text-3xl font-extrabold tracking-tight" />
              </div>
              <ol className="mt-6 grid grid-cols-4 gap-2">
                {h.heroCard.steps.map((s, i) => (
                  <li key={s} className="flex flex-col items-center gap-2 text-center">
                    <span className={`flex size-8 items-center justify-center rounded-full text-xs font-bold ${i < 3 ? "bg-primary text-white" : "border-2 border-dashed border-primary/40 text-primary"}`}>
                      {i < 3 ? <Check className="size-4" /> : i + 1}
                    </span>
                    <span className="text-[11px] font-semibold leading-tight text-muted-foreground">{s}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-6 rounded-xl bg-secondary px-4 py-3 text-sm font-medium text-secondary-foreground">{h.heroCard.release}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="relative z-10 -mt-24 grid gap-4 sm:grid-cols-3">
        {h.highlights.map((x) => (
          <div key={x.value} className="rounded-2xl border bg-card p-6 shadow-lg">
            <p className="text-3xl font-extrabold tracking-tight text-primary">{x.value}</p>
            <p className="mt-1 text-sm font-medium text-muted-foreground">{x.label}</p>
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-6 pt-6">
        <div>
          <h2 className="text-2xl font-extrabold md:text-4xl">{h.categoriesTitle}</h2>
          <p className="mt-2 text-muted-foreground">{h.categoriesBody}</p>
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
          {CATEGORIES.map(([key, Icon, grad]) => (
            <Link key={key} href={`/${lang}/creators?category=${key}`} className="card-lift group flex flex-col gap-4 rounded-2xl border bg-card p-5">
              <span className={`flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br ${grad} text-white shadow-md`}>
                <Icon className="size-6" />
              </span>
              <span className="font-bold group-hover:text-primary">{t.categories[key]}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-6 pt-6">
        <h2 className="text-2xl font-extrabold md:text-4xl">{h.stepsTitle}</h2>
        <ol className="grid gap-4 md:grid-cols-3">
          {h.steps.map((step, i) => {
            const Icon = STEP_ICONS[i] ?? Check;
            return (
              <li key={step.title} className="relative flex flex-col gap-3 overflow-hidden rounded-2xl border bg-card p-6">
                <span className="absolute -right-2 -top-6 text-8xl font-extrabold text-primary/6" aria-hidden="true">{i + 1}</span>
                <span className="flex size-11 items-center justify-center rounded-xl bg-secondary text-primary"><Icon className="size-5" /></span>
                <h3 className="text-lg font-bold">{step.title}</h3>
                <p className="text-sm text-muted-foreground">{step.body}</p>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="grid gap-6 pt-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <h2 className="text-2xl font-extrabold md:text-4xl">{h.feesTitle}</h2>
          <dl className="flex flex-col gap-3">
            {h.fees.map((f) => (
              <div key={f.label} className="flex items-center justify-between gap-4 rounded-2xl border bg-card px-5 py-4">
                <dt className="text-sm font-medium text-muted-foreground">{f.label}</dt>
                <dd className="text-right font-extrabold">{f.value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="rounded-3xl bg-plum p-7 text-white">
          <p className="text-sm font-bold text-gold">{h.feeExampleTitle}</p>
          <dl className="mt-5 flex flex-col gap-3 text-sm">
            <div className="flex justify-between gap-4"><dt className="text-white/70">{h.feeExampleDeal}</dt><dd><Money cents={q.subtotal_cents} currency="EUR" lang={lang} /></dd></div>
            <div className="flex justify-between gap-4"><dt className="text-white/70">{h.feeExampleFee}</dt><dd><Money cents={q.platform_fee_cents} currency="EUR" lang={lang} /></dd></div>
            <div className="flex items-baseline justify-between gap-4 border-t border-white/15 pt-4">
              <dt className="font-semibold">{h.feeExampleTotal}</dt>
              <dd><Money cents={q.total_buyer_payable_cents} currency="EUR" lang={lang} className="text-3xl font-extrabold" /></dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="flex flex-col gap-6 pt-6">
        <h2 className="text-2xl font-extrabold md:text-4xl">{h.trustTitle}</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {h.trust.map((x, i) => {
            const Icon = TRUST_ICONS[i] ?? ShieldCheck;
            return (
              <div key={x.title} className="flex flex-col gap-3 rounded-2xl border bg-card p-6">
                <span className="flex size-11 items-center justify-center rounded-xl bg-gold/20 text-[oklch(0.5_0.12_70)]"><Icon className="size-5" /></span>
                <h3 className="text-lg font-bold">{x.title}</h3>
                <p className="text-sm text-muted-foreground">{x.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mt-6 flex flex-col items-start gap-5 rounded-3xl bg-gradient-to-br from-primary to-[oklch(0.4_0.17_355)] p-8 text-white md:flex-row md:items-center md:justify-between md:p-12">
        <div>
          <h2 className="text-2xl font-extrabold md:text-4xl">{h.ctaTitle}</h2>
          <p className="mt-2 max-w-xl text-white/85">{h.ctaBody}</p>
        </div>
        <Button size="lg" className="bg-white text-primary shadow-none hover:bg-white/90" asChild>
          <Link href={`/${lang}/creators`}>{h.ctaPrimary}</Link>
        </Button>
      </section>
    </>
  );
}
