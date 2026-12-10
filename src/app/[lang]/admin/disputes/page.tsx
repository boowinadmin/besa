import Link from "next/link";

import { AdminHeader, Empty } from "@/components/admin/admin-tabs";
import { fmtDate, Money } from "@/components/deals/money";
import { ActionForm } from "@/components/forms/action-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { formMessages } from "@/i18n/form-messages";
import { pageContext } from "@/i18n/page";
import { resolveDisputeAction } from "@/server/actions/admin";
import { requireAdmin } from "@/server/auth";
import { openDisputes } from "@/server/queries/admin";
import { getDealRoom } from "@/server/queries/deals";

const box = "flex min-w-0 flex-col gap-2 rounded-lg border p-3 text-sm";

export default async function AdminDisputes({ params }: PageProps<"/[lang]/admin/disputes">) {
  const { lang, t } = await pageContext(params);
  await requireAdmin(lang);
  const disputes = await openDisputes();
  const rooms = await Promise.all(disputes.map((d) => getDealRoom(d.deal_id)));
  const x = t.admin.disputes;

  return (
    <>
      <AdminHeader lang={lang} t={t} active="disputes" />
      <h2 className="text-lg font-semibold">{x.title}</h2>
      {disputes.length ? disputes.map((d, i) => {
        const room = rooms[i];
        if (!room) return null;
        const m = room.milestones.find((ms) => ms.id === d.milestone_id);
        const drafts = room.deliverables.filter((v) => v.milestone_id === d.milestone_id);
        const name = (id: string) => room.names.get(id) ?? "—";
        return (
          <Card key={d.id}>
            <CardHeader>
              <CardTitle className="text-base">
                <Link href={`/${lang}/deals/${d.deal_id}`} className="hover:underline">{d.deals.title}</Link>
                {m ? <span className="font-normal text-muted-foreground"> · {m.title}</span> : null}
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                {x.openedBy}: {name(d.opened_by)} ({d.opened_by_role}) · {fmtDate(d.opened_at, lang, true)}
              </p>
              <p className="whitespace-pre-line rounded-lg bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100">{d.reason}</p>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="grid gap-3 lg:grid-cols-3">
                <section className={box}>
                  <h3 className="font-semibold">{x.brief}</h3>
                  {room.brief ? (
                    <>
                      <p>{t.platforms[room.brief.platform]} · {room.brief.format.map((f) => `${f.count}× ${f.type}`).join(", ")}</p>
                      {room.brief.required_tags.length ? <p className="break-words">{room.brief.required_tags.join(" ")}</p> : null}
                      {room.brief.required_links.length ? <p className="break-all">{room.brief.required_links.join(" ")}</p> : null}
                    </>
                  ) : null}
                  {m ? <p className="whitespace-pre-line text-muted-foreground">{m.description}</p> : null}
                  {room.deal.terms_hash ? <p className="break-all font-mono text-xs text-muted-foreground">{t.room.lockedHash}: {room.deal.terms_hash}</p> : null}
                </section>
                <section className={box}>
                  <h3 className="font-semibold">{x.approvedDraft}</h3>
                  {drafts.length ? (
                    <ul className="flex flex-col gap-1">
                      {drafts.map((v) => (
                        <li key={v.id} className="break-all">
                          {t.vault[v.kind]} v{v.version} · {fmtDate(v.created_at, lang, true)}{" "}
                          {v.signedUrl ? <a href={v.signedUrl} target="_blank" rel="noreferrer" className="underline">{t.common.open}</a> : null}
                          {v.live_url ? <a href={v.live_url} target="_blank" rel="noreferrer" className="underline">{v.live_url}</a> : null}
                          {v.note ? <span className="block text-muted-foreground">{v.note}</span> : null}
                        </li>
                      ))}
                    </ul>
                  ) : <p className="text-muted-foreground">{t.common.none}</p>}
                  {m?.live_url ? (
                    <p className="break-all"><span className="font-semibold">{x.liveUrl}:</span>{" "}
                      <a href={m.live_url} target="_blank" rel="noreferrer" className="underline">{m.live_url}</a></p>
                  ) : null}
                </section>
                <section className={box}>
                  <h3 className="font-semibold">{x.chatLog}</h3>
                  {room.messages.length ? (
                    <ol className="flex max-h-72 flex-col gap-2 overflow-y-auto">
                      {room.messages.map((msg) => (
                        <li key={msg.id}>
                          <span className="font-medium">{name(msg.sender_id)}</span>{" "}
                          <span className="text-xs text-muted-foreground">{fmtDate(msg.created_at, lang, true)}</span>
                          <p className="whitespace-pre-line break-words">{msg.body}</p>
                        </li>
                      ))}
                    </ol>
                  ) : <p className="text-muted-foreground">{t.common.none}</p>}
                </section>
              </div>

              <ActionForm action={resolveDisputeAction} submitLabel={x.submit} messages={formMessages(t)} className="rounded-lg bg-muted/50 p-3">
                <input type="hidden" name="disputeId" value={d.id} />
                {m ? (
                  <p className="text-sm">{x.held}: <Money cents={m.amount_cents} currency={room.deal.currency} lang={lang} className="font-semibold" /></p>
                ) : null}
                <div className="grid gap-3 md:grid-cols-2">
                  <Field label={x.resolve}>
                    <Select name="resolution" defaultValue="RELEASED">
                      <option value="RELEASED">{x.release}</option>
                      <option value="REFUNDED">{x.refund}</option>
                      <option value="SPLIT_SETTLED">{x.split}</option>
                    </Select>
                  </Field>
                  <Field label={x.providerAmount}><Input name="providerAmount" inputMode="decimal" placeholder="0.00" /></Field>
                </div>
                <Field label={x.note}><Textarea name="note" required minLength={5} rows={3} /></Field>
              </ActionForm>
            </CardContent>
          </Card>
        );
      }) : <Empty t={t} />}
    </>
  );
}
