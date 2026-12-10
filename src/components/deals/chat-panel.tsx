import { TriangleAlert } from "lucide-react";

import { ActionForm } from "@/components/forms/action-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import type { Locale } from "@/i18n/config";
import { formMessages } from "@/i18n/form-messages";
import type { Dictionary } from "@/i18n/get-dictionary";
import { sendMessageAction } from "@/server/actions/delivery";
import type { DealRoom } from "@/server/queries/deals";
import { fmtDate } from "./money";

/** Evidence chat with the off-platform warning always visible. */
export function ChatPanel({ room, userId, canWrite, lang, t }: { room: DealRoom; userId: string; canWrite: boolean; lang: Locale; t: Dictionary }) {
  const c = t.chat;
  const funded = !!room.deal.funded_at;
  return (
    <Card>
      <CardHeader><CardTitle className="text-lg">{c.title}</CardTitle></CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        <p className="flex gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <span>{c.warning}{funded ? "" : ` ${c.masked}`}</span>
        </p>
        <ol className="flex max-h-[28rem] flex-col gap-3 overflow-y-auto">
          {room.messages.length ? room.messages.map((msg) => {
            const mine = msg.sender_id === userId;
            return (
              <li key={msg.id} className={`max-w-[85%] rounded-lg px-3 py-2 ${mine ? "self-end bg-primary text-primary-foreground" : "self-start bg-muted"}`}>
                <p className="text-xs opacity-75">{mine ? c.you : room.names.get(msg.sender_id) ?? "—"} · {fmtDate(msg.created_at, lang, true)}</p>
                <p className="whitespace-pre-line break-words">{msg.body}</p>
              </li>
            );
          }) : <li className="text-muted-foreground">{c.empty}</li>}
        </ol>
        {canWrite ? (
          <ActionForm action={sendMessageAction} submitLabel={c.send} messages={formMessages(t)} resetOnSuccess>
            <input type="hidden" name="lang" value={lang} /><input type="hidden" name="dealId" value={room.deal.id} />
            <Textarea name="body" required maxLength={4000} rows={2} placeholder={c.placeholder} aria-label={c.placeholder} />
          </ActionForm>
        ) : null}
      </CardContent>
    </Card>
  );
}
