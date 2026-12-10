import { ActionForm } from "@/components/forms/action-form";
import { Field, Input, Textarea } from "@/components/ui/input";
import type { Locale } from "@/i18n/config";
import { formMessages } from "@/i18n/form-messages";
import type { Dictionary } from "@/i18n/get-dictionary";
import { DISPUTABLE_MILESTONE } from "@/lib/deal-state";
import {
  approveDraftAction,
  openDisputeAction,
  releaseEarlyAction,
  requestRevisionAction,
  startMilestoneAction,
  submitDraftAction,
  submitLiveAction,
} from "@/server/actions/delivery";
import type { DealRow, MilestoneRow } from "@/server/types";

/** Only the actions this party may take right now, per the state machine. */
export function MilestoneActions({ deal, m, role, lang, t, isNext }: {
  deal: DealRow; m: MilestoneRow; role: "buyer" | "provider"; lang: Locale; t: Dictionary; isNext: boolean;
}) {
  const v = t.vault;
  const msg = formMessages(t);
  const hidden = (<><input type="hidden" name="lang" value={lang} /><input type="hidden" name="milestoneId" value={m.id} /></>);
  const active = deal.status === "FUNDED" || deal.status === "IN_PROGRESS";
  if (!active) return null;
  const out: React.ReactNode[] = [];

  if (role === "provider") {
    if (m.status === "PENDING" && isNext) out.push(<ActionForm key="start" action={startMilestoneAction} submitLabel={v.start} messages={msg}>{hidden}</ActionForm>);
    if (m.status === "IN_PROGRESS" || m.status === "REVISION_REQUESTED") {
      out.push(
        <ActionForm key="draft" action={submitDraftAction} submitLabel={v.uploadDraft} messages={msg} resetOnSuccess>
          {hidden}
          <Field label={v.draftFile}><Input name="file" type="file" /></Field>
          <Field label={v.draftLink}><Input name="url" type="url" placeholder="https://" /></Field>
          <Field label={v.note}><Textarea name="note" rows={2} maxLength={2000} /></Field>
        </ActionForm>
      );
    }
    if (m.status === "DRAFT_APPROVED") {
      const campaign = deal.kind === "campaign";
      out.push(
        <ActionForm key="live" action={submitLiveAction} submitLabel={campaign ? v.submitLive : v.submitFinal} messages={msg}>
          {hidden}
          <Field label={campaign ? v.liveUrl : v.finalUrl}><Input name="url" type="url" required placeholder="https://" /></Field>
        </ActionForm>
      );
    }
  } else {
    if (m.status === "DRAFT_SUBMITTED") {
      out.push(<ActionForm key="approve" action={approveDraftAction} submitLabel={v.approve} messages={msg}>{hidden}</ActionForm>);
      if (m.revision_count < m.revision_cap) {
        out.push(
          <ActionForm key="rev" action={requestRevisionAction} submitLabel={v.requestRevision} messages={msg} variant="outline">
            {hidden}<Field label={v.revisionNote}><Textarea name="note" rows={2} required maxLength={1000} /></Field>
          </ActionForm>
        );
      }
    }
    if (m.status === "DELIVERED_LIVE_WINDOW") {
      out.push(<ActionForm key="rel" action={releaseEarlyAction} submitLabel={v.releaseNow} messages={msg}>{hidden}</ActionForm>);
    }
  }

  if (DISPUTABLE_MILESTONE.includes(m.status)) {
    out.push(
      <details key="dispute" className="rounded-lg border p-3">
        <summary className="cursor-pointer text-sm font-medium text-destructive">{t.dispute.open}</summary>
        <ActionForm action={openDisputeAction} submitLabel={t.dispute.submit} messages={msg} variant="destructive" className="mt-3">
          {hidden}
          <Field label={t.dispute.reason} hint={t.dispute.reasonHint}><Textarea name="reason" required minLength={10} maxLength={4000} rows={3} /></Field>
        </ActionForm>
      </details>
    );
  }
  return out.length ? <div className="flex flex-col gap-4 border-t pt-4">{out}</div> : null;
}
