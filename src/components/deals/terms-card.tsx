import { ActionForm } from "@/components/forms/action-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Locale } from "@/i18n/config";
import { formMessages } from "@/i18n/form-messages";
import type { Dictionary } from "@/i18n/get-dictionary";
import { acceptDealAction, cancelDealAction } from "@/server/actions/deals";
import type { DealRoom } from "@/server/queries/deals";
import { FeeBreakdown } from "./fee-breakdown";
import { fmtDate } from "./money";

export function TermsCard({ room, role, userId, lang, t }: { room: DealRoom; role: "buyer" | "provider" | "admin"; userId: string; lang: Locale; t: Dictionary }) {
  const { deal, brief } = room;
  const r = t.room;
  const canAccept = deal.status === "DRAFT" && deal.kind !== "escrow_link" && role !== "admin" && deal.created_by !== userId;
  const canCancel = (deal.status === "DRAFT" || deal.status === "AWAITING_FUNDING") && role !== "admin";
  const m = formMessages(t);

  return (
    <Card>
      <CardHeader><CardTitle className="text-lg">{r.terms}</CardTitle></CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        {deal.summary ? <p className="whitespace-pre-line">{deal.summary}</p> : null}
        {brief ? (
          <dl className="grid gap-2 rounded-lg bg-muted/50 p-3 sm:grid-cols-2">
            <div><dt className="text-muted-foreground">{t.wizard.platform}</dt><dd>{t.platforms[brief.platform]}</dd></div>
            <div><dt className="text-muted-foreground">{r.format}</dt><dd>{brief.format.map((f) => `${f.count}× ${t.formats[f.type as keyof Dictionary["formats"]] ?? f.type}`).join(", ")}</dd></div>
            {brief.required_tags.length ? <div><dt className="text-muted-foreground">{r.tags}</dt><dd className="break-words">{brief.required_tags.join(" ")}</dd></div> : null}
            {brief.required_links.length ? <div><dt className="text-muted-foreground">{r.links}</dt><dd className="break-all">{brief.required_links.join(" ")}</dd></div> : null}
            <div><dt className="text-muted-foreground">{r.postingDeadline}</dt><dd>{fmtDate(brief.posting_deadline, lang, true)}</dd></div>
            <div><dt className="text-muted-foreground">{r.liveWindow}</dt><dd>{brief.live_window_hours} {t.common.hours}</dd></div>
          </dl>
        ) : null}
        <p className="text-muted-foreground">{r.deadline}: {fmtDate(deal.deadline_at, lang)}</p>
        <FeeBreakdown f={deal} lang={lang} t={t} />
        {deal.terms_hash ? (
          <p className="text-xs text-muted-foreground">{r.locked} · {r.lockedHash}: <code className="break-all">{deal.terms_hash.slice(0, 16)}</code></p>
        ) : deal.status === "DRAFT" && !canAccept ? (
          <p className="rounded-lg bg-muted p-3">{r.waitingAccept}</p>
        ) : null}
        <div className="flex flex-col gap-3 sm:flex-row">
          {canAccept ? (
            <ActionForm action={acceptDealAction} submitLabel={r.accept} messages={m}>
              <input type="hidden" name="lang" value={lang} /><input type="hidden" name="id" value={deal.id} />
            </ActionForm>
          ) : null}
          {canCancel ? (
            <ActionForm action={cancelDealAction} submitLabel={r.cancel} messages={m} variant="outline">
              <input type="hidden" name="lang" value={lang} /><input type="hidden" name="id" value={deal.id} />
            </ActionForm>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
