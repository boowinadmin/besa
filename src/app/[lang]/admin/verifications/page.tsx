import { AdminHeader, Empty } from "@/components/admin/admin-tabs";
import { ActionForm } from "@/components/forms/action-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import type { Dictionary } from "@/i18n/get-dictionary";
import { formMessages } from "@/i18n/form-messages";
import { pageContext } from "@/i18n/page";
import { reviewKycAction, reviewSocialAction } from "@/server/actions/admin";
import { requireAdmin } from "@/server/auth";
import { pendingVerifications } from "@/server/queries/admin";
import type { ActionState } from "@/server/types";

type Action = (s: ActionState, fd: FormData) => Promise<ActionState>;

function Decide({ id, action, t, withReason = false }: { id: string; action: Action; t: Dictionary; withReason?: boolean }) {
  const m = formMessages(t);
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <ActionForm action={action} submitLabel={t.common.approve} messages={m}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="decision" value="approved" />
      </ActionForm>
      <ActionForm action={action} submitLabel={t.common.reject} messages={m} variant="outline" className="sm:flex-row sm:items-end">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="decision" value="rejected" />
        {withReason ? <Field label={t.admin.verifications.reason}><Input name="reason" maxLength={500} /></Field> : null}
      </ActionForm>
    </div>
  );
}

export default async function AdminVerifications({ params }: PageProps<"/[lang]/admin/verifications">) {
  const { lang, t } = await pageContext(params);
  await requireAdmin(lang);
  const { socials, kyc } = await pendingVerifications();
  const v = t.admin.verifications;
  return (
    <>
      <AdminHeader lang={lang} t={t} active="verifications" />
      <section className="flex flex-col gap-4">
        <div>
          <h2 className="text-lg font-semibold">{v.socialTitle}</h2>
          <p className="text-sm text-muted-foreground">{v.socialHint}</p>
        </div>
        {socials.length ? socials.map((s) => (
          <Card key={s.id}>
            <CardHeader>
              <CardTitle className="text-base">{s.name} · {t.platforms[s.platform]}</CardTitle>
              <p className="break-all text-sm"><a href={s.url} target="_blank" rel="noreferrer" className="underline">{s.handle}</a></p>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <p className="font-mono text-2xl font-bold tracking-wider">{s.bio_code}</p>
              <Decide id={s.id} action={reviewSocialAction} t={t} />
            </CardContent>
          </Card>
        )) : <Empty t={t} />}
      </section>
      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">{v.kycTitle}</h2>
        {kyc.length ? kyc.map((k) => (
          <Card key={k.id}>
            <CardHeader><CardTitle className="text-base">{k.name}</CardTitle></CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              <p><span className="text-muted-foreground">{v.legalName}:</span> <strong>{k.legal_name}</strong></p>
              <p><span className="text-muted-foreground">{v.document}:</span> {k.document_type} {k.url ? <a href={k.url} target="_blank" rel="noreferrer" className="underline">{t.common.open}</a> : null}</p>
              <Decide id={k.id} action={reviewKycAction} t={t} withReason />
            </CardContent>
          </Card>
        )) : <Empty t={t} />}
      </section>
    </>
  );
}
