import { notFound } from "next/navigation";

import { ChatPanel } from "@/components/deals/chat-panel";
import { FundingPanel } from "@/components/deals/funding-panel";
import { MilestoneCard } from "@/components/deals/milestone-card";
import { fmtDate, Money } from "@/components/deals/money";
import { StatusBadge } from "@/components/deals/status-badge";
import { TermsCard } from "@/components/deals/terms-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { pageContext } from "@/i18n/page";
import { requireOnboarded } from "@/server/auth";
import { bankInfoFor } from "@/server/bank";
import { getDealRoom } from "@/server/queries/deals";

const CLOSED = new Set(["RELEASED", "REFUNDED", "SPLIT_SETTLED", "CANCELLED"]);

export default async function DealRoomPage({ params }: PageProps<"/[lang]/deals/[id]">) {
  const { lang, t } = await pageContext(params);
  const { id } = await params;
  const user = await requireOnboarded(lang);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const room = await getDealRoom(id);
  if (!room) notFound();

  const { deal } = room;
  const role = deal.buyer_id === user.id ? "buyer" : deal.provider_id === user.id ? "provider" : user.isAdmin ? "admin" : null;
  if (!role) notFound();
  const r = t.room;
  const funded = !!deal.funded_at;
  const showFunding = ["AWAITING_FUNDING", "FUNDED"].includes(deal.status);

  return (
    <>
      <section className="bleed hero-ground -mt-8 py-10 text-white md:-mt-12 md:py-12">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gold">{t.kinds[deal.kind]}</p>
            <h1 className="break-words text-3xl font-extrabold md:text-5xl">{deal.title}</h1>
            <div className="mt-3"><StatusBadge status={deal.status} label={t.dealStatus[deal.status]} /></div>
          </div>
          <div className="md:text-right">
            <p className="text-xs font-semibold text-white/70">{t.fees.buyerPays}</p>
            <Money cents={deal.total_buyer_payable_cents} currency={deal.currency} lang={lang} className="text-3xl font-extrabold md:text-4xl" />
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-6">
          {showFunding ? (
            <FundingPanel deal={deal} instruction={room.instruction} bank={bankInfoFor(deal.currency)} isBuyer={role === "buyer"} lang={lang} t={t} />
          ) : null}
          <TermsCard room={room} role={role} userId={user.id} lang={lang} t={t} />
          {room.milestones.length ? (
            <section className="flex flex-col gap-4">
              <h2 className="text-xl font-extrabold">{t.vault.title}</h2>
              {room.milestones.map((m) => <MilestoneCard key={m.id} room={room} m={m} role={role} lang={lang} t={t} />)}
            </section>
          ) : null}
        </div>

        <aside className="flex min-w-0 flex-col gap-6">
          <ChatPanel room={room} userId={user.id} canWrite={role !== "admin" && !CLOSED.has(deal.status)} lang={lang} t={t} />

          <Card>
            <CardHeader><CardTitle className="text-lg">{r.contacts}</CardTitle></CardHeader>
            <CardContent className="text-sm">
              {funded ? (
                <ul className="flex flex-col gap-2">
                  {room.contacts.map((c) => (
                    <li key={c.user_id} className="break-all">
                      <span className="font-medium">{room.names.get(c.user_id) ?? "—"}</span>
                      {c.email ? <> · {c.email}</> : null}
                      {c.phone ? <> · {c.phone}</> : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground">{r.contactsHidden}</p>
              )}
            </CardContent>
          </Card>

          {room.disputes.filter((d) => d.status === "resolved").map((d) => (
            <Card key={d.id}>
              <CardHeader><CardTitle className="text-lg">{t.dispute.resolved}</CardTitle></CardHeader>
              <CardContent className="flex flex-col gap-1 text-sm">
                <p className="font-medium">{d.resolution ? t.dealStatus[d.resolution] : null}</p>
                {d.resolution_note ? <p className="whitespace-pre-line text-muted-foreground">{d.resolution_note}</p> : null}
              </CardContent>
            </Card>
          ))}

          <Card>
            <CardHeader><CardTitle className="text-lg">{r.history}</CardTitle></CardHeader>
            <CardContent>
              {room.events.length ? (
                <ol className="flex flex-col gap-2 text-sm">
                  {room.events.map((e) => (
                    <li key={e.id} className="flex flex-col">
                      <span>
                        {e.milestone_id
                          ? t.milestoneStatus[e.to_status as keyof typeof t.milestoneStatus] ?? e.to_status
                          : t.dealStatus[e.to_status as keyof typeof t.dealStatus] ?? e.to_status}
                      </span>
                      <span className="text-xs text-muted-foreground">{fmtDate(e.created_at, lang, true)}</span>
                    </li>
                  ))}
                </ol>
              ) : <p className="text-sm text-muted-foreground">{t.common.none}</p>}
            </CardContent>
          </Card>
        </aside>
      </div>
    </>
  );
}
