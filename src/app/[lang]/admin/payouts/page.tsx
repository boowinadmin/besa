import Link from "next/link";

import { AdminHeader, Empty } from "@/components/admin/admin-tabs";
import { fmtDate, Money } from "@/components/deals/money";
import { ActionForm } from "@/components/forms/action-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formMessages } from "@/i18n/form-messages";
import { pageContext } from "@/i18n/page";
import { markPayoutSentAction } from "@/server/actions/admin";
import { requireAdmin } from "@/server/auth";
import { pendingPayouts } from "@/server/queries/admin";

export default async function AdminPayouts({ params }: PageProps<"/[lang]/admin/payouts">) {
  const { lang, t } = await pageContext(params);
  await requireAdmin(lang);
  const rows = await pendingPayouts();
  const p = t.admin.payouts;
  return (
    <>
      <AdminHeader lang={lang} t={t} active="payouts" />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-semibold">{p.title}</h2>
        <div className="flex flex-wrap gap-2">
          {(["payouts", "ledger"] as const).map((type) => (
            <form key={type} action="/api/admin/export" method="get">
              <input type="hidden" name="type" value={type} />
              <Button type="submit" variant="outline">{type === "payouts" ? p.exportPayouts : p.exportLedger}</Button>
            </form>
          ))}
        </div>
      </div>
      {rows.length ? (
        <ul className="flex flex-col divide-y rounded-xl border">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0 text-sm">
                <p className="font-medium"><Link href={`/${lang}/deals/${r.deal_id}`} className="hover:underline">{r.deals.title}</Link></p>
                <p className="text-muted-foreground">
                  {p.kinds[r.kind as keyof typeof p.kinds] ?? r.kind} · {p.recipient}: {r.account_holder_name ?? r.recipientName} · {fmtDate(r.created_at, lang)}
                </p>
                <p className="break-all font-mono text-xs">{r.iban ?? p.missingIban}</p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center lg:shrink-0">
                <Money cents={r.amount_cents} currency={r.currency} lang={lang} className="font-semibold" />
                {r.status === "pending" ? (
                  <ActionForm action={markPayoutSentAction} submitLabel={p.markSent} messages={formMessages(t)} className="sm:flex-row sm:items-center">
                    <input type="hidden" name="id" value={r.id} />
                    <Input name="bankReference" required placeholder={p.bankRef} aria-label={p.bankRef} className="sm:w-44" />
                  </ActionForm>
                ) : <Badge variant="secondary">{r.bank_reference ?? r.status}</Badge>}
              </div>
            </li>
          ))}
        </ul>
      ) : <Empty t={t} />}
    </>
  );
}
