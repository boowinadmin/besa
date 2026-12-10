import { BadgeCheck, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CopyButton } from "@/components/deals/copy-button";
import { FeeBreakdown } from "@/components/deals/fee-breakdown";
import { fmtDate } from "@/components/deals/money";
import { ActionForm } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formMessages } from "@/i18n/form-messages";
import { pageContext } from "@/i18n/page";
import type { Currency } from "@/lib/money/currency";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { claimLinkAction } from "@/server/actions/deals";
import { getSessionUser } from "@/server/auth";

interface LinkRow {
  slug: string; title: string; summary: string; currency: Currency; fee_payer: "buyer" | "provider" | "split";
  subtotal_cents: number; platform_fee_cents: number; total_buyer_payable_cents: number; provider_net_payout_cents: number;
  deadline_at: string | null; status: string; provider_slug: string | null; provider_name: string; provider_verified: boolean;
}

/** Public escrow link: locked terms, then sign in and pay. */
export default async function EscrowLinkPage({ params, searchParams }: PageProps<"/[lang]/deal/[slug]">) {
  const { lang, t } = await pageContext(params);
  const { slug } = await params;
  const created = (await searchParams).created === "1";
  const supabase = await createSupabaseServerClient();
  const [{ data }, user] = await Promise.all([supabase.rpc("get_escrow_link", { p_slug: slug }), getSessionUser().catch(() => null)]);
  const link = (data as LinkRow[] | null)?.[0];
  if (!link) notFound();
  const l = t.link;
  const open = link.status === "DRAFT";
  const own = user && link.provider_slug && user.profile?.role === "provider" && (await supabase.from("provider_profiles")
    .select("user_id").eq("slug", link.provider_slug).eq("user_id", user.id).maybeSingle()).data;

  return (
    <Card className="mx-auto w-full max-w-xl">
      <CardHeader>
        <p className="flex items-center gap-2 text-sm font-medium text-primary"><ShieldCheck className="size-4" />{l.viewTitle}</p>
        <CardTitle className="text-2xl">{link.title}</CardTitle>
        <CardDescription className="flex items-center gap-1">
          {l.offeredBy} {link.provider_name}
          {link.provider_verified ? <BadgeCheck className="size-4 text-primary" aria-label={t.common.verified} /> : null}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {created ? (
          <div className="flex flex-col gap-2 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100 sm:flex-row sm:items-center sm:justify-between">
            <span>{l.created}</span>
            <CopyButton value={`/${lang}/deal/${slug}`} label={t.common.copy} done={t.common.copied} />
          </div>
        ) : null}
        <p className="whitespace-pre-line text-sm">{link.summary}</p>
        <p className="text-sm text-muted-foreground">{t.room.deadline}: {fmtDate(link.deadline_at, lang)} · {t.feePayers[link.fee_payer]}</p>
        <FeeBreakdown f={{ ...link, fee_rule: "escrow_link" }} lang={lang} t={t} />
        <p className="text-xs text-muted-foreground">{l.lockedTerms} {l.howSafe}</p>
        {!open ? (
          <p className="rounded-lg bg-muted p-4 text-sm">{l.unavailable}</p>
        ) : own ? (
          <p className="rounded-lg bg-muted p-4 text-sm">{l.ownLink}</p>
        ) : user ? (
          <ActionForm action={claimLinkAction} submitLabel={l.acceptAndPay} messages={formMessages(t)}>
            <input type="hidden" name="lang" value={lang} />
            <input type="hidden" name="slug" value={slug} />
          </ActionForm>
        ) : (
          <Button asChild size="lg"><Link href={`/${lang}/login`}>{l.signInToPay}</Link></Button>
        )}
      </CardContent>
    </Card>
  );
}
