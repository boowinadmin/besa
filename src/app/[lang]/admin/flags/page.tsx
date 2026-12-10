import Link from "next/link";

import { AdminHeader, Empty } from "@/components/admin/admin-tabs";
import { fmtDate, Money } from "@/components/deals/money";
import { ActionForm } from "@/components/forms/action-form";
import { formMessages } from "@/i18n/form-messages";
import { pageContext } from "@/i18n/page";
import { reviewFlagAction } from "@/server/actions/admin";
import { requireAdmin } from "@/server/auth";
import { openFlags } from "@/server/queries/admin";

export default async function AdminFlags({ params }: PageProps<"/[lang]/admin/flags">) {
  const { lang, t } = await pageContext(params);
  await requireAdmin(lang);
  const rows = await openFlags();
  const f = t.admin.flags;
  const m = formMessages(t);
  return (
    <>
      <AdminHeader lang={lang} t={t} active="flags" />
      <h2 className="text-lg font-semibold">{f.title}</h2>
      {rows.length ? (
        <ul className="flex flex-col divide-y rounded-xl border">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0 text-sm">
                <p className="font-medium">{f.kinds[r.kind as keyof typeof f.kinds] ?? r.kind}</p>
                <p className="text-muted-foreground">
                  <Link href={`/${lang}/deals/${r.deal_id}`} className="hover:underline">{r.deals.title}</Link> ·{" "}
                  <Money cents={r.deals.subtotal_cents} currency={r.deals.currency} lang={lang} /> · {fmtDate(r.created_at, lang, true)}
                </p>
              </div>
              <div className="flex gap-2">
                <ActionForm action={reviewFlagAction} submitLabel={f.dismiss} messages={m} variant="outline">
                  <input type="hidden" name="id" value={r.id} /><input type="hidden" name="decision" value="dismissed" />
                </ActionForm>
                <ActionForm action={reviewFlagAction} submitLabel={f.confirm} messages={m} variant="destructive">
                  <input type="hidden" name="id" value={r.id} /><input type="hidden" name="decision" value="confirmed" />
                </ActionForm>
              </div>
            </li>
          ))}
        </ul>
      ) : <Empty t={t} />}
    </>
  );
}
