import { ActionForm } from "@/components/forms/action-form";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select } from "@/components/ui/input";
import type { Locale } from "@/i18n/config";
import { formMessages } from "@/i18n/form-messages";
import type { Dictionary } from "@/i18n/get-dictionary";
import { addSocialAccountAction } from "@/server/actions/onboarding";
import type { SocialAccountRow } from "@/server/types";

export function SocialsSection({ lang, t, socials }: { lang: Locale; t: Dictionary; socials: SocialAccountRow[] }) {
  const o = t.onboarding;
  const status = { pending: o.statusPending, approved: o.statusApproved, rejected: o.statusRejected };
  return (
    <div className="flex flex-col gap-6">
      {socials.length ? (
        <ul className="flex flex-col gap-3">
          {socials.map((s) => (
            <li key={s.id} className="flex flex-col gap-2 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <a href={s.url} target="_blank" rel="noreferrer" className="font-medium underline-offset-4 hover:underline">
                  {t.platforms[s.platform]} · @{s.handle}
                </a>
                {s.status === "pending" ? (
                  <p className="mt-1 text-sm">
                    {o.putInBio} <code className="rounded bg-muted px-2 py-0.5 font-mono font-semibold">{s.bio_code}</code>
                  </p>
                ) : null}
              </div>
              <Badge variant={s.status === "approved" ? "default" : "secondary"}>{status[s.status]}</Badge>
            </li>
          ))}
        </ul>
      ) : null}
      <ActionForm action={addSocialAccountAction} submitLabel={o.addSocial} messages={formMessages(t)} resetOnSuccess>
        <input type="hidden" name="lang" value={lang} />
        <div className="grid gap-4 md:grid-cols-3">
          <Field label={o.platform}>
            <Select name="platform">{Object.entries(t.platforms).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          </Field>
          <Field label={o.handle}><Input name="handle" required placeholder="@" /></Field>
          <Field label={`${o.followersCount} (${t.common.optional})`}><Input name="followers" type="number" min={0} /></Field>
        </div>
      </ActionForm>
    </div>
  );
}
