import Link from "next/link";

import { AdminHeader } from "@/components/admin/admin-tabs";
import { Card, CardContent } from "@/components/ui/card";
import { pageContext } from "@/i18n/page";
import { requireAdmin } from "@/server/auth";
import { queueCounts } from "@/server/queries/admin";

export default async function AdminOverview({ params }: PageProps<"/[lang]/admin">) {
  const { lang, t } = await pageContext(params);
  await requireAdmin(lang);
  const c = await queueCounts();
  const tiles = [
    { href: "payments", label: t.admin.tabs.payments, n: c.payments },
    { href: "verifications", label: t.admin.tabs.verifications, n: c.socials + c.kyc },
    { href: "disputes", label: t.admin.tabs.disputes, n: c.disputes },
    { href: "payouts", label: t.admin.tabs.payouts, n: c.payouts },
    { href: "flags", label: t.admin.tabs.flags, n: c.flags },
  ];
  return (
    <>
      <AdminHeader lang={lang} t={t} active="overview" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((x) => (
          <Link key={x.href} href={`/${lang}/admin/${x.href}`}>
            <Card className="transition-colors hover:bg-accent/40">
              <CardContent className="flex items-baseline justify-between gap-2 py-6">
                <span className="font-medium">{x.label}</span>
                <span><span className="text-3xl font-bold tabular-nums">{x.n}</span> <span className="text-sm text-muted-foreground">{t.admin.counts}</span></span>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </>
  );
}
