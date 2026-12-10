import { notFound } from "next/navigation";

import { FeeExampleCard } from "@/components/site/fee-example-card";
import { SiteHeader } from "@/components/site/site-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  return (
    <>
      <SiteHeader lang={lang} dict={dict} />
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-12 px-4 py-10 md:px-6 md:py-16 lg:py-24">
        <section className="grid items-center gap-8 lg:grid-cols-[1fr_360px] lg:gap-16">
          <div className="flex flex-col gap-5">
            <Badge variant="secondary">{dict.home.eyebrow}</Badge>
            <h1 className="text-3xl font-bold tracking-tight text-balance md:text-5xl">{dict.home.headline}</h1>
            <p className="max-w-2xl text-base text-muted-foreground md:text-lg">{dict.home.subhead}</p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button size="lg" disabled>
                {dict.home.ctaPrimary}
              </Button>
              <Button size="lg" variant="outline" asChild>
                <a href="#how">{dict.home.ctaSecondary}</a>
              </Button>
            </div>
          </div>
          <FeeExampleCard lang={lang} dict={dict} />
        </section>

        <section id="how" className="flex flex-col gap-6">
          <h2 className="text-xl font-semibold md:text-2xl">{dict.home.stepsTitle}</h2>
          <ol className="grid gap-4 md:grid-cols-3">
            {dict.home.steps.map((step, i) => (
              <li key={step.title} className="rounded-xl border p-5">
                <span className="text-sm font-semibold text-primary">0{i + 1}</span>
                <h3 className="mt-2 font-medium">{step.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </>
  );
}
