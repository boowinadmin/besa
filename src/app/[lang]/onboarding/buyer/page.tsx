import { ActionForm } from "@/components/forms/action-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { formMessages } from "@/i18n/form-messages";
import { pageContext } from "@/i18n/page";
import { saveBuyerProfileAction } from "@/server/actions/onboarding";
import { requireRole } from "@/server/auth";
import { getBuyerProfile, getMyContact } from "@/server/queries/onboarding";

export default async function BuyerOnboardingPage({ params }: PageProps<"/[lang]/onboarding/buyer">) {
  const { lang, t } = await pageContext(params);
  const user = await requireRole(lang, "buyer");
  const [profile, contact] = await Promise.all([getBuyerProfile(user.id), getMyContact(user.id)]);
  return (
    <Card className="mx-auto w-full max-w-xl">
      <CardHeader>
        <CardTitle className="text-xl">{t.onboarding.buyerProfileTitle}</CardTitle>
        <CardDescription>{t.onboarding.buyerProfileBody}</CardDescription>
      </CardHeader>
      <CardContent>
        <ActionForm action={saveBuyerProfileAction} submitLabel={t.common.save} messages={formMessages(t)}>
          <input type="hidden" name="lang" value={lang} />
          <Field label={`${t.onboarding.companyName} (${t.common.optional})`}>
            <Input name="companyName" defaultValue={profile?.company_name ?? ""} maxLength={120} />
          </Field>
          <Field label={`${t.onboarding.nipt} (${t.common.optional})`} hint={t.onboarding.niptHint}>
            <Input name="niptNuis" defaultValue={profile?.nipt_nuis ?? ""} pattern="[A-Za-z][0-9]{8}[A-Za-z]" className="uppercase" />
          </Field>
          <Field label={`${t.onboarding.phone} (${t.common.optional})`} hint={t.onboarding.phoneHint}>
            <Input name="phone" type="tel" defaultValue={contact?.phone ?? ""} />
          </Field>
        </ActionForm>
      </CardContent>
    </Card>
  );
}
