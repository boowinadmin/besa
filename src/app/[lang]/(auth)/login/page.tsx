import Link from "next/link";
import { redirect } from "next/navigation";

import { ActionForm } from "@/components/forms/action-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { formMessages } from "@/i18n/form-messages";
import { pageContext } from "@/i18n/page";
import { magicLinkAction, signInAction } from "@/server/actions/auth";
import { getSessionUser } from "@/server/auth";

export default async function LoginPage({ params }: PageProps<"/[lang]/login">) {
  const { lang, t } = await pageContext(params);
  if (await getSessionUser().catch(() => null)) redirect(`/${lang}/dashboard`);
  const m = formMessages(t);
  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader><CardTitle className="text-xl">{t.auth.signInTitle}</CardTitle></CardHeader>
      <CardContent className="flex flex-col gap-6">
        <ActionForm action={signInAction} submitLabel={t.auth.signInButton} messages={m}>
          <input type="hidden" name="lang" value={lang} />
          <Field label={t.auth.email}><Input name="email" type="email" autoComplete="email" required /></Field>
          <Field label={t.auth.password}><Input name="password" type="password" autoComplete="current-password" required minLength={8} /></Field>
        </ActionForm>
        <ActionForm action={magicLinkAction} submitLabel={t.auth.magicLink} messages={m} variant="outline" className="border-t pt-6">
          <input type="hidden" name="lang" value={lang} />
          <Field label={t.auth.email}><Input name="email" type="email" autoComplete="email" required /></Field>
        </ActionForm>
        <p className="text-sm text-muted-foreground">
          {t.auth.noAccount} <Link className="font-medium text-primary underline-offset-4 hover:underline" href={`/${lang}/signup`}>{t.nav.signUp}</Link>
        </p>
      </CardContent>
    </Card>
  );
}
