import { BadgeCheck } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Avatar } from "@/components/directory/avatar";
import { Money } from "@/components/deals/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { pageContext } from "@/i18n/page";
import { getSessionUser } from "@/server/auth";
import { getProviderBySlug } from "@/server/queries/providers";

export default async function CreatorPage({ params }: PageProps<"/[lang]/creators/[slug]">) {
  const { lang, t } = await pageContext(params);
  const { slug } = await params;
  const [page, user] = await Promise.all([getProviderBySlug(slug).catch(() => null), getSessionUser().catch(() => null)]);
  if (!page) notFound();
  const { profile: p, packages, socials } = page;
  const canHire = user?.profile?.role === "buyer" && user.id !== p.user_id;
  const hireHref = (pkg?: string) =>
    canHire ? `/${lang}/deals/new?provider=${p.user_id}${pkg ? `&package=${pkg}` : ""}` : `/${lang}/login`;

  return (
    <>
      <section className="bleed hero-ground -mt-8 pb-20 pt-10 text-white md:-mt-12 md:pt-14">
        <div className="flex flex-col gap-5 md:flex-row md:items-center">
          <Avatar name={page.displayName} className="size-20 rounded-3xl text-2xl ring-4 ring-white/20" />
          <div className="min-w-0 flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-3xl font-extrabold md:text-5xl">{page.displayName}</h1>
              {p.is_verified ? <Badge variant="gold" className="gap-1 bg-gold text-plum"><BadgeCheck className="size-3.5" />{t.common.verified}</Badge> : null}
            </div>
            <p className="text-white/80">{t.categories[p.category]}{p.city ? ` · ${p.city}` : ""}</p>
            <p className="max-w-3xl text-lg font-medium">{p.headline}</p>
          </div>
        </div>
      </section>
      <section className="relative z-10 -mt-16 grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4 rounded-2xl border bg-card p-6 shadow-lg">
          {p.bio ? <p className="whitespace-pre-line text-muted-foreground">{p.bio}</p> : null}
          <div className="flex flex-wrap gap-1.5">{p.audience_tags.map((a) => <Badge key={a} variant="secondary">{t.audience[a]}</Badge>)}</div>
          {socials.length ? (
            <ul className="flex flex-wrap gap-2 text-sm">
              {socials.map((s) => (
                <li key={s.id}>
                  <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-semibold hover:border-primary/40">
                    <BadgeCheck className="size-4 fill-gold text-white" />{t.platforms[s.platform]} @{s.handle}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <dl className="grid grid-cols-2 gap-4 rounded-2xl border bg-card p-6 shadow-lg">
          <div><dt className="text-xs font-semibold text-muted-foreground">{t.directory.reliability}</dt><dd className="text-3xl font-extrabold text-primary">{p.reliability_score}<span className="text-base text-muted-foreground">/100</span></dd></div>
          <div><dt className="text-xs font-semibold text-muted-foreground">{t.directory.deals}</dt><dd className="text-3xl font-extrabold">{p.completed_deals}</dd></div>
        </dl>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-2xl font-extrabold">{t.profilePage.packages}</h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {packages.map((pkg) => (
            <Card key={pkg.id}>
              <CardHeader>
                <CardTitle className="flex items-start justify-between gap-2">
                  <span>{pkg.title}</span>
                  <Money cents={pkg.price_cents} currency={pkg.currency} lang={lang} className="text-xl font-extrabold text-primary" />
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-3 text-sm">
                <ul className="list-disc pl-5">{pkg.deliverables.map((d) => <li key={d}>{d}</li>)}</ul>
                <p className="text-muted-foreground">{t.profilePage.turnaround}: {pkg.turnaround_days} {t.common.days} · {pkg.revision_cap} {t.common.revisions}</p>
                <Button asChild className="mt-auto"><Link href={hireHref(pkg.id)}>{canHire ? t.profilePage.hire : t.profilePage.signInToHire}</Link></Button>
              </CardContent>
            </Card>
          ))}
        </div>
        {canHire ? <Button variant="outline" asChild className="self-start"><Link href={hireHref()}>{t.profilePage.custom}</Link></Button> : null}
      </section>
    </>
  );
}
