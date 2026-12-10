import { ExternalLink } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { DealRoom } from "@/server/queries/deals";
import type { MilestoneRow } from "@/server/types";
import { Countdown } from "./countdown";
import { MilestoneActions } from "./milestone-actions";
import { fmtDate, Money } from "./money";
import { StatusBadge } from "./status-badge";

export function MilestoneCard({ room, m, role, lang, t }: {
  room: DealRoom; m: MilestoneRow; role: "buyer" | "provider" | "admin"; lang: Locale; t: Dictionary;
}) {
  const v = t.vault;
  const files = room.deliverables.filter((d) => d.milestone_id === m.id);
  const prev = room.milestones.filter((x) => x.position < m.position);
  const isNext = prev.every((x) => x.status === "RELEASED");
  const waiting =
    m.status === "DRAFT_SUBMITTED" ? (role === "provider" ? v.waitingBuyer : null)
    : ["PENDING", "IN_PROGRESS", "REVISION_REQUESTED", "DRAFT_APPROVED"].includes(m.status) && role === "buyer" ? v.waitingProvider : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <span>{room.milestones.length > 1 ? `${m.position}. ` : ""}{m.title}</span>
          <span className="flex items-center gap-2">
            <Money cents={m.amount_cents} currency={room.deal.currency} lang={lang} className="text-sm" />
            <StatusBadge status={m.status} label={t.milestoneStatus[m.status]} />
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        <p className="text-muted-foreground">{v.revisionsUsed}: {m.revision_count}/{m.revision_cap}</p>
        {m.status === "DELIVERED_LIVE_WINDOW" && m.auto_release_at ? <Countdown until={m.auto_release_at} label={v.countdown} /> : null}
        {m.status === "DISPUTED" ? <p className="rounded-lg bg-amber-50 p-3 text-amber-900 dark:bg-amber-950 dark:text-amber-100">{t.dispute.frozen}</p> : null}
        {m.live_url ? (
          <a href={m.live_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 break-all font-medium text-primary underline-offset-4 hover:underline">
            <ExternalLink className="size-4 shrink-0" />{m.live_url}
          </a>
        ) : null}
        {files.length ? (
          <div>
            <p className="mb-2 font-medium">{v.title}</p>
            <ul className="flex flex-col gap-2">
              {files.map((d) => (
                <li key={d.id} className="flex flex-col gap-1 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
                  <span>{v[d.kind]} · {v.version} {d.version} · {fmtDate(d.created_at, lang, true)}{d.note ? ` · ${d.note}` : ""}</span>
                  <span className="flex gap-3">
                    {d.signedUrl ? <a className="text-primary underline-offset-4 hover:underline" href={d.signedUrl} target="_blank" rel="noreferrer">{t.common.download}</a> : null}
                    {d.live_url ? <a className="text-primary underline-offset-4 hover:underline" href={d.live_url} target="_blank" rel="noreferrer">{t.common.open}</a> : null}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {waiting ? <p className="text-muted-foreground">{waiting}</p> : null}
        {role !== "admin" ? <MilestoneActions deal={room.deal} m={m} role={role} lang={lang} t={t} isNext={isNext} /> : null}
      </CardContent>
    </Card>
  );
}
