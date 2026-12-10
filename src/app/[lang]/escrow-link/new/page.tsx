import { ActionForm } from "@/components/forms/action-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { formMessages } from "@/i18n/form-messages";
import { pageContext } from "@/i18n/page";
import { createEscrowLinkAction } from "@/server/actions/deals";
import { requireRole } from "@/server/auth";

export default async function NewEscrowLinkPage({ params }: PageProps<"/[lang]/escrow-link/new">) {
  const { lang, t } = await pageContext(params);
  await requireRole(lang, "provider");
  const l = t.link;
  return (
    <Card className="mx-auto w-full max-w-xl">
      <CardHeader>
        <CardTitle className="text-xl">{l.newTitle}</CardTitle>
        <CardDescription>{l.newBody}</CardDescription>
      </CardHeader>
      <CardContent>
        <ActionForm action={createEscrowLinkAction} submitLabel={l.create} messages={formMessages(t)}>
          <input type="hidden" name="lang" value={lang} />
          <Field label={l.title}><Input name="title" required minLength={3} maxLength={120} /></Field>
          <Field label={l.summary}><Textarea name="summary" required minLength={3} maxLength={2000} rows={3} /></Field>
          <div className="grid grid-cols-[6rem_1fr] gap-3">
            <Field label={t.wizard.currency}><Select name="currency" defaultValue="EUR"><option>EUR</option><option>ALL</option></Select></Field>
            <Field label={l.price}><Input name="amount" inputMode="decimal" required pattern="[0-9]+([.,][0-9]{1,2})?" /></Field>
          </div>
          <Field label={l.deadline}><Input name="deadline" type="date" required /></Field>
          <Field label={l.feePayer}>
            <Select name="feePayer" defaultValue="buyer">
              {Object.entries(t.feePayers).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
        </ActionForm>
      </CardContent>
    </Card>
  );
}
