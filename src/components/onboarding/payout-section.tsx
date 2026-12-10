import { ActionForm } from "@/components/forms/action-form";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select } from "@/components/ui/input";
import type { Locale } from "@/i18n/config";
import { formMessages } from "@/i18n/form-messages";
import type { Dictionary } from "@/i18n/get-dictionary";
import { savePayoutAccountAction, submitKycAction } from "@/server/actions/onboarding";
import type { ProviderSetup } from "@/server/queries/onboarding";

export function KycSection({ lang, t, kyc }: { lang: Locale; t: Dictionary; kyc: ProviderSetup["kyc"] }) {
  const o = t.onboarding;
  const label = { pending: o.statusPending, approved: o.statusApproved, rejected: o.statusRejected };
  if (kyc && kyc.status !== "rejected") {
    return (
      <p className="flex flex-wrap items-center gap-2 text-sm">
        {o.kycStatus}: <Badge variant={kyc.status === "approved" ? "default" : "secondary"}>{label[kyc.status]}</Badge> · {kyc.legal_name}
      </p>
    );
  }
  return (
    <ActionForm action={submitKycAction} submitLabel={o.submitKyc} messages={formMessages(t)}>
      <input type="hidden" name="lang" value={lang} />
      {kyc?.status === "rejected" ? <p className="text-sm text-destructive">{label.rejected}: {kyc.rejection_reason}</p> : null}
      <div className="grid gap-4 md:grid-cols-2">
        <Field label={o.legalName}><Input name="legalName" required minLength={3} /></Field>
        <Field label={o.documentType}>
          <Select name="documentType">{Object.entries(o.docTypes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        </Field>
      </div>
      <Field label={o.document}><Input name="document" type="file" accept=".pdf,image/jpeg,image/png" required /></Field>
    </ActionForm>
  );
}

export function PayoutSection({ lang, t, payout, ready }: { lang: Locale; t: Dictionary; payout: ProviderSetup["payout"]; ready: boolean }) {
  const o = t.onboarding;
  return (
    <ActionForm action={savePayoutAccountAction} submitLabel={t.common.save} messages={formMessages(t)}>
      <input type="hidden" name="lang" value={lang} />
      <Badge variant={ready ? "default" : "secondary"} className="whitespace-normal">{ready ? o.payoutReady : o.payoutNotReady}</Badge>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label={o.iban}><Input name="iban" required defaultValue={payout?.iban} className="font-mono uppercase" /></Field>
        <Field label={o.holder}><Input name="accountHolderName" required defaultValue={payout?.account_holder_name} /></Field>
      </div>
    </ActionForm>
  );
}
