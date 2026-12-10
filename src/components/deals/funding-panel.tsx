import { ShieldCheck } from "lucide-react";

import { ActionForm } from "@/components/forms/action-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import type { Locale } from "@/i18n/config";
import { formMessages } from "@/i18n/form-messages";
import type { Dictionary } from "@/i18n/get-dictionary";
import { uploadReceiptAction } from "@/server/actions/deals";
import type { DealRow, InstructionRow } from "@/server/types";
import { CopyButton } from "./copy-button";
import { fmtDate, Money } from "./money";

export interface BankInfo {
  beneficiary: string;
  bank: string;
  iban: string;
  swift: string;
}

export function FundingPanel({ deal, instruction, bank, isBuyer, lang, t }: {
  deal: DealRow; instruction: InstructionRow | null; bank: BankInfo; isBuyer: boolean; lang: Locale; t: Dictionary;
}) {
  const f = t.funding;
  if (deal.funded_at) {
    return (
      <div className="flex items-start gap-3 rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100">
        <ShieldCheck className="mt-0.5 size-5 shrink-0" />
        <div><p className="font-semibold">{f.secured}</p><p className="text-sm">{f.securedBody}</p></div>
      </div>
    );
  }
  if (deal.status !== "AWAITING_FUNDING" || !instruction) return null;
  if (!isBuyer) return <p className="rounded-xl border p-4 text-sm text-muted-foreground">{f.waitingBuyer}</p>;

  const rows: [string, string, boolean][] = [
    [f.rail, instruction.rail === "IPSA" ? "IPSA (ALL)" : "SEPA (EUR)", false],
    [f.beneficiary, bank.beneficiary, false],
    [f.bank, bank.bank, false],
    [f.iban, bank.iban, true],
    [f.swift, bank.swift, false],
  ];
  return (
    <Card className="border-primary/40">
      <CardHeader><CardTitle className="text-lg">{f.title}</CardTitle><p className="text-sm text-muted-foreground">{f.body}</p></CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        <div className="flex flex-col gap-2 rounded-lg bg-primary/5 p-4">
          <span className="text-xs font-medium uppercase text-muted-foreground">{f.reference}</span>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <code className="font-mono text-xl font-bold tracking-wider">{instruction.reference_code}</code>
            <CopyButton value={instruction.reference_code} label={t.common.copy} done={t.common.copied} />
          </div>
          <span className="text-xs text-muted-foreground">{f.amount}</span>
          <Money cents={instruction.amount_cents} currency={instruction.currency} lang={lang} className="text-xl font-bold" />
        </div>
        <dl className="grid gap-2">
          {rows.map(([k, v, mono]) => (
            <div key={k} className="flex flex-col sm:flex-row sm:justify-between sm:gap-4">
              <dt className="text-muted-foreground">{k}</dt><dd className={mono ? "break-all font-mono" : ""}>{v}</dd>
            </div>
          ))}
          <div className="flex flex-col sm:flex-row sm:justify-between sm:gap-4">
            <dt className="text-muted-foreground">{f.dueBy}</dt><dd>{fmtDate(instruction.expires_at, lang, true)}</dd>
          </div>
        </dl>
        {instruction.status === "receipt_uploaded" ? <p className="rounded-lg bg-muted p-3">{f.receiptUploaded}</p> : null}
        <ActionForm action={uploadReceiptAction} submitLabel={f.uploadReceipt} messages={formMessages(t)} variant="outline">
          <input type="hidden" name="lang" value={lang} /><input type="hidden" name="id" value={deal.id} />
          <Field label={f.uploadReceipt}><Input name="receipt" type="file" accept=".pdf,image/jpeg,image/png" required /></Field>
        </ActionForm>
      </CardContent>
    </Card>
  );
}
