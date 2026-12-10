import Link from "next/link";

import { fmtDate, Money } from "@/components/deals/money";
import { StatusBadge } from "@/components/deals/status-badge";
import { Button } from "@/components/ui/button";
import { pageContext } from "@/i18n/page";
import { requireOnboarded } from "@/server/auth";
import { listMyDeals } from "@/server/queries/deals";

export default async function DashboardPage({ params }: PageProps<"/[lang]/dashboard">) {
  const { lang, t } = await pageContext(params);
  const user = await requireOnboarded(lang);
  const deals = await listMyDeals(user.id);
  const role = user.profile?.role;
  const d = t.dashboard;

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold md:text-3xl">{d.title}</h1>
        <div className="flex flex-wrap gap-2">
          {role === "buyer" ? <Button asChild><Link href={`/${lang}/creators`}>{d.findCreator}</Link></Button> : null}
          {role === "provider" ? <Button asChild><Link href={`/${lang}/escrow-link/new`}>{d.createLink}</Link></Button> : null}
          {role ? <Button variant="outline" asChild><Link href={`/${lang}/onboarding/${role}`}>{d.setup}</Link></Button> : null}
        </div>
      </div>
      {deals.length ? (
        <ul className="flex flex-col divide-y rounded-xl border">
          {deals.map((deal) => (
            <li key={deal.id}>
              <Link href={`/${lang}/deals/${deal.id}`} className="flex flex-col gap-2 p-4 hover:bg-accent/40 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate font-medium">{deal.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {t.kinds[deal.kind]} · {d.with} {deal.counterparty} · {fmtDate(deal.created_at, lang)}
                  </p>
                </div>
                <div className="flex items-center gap-3 sm:shrink-0">
                  <Money cents={deal.subtotal_cents} currency={deal.currency} lang={lang} className="font-semibold" />
                  <StatusBadge status={deal.status} label={t.dealStatus[deal.status]} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed p-10 text-center text-muted-foreground">{d.empty}</p>
      )}
    </>
  );
}
