import type { ReactNode } from "react";

import { KycSection, PayoutSection } from "@/components/onboarding/payout-section";
import { PackagesSection } from "@/components/onboarding/packages-section";
import { ProviderProfileForm } from "@/components/onboarding/provider-profile-form";
import { SocialsSection } from "@/components/onboarding/socials-section";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { pageContext } from "@/i18n/page";
import { requireRole } from "@/server/auth";
import { getMyContact, getProviderSetup } from "@/server/queries/onboarding";

function Section({ title, body, children }: { title: string; body?: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{title}</CardTitle>
        {body ? <CardDescription>{body}</CardDescription> : null}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export default async function ProviderOnboardingPage({ params }: PageProps<"/[lang]/onboarding/provider">) {
  const { lang, t } = await pageContext(params);
  const user = await requireRole(lang, "provider");
  const [setup, contact] = await Promise.all([getProviderSetup(user.id), getMyContact(user.id)]);
  const o = t.onboarding;
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <h1 className="text-2xl font-bold md:text-3xl">{o.doneTitle}</h1>
      <Section title={o.providerProfileTitle}>
        <ProviderProfileForm lang={lang} t={t} profile={setup.profile} phone={contact?.phone ?? null} />
      </Section>
      <Section title={o.packagesTitle}><PackagesSection lang={lang} t={t} packages={setup.packages} /></Section>
      <Section title={o.socialsTitle} body={o.socialsBody}><SocialsSection lang={lang} t={t} socials={setup.socials} /></Section>
      <Section title={o.kycTitle} body={o.kycBody}><KycSection lang={lang} t={t} kyc={setup.kyc} /></Section>
      <Section title={o.payoutTitle} body={o.payoutBody}>
        <PayoutSection lang={lang} t={t} payout={setup.payout} ready={setup.payoutReady} />
      </Section>
    </div>
  );
}
