import { redirect } from "next/navigation";

import { ActionForm } from "@/components/forms/action-form";
import { formMessages } from "@/i18n/form-messages";
import { pageContext } from "@/i18n/page";
import { chooseRoleAction } from "@/server/actions/onboarding";
import { requireUser } from "@/server/auth";

export default async function OnboardingPage({ params }: PageProps<"/[lang]/onboarding">) {
  const { lang, t } = await pageContext(params);
  const user = await requireUser(lang);
  if (user.profile?.role) redirect(`/${lang}/onboarding/${user.profile.role}`);
  const options = [
    { value: "buyer", title: t.onboarding.buyerTitle, body: t.onboarding.buyerBody },
    { value: "provider", title: t.onboarding.providerTitle, body: t.onboarding.providerBody },
  ];
  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <h1 className="text-2xl font-bold md:text-3xl">{t.onboarding.chooseTitle}</h1>
      <ActionForm action={chooseRoleAction} submitLabel={t.onboarding.continue} messages={formMessages(t)}>
        <input type="hidden" name="lang" value={lang} />
        <div className="grid gap-4 md:grid-cols-2">
          {options.map((o, i) => (
            <label key={o.value} className="flex cursor-pointer gap-3 rounded-xl border p-5 has-[:checked]:border-primary has-[:checked]:ring-2 has-[:checked]:ring-primary/30">
              <input type="radio" name="role" value={o.value} defaultChecked={i === 0} className="mt-1 accent-[var(--primary)]" />
              <span>
                <span className="block font-medium">{o.title}</span>
                <span className="mt-1 block text-sm text-muted-foreground">{o.body}</span>
              </span>
            </label>
          ))}
        </div>
      </ActionForm>
    </section>
  );
}
