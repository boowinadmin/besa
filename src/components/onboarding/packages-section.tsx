import { Money } from "@/components/deals/money";
import { ActionForm } from "@/components/forms/action-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import type { Locale } from "@/i18n/config";
import { formMessages } from "@/i18n/form-messages";
import type { Dictionary } from "@/i18n/get-dictionary";
import { savePackageAction, togglePackageAction } from "@/server/actions/onboarding";
import type { PackageRow } from "@/server/types";

export function PackagesSection({ lang, t, packages }: { lang: Locale; t: Dictionary; packages: PackageRow[] }) {
  const o = t.onboarding;
  return (
    <div className="flex flex-col gap-6">
      {packages.length ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {packages.map((p) => (
            <li key={p.id} className="flex flex-col gap-2 rounded-lg border p-4">
              <div className="flex items-start justify-between gap-2">
                <span className="font-medium">{p.title}</span>
                <Money cents={p.price_cents} currency={p.currency} lang={lang} className="font-semibold" />
              </div>
              <p className="text-xs text-muted-foreground">
                {p.turnaround_days} {t.common.days} · {p.revision_cap} {t.common.revisions}
              </p>
              <div className="flex items-center justify-between">
                <Badge variant={p.active ? "secondary" : "outline"}>{p.active ? o.active : o.hide}</Badge>
                <form action={togglePackageAction}>
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="active" value={String(!p.active)} />
                  <Button size="sm" variant="ghost" type="submit">{p.active ? o.hide : o.show}</Button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      <ActionForm action={savePackageAction} submitLabel={o.addPackage} messages={formMessages(t)} resetOnSuccess className="rounded-lg border p-4">
        <input type="hidden" name="lang" value={lang} />
        <div className="grid gap-4 md:grid-cols-2">
          <Field label={o.packageTitle}><Input name="title" required maxLength={100} /></Field>
          <Field label={o.priceEur}><Input name="price" inputMode="decimal" required pattern="[0-9]+([.,][0-9]{1,2})?" /></Field>
        </div>
        <Field label={o.packageDeliverables}><Textarea name="deliverables" required rows={3} /></Field>
        <Field label={`${o.packageDescription} (${t.common.optional})`}><Textarea name="description" rows={2} /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label={o.turnaroundDays}><Input name="turnaroundDays" type="number" min={1} max={60} defaultValue={3} required /></Field>
          <Field label={o.revisionCap}><Input name="revisionCap" type="number" min={0} max={10} defaultValue={1} required /></Field>
        </div>
      </ActionForm>
    </div>
  );
}
