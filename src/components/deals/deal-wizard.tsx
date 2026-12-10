"use client";

import { useState } from "react";

import { ActionForm, type FormMessages } from "@/components/forms/action-form";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { cn } from "@/lib/utils";
import { createDealAction } from "@/server/actions/deals";

interface Props {
  lang: string;
  t: Pick<Dictionary, "wizard" | "platforms" | "formats" | "link">;
  messages: FormMessages;
  providerId: string;
  packageId?: string;
  defaults: { title: string; summary: string; amount: string; revisionCap: number };
}

/** Two-mode proposal form: single-stage influencer brief, or a multi-milestone project. */
export function DealWizard({ lang, t, messages, providerId, packageId, defaults }: Props) {
  const [kind, setKind] = useState<"campaign" | "milestone_project">("campaign");
  const [rows, setRows] = useState([{ title: "Mockup", pct: 30 }, { title: "Staging", pct: 40 }, { title: "Final", pct: 30 }]);
  const w = t.wizard;
  const sum = rows.reduce((a, r) => a + (Number(r.pct) || 0), 0);

  return (
    <ActionForm action={createDealAction} submitLabel={w.create} messages={messages}>
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="providerId" value={providerId} />
      {packageId ? <input type="hidden" name="packageId" value={packageId} /> : null}
      <input type="hidden" name="kind" value={kind} />

      <fieldset className="grid gap-3 md:grid-cols-2">
        <legend className="mb-2 text-sm font-medium">{w.type}</legend>
        {([["campaign", w.campaign, w.campaignBody], ["milestone_project", w.project, w.projectBody]] as const).map(([k, title, body]) => (
          <button key={k} type="button" onClick={() => setKind(k)} aria-pressed={kind === k}
            className={cn("rounded-xl border p-4 text-left", kind === k && "border-primary ring-2 ring-primary/30")}>
            <span className="block font-medium">{title}</span>
            <span className="mt-1 block text-sm text-muted-foreground">{body}</span>
          </button>
        ))}
      </fieldset>

      <Field label={w.dealTitle}><Input name="title" required minLength={3} maxLength={120} defaultValue={defaults.title} /></Field>
      <Field label={w.summary}><Textarea name="summary" maxLength={4000} defaultValue={defaults.summary} /></Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={w.currency}><Select name="currency" defaultValue="EUR"><option>EUR</option><option>ALL</option></Select></Field>
        <Field label={w.price}><Input name="amount" inputMode="decimal" required pattern="[0-9]+([.,][0-9]{1,2})?" defaultValue={defaults.amount} /></Field>
        <Field label={w.deadline}><Input name="deadline" type="date" /></Field>
      </div>

      {kind === "campaign" ? (
        <div className="flex flex-col gap-4 rounded-xl border p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={w.platform}><Select name="platform">{Object.entries(t.platforms).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label={w.postingDeadline}><Input name="postingDeadline" type="datetime-local" required /></Field>
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">{w.formats}</legend>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {Object.entries(t.formats).map(([k, v]) => (
                <Field key={k} label={v}><Input name={k} type="number" min={0} max={20} defaultValue={k === "story" ? 3 : 0} /></Field>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={w.tags} hint={w.tagsHint}><Textarea name="requiredTags" rows={3} /></Field>
            <Field label={w.links} hint={w.linksHint}><Textarea name="requiredLinks" rows={3} /></Field>
          </div>
          <Field label={w.revisions} className="sm:max-w-40"><Input name="revisionCap" type="number" min={0} max={5} defaultValue={defaults.revisionCap} /></Field>
          <p className="text-sm text-muted-foreground">{w.liveWindowNote}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3 rounded-xl border p-4">
          <p className="text-sm font-medium">{w.milestones}</p>
          {rows.map((r, i) => (
            <div key={i} className="grid grid-cols-[1fr_5rem_auto] items-end gap-2">
              <Field label={`${w.milestoneTitle} ${i + 1}`}>
                <Input name="milestoneTitles" required value={r.title} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
              </Field>
              <Field label={w.percent}>
                <Input name="milestonePercents" type="number" min={1} max={99} required value={r.pct}
                  onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, pct: Number(e.target.value) } : x)))} />
              </Field>
              <button type="button" className="h-10 px-2 text-sm text-muted-foreground disabled:opacity-30" disabled={rows.length <= 2}
                onClick={() => setRows(rows.filter((_, j) => j !== i))} aria-label="remove">✕</button>
            </div>
          ))}
          <div className="flex items-center justify-between text-sm">
            <button type="button" className="font-medium text-primary disabled:opacity-40" disabled={rows.length >= 10}
              onClick={() => setRows([...rows, { title: "", pct: 0 }])}>+ {w.milestoneTitle}</button>
            <span className={cn(sum === 100 ? "text-muted-foreground" : "text-destructive")}>{sum}% · {w.percentHint}</span>
          </div>
          <Field label={w.revisions} className="sm:max-w-40"><Input name="revisionCap" type="number" min={0} max={10} defaultValue={defaults.revisionCap} /></Field>
        </div>
      )}
      <p className="text-sm text-muted-foreground">{w.feeNote}</p>
    </ActionForm>
  );
}
