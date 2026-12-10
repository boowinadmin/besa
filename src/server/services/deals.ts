import "server-only";

import { addHours, liveWindowHoursFor, type PostFormat } from "@/lib/deal-state";
import { dealSlug, termsHash } from "@/lib/deal-terms";
import { allocateByBps, calculateFees, marketplaceRule, type FeeBreakdown } from "@/lib/fees";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { CreateDealInput, EscrowLinkInput } from "@/lib/validation/deals";
import { completedDealsBetween } from "../queries/deals";
import type { DealRow } from "../types";
import { audit, refreshFlags } from "./audit";

interface MilestoneDraft {
  title: string;
  bps: number;
  revisionCap: number;
  reviewWindowHours: number;
}

function milestonePayload(fees: FeeBreakdown, drafts: MilestoneDraft[]) {
  const bps = drafts.map((d) => d.bps);
  const amounts = allocateByBps(fees.subtotal_cents, bps);
  const nets = allocateByBps(fees.provider_net_payout_cents, bps);
  const feeParts = allocateByBps(fees.platform_fee_cents, bps);
  return drafts.map((d, i) => ({
    position: i + 1,
    title: d.title,
    amount_cents: amounts[i],
    provider_net_cents: nets[i],
    platform_fee_cents: feeParts[i],
    revision_cap: d.revisionCap,
    review_window_hours: d.reviewWindowHours,
  }));
}

function dealPayload(id: string, fees: FeeBreakdown, extra: Record<string, unknown>) {
  return {
    id,
    slug: dealSlug(),
    fee_rule: fees.rule,
    fee_payer: fees.feePayer,
    subtotal_cents: fees.subtotal_cents,
    platform_fee_cents: fees.platform_fee_cents,
    buyer_fee_cents: fees.buyer_fee_cents,
    provider_fee_cents: fees.provider_fee_cents,
    total_buyer_payable_cents: fees.total_buyer_payable_cents,
    provider_net_payout_cents: fees.provider_net_payout_cents,
    ...extra,
  };
}

/** Buyer proposes a marketplace deal. The fee rule comes from the database, never the client. */
export async function createMarketplaceDeal(buyerId: string, input: CreateDealInput): Promise<string> {
  const rule = marketplaceRule(await completedDealsBetween(buyerId, input.providerId));
  const fees = calculateFees({ subtotalCents: input.amount, currency: input.currency, rule });
  const id = crypto.randomUUID();

  let drafts: MilestoneDraft[];
  let brief: Record<string, unknown> | null = null;
  if (input.kind === "campaign") {
    const format = (["story", "feed", "reel", "tiktok", "youtube"] as const)
      .filter((f) => input[f] > 0)
      .map((f) => ({ type: f, count: input[f] }));
    if (!format.length) throw new Error("format_required");
    const window = liveWindowHoursFor(format.map((f) => f.type as PostFormat));
    brief = {
      platform: input.platform,
      format,
      required_tags: input.requiredTags,
      required_links: input.requiredLinks,
      posting_deadline: input.postingDeadline.toISOString(),
      draft_approval_required: true,
      live_window_hours: window,
    };
    drafts = [{ title: input.title, bps: 10_000, revisionCap: input.revisionCap, reviewWindowHours: window }];
  } else {
    const total = input.milestonePercents.reduce((a, b) => a + b, 0);
    if (total !== 100 || input.milestonePercents.length !== input.milestoneTitles.length) throw new Error("percent_sum");
    drafts = input.milestoneTitles.map((title, i) => ({
      title,
      bps: (input.milestonePercents[i] ?? 0) * 100,
      revisionCap: input.revisionCap,
      reviewWindowHours: 24,
    }));
  }

  const deal = dealPayload(id, fees, {
    kind: input.kind,
    buyer_id: buyerId,
    provider_id: input.providerId,
    package_id: input.packageId ?? null,
    created_by: buyerId,
    title: input.title,
    summary: input.summary,
    currency: input.currency,
    deadline_at: input.deadline?.toISOString() ?? null,
  });
  const db = createSupabaseAdminClient();
  const { error } = await db.rpc("create_deal", { p_deal: deal, p_milestones: milestonePayload(fees, drafts), p_brief: brief });
  if (error) throw error;
  await audit("deal.created", buyerId, id, { rule });
  const { data } = await db.from("deals").select("*").eq("id", id).single<DealRow>();
  if (data) await refreshFlags(data);
  return id;
}

/** Provider creates a shareable link with terms locked from the start. */
export async function createEscrowLink(providerId: string, input: EscrowLinkInput): Promise<string> {
  const fees = calculateFees({ subtotalCents: input.amount, currency: input.currency, rule: "escrow_link", feePayer: input.feePayer });
  const id = crypto.randomUUID();
  const milestones = milestonePayload(fees, [{ title: input.title, bps: 10_000, revisionCap: 1, reviewWindowHours: 24 }]);
  const terms = { ...input, fees, milestones };
  const deal = dealPayload(id, fees, {
    kind: "escrow_link",
    buyer_id: null,
    provider_id: providerId,
    created_by: providerId,
    title: input.title,
    summary: input.summary,
    currency: input.currency,
    deadline_at: input.deadline.toISOString(),
    terms_locked_at: new Date().toISOString(),
    terms_hash: termsHash(terms),
  });
  const { error } = await createSupabaseAdminClient().rpc("create_deal", { p_deal: deal, p_milestones: milestones, p_brief: null });
  if (error) throw error;
  await audit("link.created", providerId, id);
  return (deal as { slug: string }).slug;
}

export { addHours };
