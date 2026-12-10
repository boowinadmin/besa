import Link from "next/link";

import { AdminHeader, Empty } from "@/components/admin/admin-tabs";
import { CopyButton } from "@/components/deals/copy-button";
import { fmtDate, Money } from "@/components/deals/money";
import { ActionForm } from "@/components/forms/action-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { formMessages } from "@/i18n/form-messages";
import { pageContext } from "@/i18n/page";
import { minorToDecimalString } from "@/lib/money/minor-units";
import { confirmFundingAction } from "@/server/actions/admin";
import { requireAdmin } from "@/server/auth";
import { pendingPayments } from "@/server/queries/admin";

export default async function AdminPayments({ params }: PageProps<"/[lang]/admin/payments">) {
  const { lang, t } = await pageContext(params);
  await requireAdmin(lang);
  const rows = await pendingPayments();
  const p = t.admin.payments;
  return (
    <>
      <AdminHeader lang={lang} t={t} active="payments" />
      <h2 className="text-lg font-semibold">{p.title}</h2>
      {rows.length ? rows.map((r) => (
        <Card key={r.id}>
          <CardHeader>
            <CardTitle className="text-base">
              <Link href={`/${lang}/deals/${r.deal_id}`} className="underline-offset-4 hover:underline">{r.deals.title}</Link>
            </CardTitle>
            <p className="text-sm text-muted-foreground">{r.buyerName} · {r.rail} · {fmtDate(r.receipt_uploaded_at ?? r.expires_at, lang, true)}</p>
          </CardHeader>
          <CardContent className="grid gap-6 md:grid-cols-2">
            <dl className="flex flex-col gap-2 text-sm">
              <div><dt className="text-muted-foreground">{p.expected}</dt><dd><Money cents={r.amount_cents} currency={r.currency} lang={lang} className="text-lg font-semibold" /></dd></div>
              <div><dt className="text-muted-foreground">{p.reference}</dt><dd className="flex items-center gap-2 font-mono">{r.reference_code} <CopyButton value={r.reference_code} label={t.common.copy} done={t.common.copied} /></dd></div>
              <div><dt className="text-muted-foreground">{p.receipt}</dt><dd>{r.receiptUrl ? <a href={r.receiptUrl} target="_blank" rel="noreferrer" className="underline">{t.common.open}</a> : p.noReceipt}</dd></div>
            </dl>
            <ActionForm action={confirmFundingAction} submitLabel={p.confirm} messages={formMessages(t)}>
              <input type="hidden" name="instructionId" value={r.id} />
              <Field label={p.bankTx}><Input name="bankTransactionId" required /></Field>
              <div className="grid grid-cols-[1fr_6rem] gap-2">
                <Field label={p.receivedAmount}><Input name="amount" inputMode="decimal" required placeholder={minorToDecimalString(r.amount_cents)} /></Field>
                <Field label="€ / L"><Select name="currency" defaultValue={r.currency}><option>EUR</option><option>ALL</option></Select></Field>
              </div>
              <Field label={p.description}><Input name="description" required placeholder={r.reference_code} /></Field>
            </ActionForm>
          </CardContent>
        </Card>
      )) : <Empty t={t} />}
    </>
  );
}
