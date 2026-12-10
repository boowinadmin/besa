import { ActionForm } from "@/components/forms/action-form";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import type { Locale } from "@/i18n/config";
import { formMessages } from "@/i18n/form-messages";
import type { Dictionary } from "@/i18n/get-dictionary";
import { saveProviderProfileAction } from "@/server/actions/onboarding";
import type { ProviderProfileRow } from "@/server/types";

export function ProviderProfileForm({ lang, t, profile, phone }: { lang: Locale; t: Dictionary; profile: ProviderProfileRow | null; phone: string | null }) {
  const o = t.onboarding;
  return (
    <ActionForm action={saveProviderProfileAction} submitLabel={t.common.save} messages={formMessages(t)}>
      <input type="hidden" name="lang" value={lang} />
      <div className="grid gap-4 md:grid-cols-2">
        <Field label={o.slug} hint={o.slugHint}><Input name="slug" required defaultValue={profile?.slug} pattern="[a-z0-9-]{3,40}" /></Field>
        <Field label={t.directory.category}>
          <Select name="category" defaultValue={profile?.category ?? "influencer"}>
            {Object.entries(t.categories).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
      </div>
      <Field label={o.headline}><Input name="headline" required maxLength={120} defaultValue={profile?.headline} /></Field>
      <Field label={o.bio}><Textarea name="bio" maxLength={2000} defaultValue={profile?.bio} /></Field>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">{t.directory.audience}</legend>
        <div className="flex flex-wrap gap-4">
          {Object.entries(t.audience).map(([k, v]) => (
            <label key={k} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="audienceTags" value={k} defaultChecked={profile?.audience_tags.includes(k as never) ?? k === "AL"} className="size-4 accent-[var(--primary)]" />
              {v}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label={`${o.city} (${t.common.optional})`}><Input name="city" defaultValue={profile?.city ?? ""} /></Field>
        <Field label={`${o.phone} (${t.common.optional})`} hint={o.phoneHint}><Input name="phone" type="tel" defaultValue={phone ?? ""} /></Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="published" defaultChecked={profile?.published ?? true} className="size-4 accent-[var(--primary)]" />
        {o.published}
      </label>
    </ActionForm>
  );
}
