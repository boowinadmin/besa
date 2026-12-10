import Link from "next/link";

import { ActionForm } from "@/components/forms/action-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { formMessages } from "@/i18n/form-messages";
import { pageContext } from "@/i18n/page";
import { signUpAction } from "@/server/actions/auth";

export default async function SignupPage({ params }: PageProps<"/[lang]/signup">) {
  const { lang, t } = await pageContext(params);
  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader><CardTitle className="text-xl">{t.auth.signUpTitle}</CardTitle></CardHeader>
      <CardContent className="flex flex-col gap-6">
        <ActionForm action={signUpAction} submitLabel={t.auth.signUpButton} messages={formMessages(t)}>
          <input type="hidden" name="lang" value={lang} />
          <Field label={t.auth.displayName}><Input name="displayName" required minLength={2} maxLength={80} /></Field>
          <Field label={t.auth.email}><Input name="email" type="email" autoComplete="email" required /></Field>
          <Field label={t.auth.password} hint={t.auth.passwordHint}><Input name="password" type="password" autoComplete="new-password" required minLength={8} /></Field>
        </ActionForm>
        <p className="text-sm text-muted-foreground">
          {t.auth.haveAccount} <Link className="font-medium text-primary underline-offset-4 hover:underline" href={`/${lang}/login`}>{t.nav.signIn}</Link>
        </p>
      </CardContent>
    </Card>
  );
}
