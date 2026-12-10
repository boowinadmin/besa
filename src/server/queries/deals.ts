import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  BriefRow,
  DealRow,
  DeliverableRow,
  DisputeRow,
  EventRow,
  InstructionRow,
  MessageRow,
  MilestoneRow,
} from "../types";
import { displayNames } from "./providers";

export async function listMyDeals(userId: string): Promise<(DealRow & { counterparty: string })[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("deals")
    .select("*")
    .or(`buyer_id.eq.${userId},provider_id.eq.${userId}`)
    .order("created_at", { ascending: false })
    .returns<DealRow[]>();
  if (error) throw error;
  const ids = (data ?? []).flatMap((d) => [d.buyer_id, d.provider_id]).filter((x): x is string => !!x);
  const names = await displayNames([...new Set(ids)]);
  return (data ?? []).map((d) => {
    const other = d.buyer_id === userId ? d.provider_id : d.buyer_id;
    return { ...d, counterparty: (other && names.get(other)) || "—" };
  });
}

export interface DealRoom {
  deal: DealRow;
  milestones: MilestoneRow[];
  brief: BriefRow | null;
  deliverables: (DeliverableRow & { signedUrl: string | null })[];
  instruction: InstructionRow | null;
  disputes: DisputeRow[];
  events: EventRow[];
  messages: MessageRow[];
  names: Map<string, string>;
  contacts: { user_id: string; phone: string | null; email: string | null }[];
}

/** Everything the deal room shows. RLS limits this to the parties and admins. */
export async function getDealRoom(dealId: string): Promise<DealRoom | null> {
  const supabase = await createSupabaseServerClient();
  const { data: deal } = await supabase.from("deals").select("*").eq("id", dealId).maybeSingle<DealRow>();
  if (!deal) return null;

  const [milestones, brief, instruction, disputes, events, messages] = await Promise.all([
    supabase.from("milestones").select("*").eq("deal_id", dealId).order("position").returns<MilestoneRow[]>(),
    supabase.from("campaign_briefs").select("*").eq("deal_id", dealId).maybeSingle<BriefRow>(),
    supabase.from("payment_instructions").select("*").eq("deal_id", dealId)
      .order("created_at", { ascending: false }).limit(1).maybeSingle<InstructionRow>(),
    supabase.from("disputes").select("*").eq("deal_id", dealId).order("opened_at").returns<DisputeRow[]>(),
    supabase.from("deal_events").select("*").eq("deal_id", dealId).order("id").returns<EventRow[]>(),
    supabase.rpc("get_deal_messages", { p_deal_id: dealId }),
  ]);
  const mIds = (milestones.data ?? []).map((m) => m.id);
  const { data: deliverables } = mIds.length
    ? await supabase.from("deliverables").select("*").in("milestone_id", mIds).order("created_at").returns<DeliverableRow[]>()
    : { data: [] as DeliverableRow[] };

  const paths = (deliverables ?? []).map((d) => d.storage_path).filter((p): p is string => !!p);
  const signed = paths.length
    ? (await supabase.storage.from("deliverables").createSignedUrls(paths, 3600)).data ?? []
    : [];
  const urlFor = new Map(signed.map((s) => [s.path, s.signedUrl]));

  const partyIds = [deal.buyer_id, deal.provider_id].filter((x): x is string => !!x);
  const [names, contacts] = await Promise.all([
    displayNames(partyIds),
    supabase.from("profile_contacts").select("user_id, phone, email").in("user_id", partyIds),
  ]);

  return {
    deal,
    milestones: milestones.data ?? [],
    brief: brief.data ?? null,
    deliverables: (deliverables ?? []).map((d) => ({ ...d, signedUrl: d.storage_path ? urlFor.get(d.storage_path) ?? null : null })),
    instruction: instruction.data ?? null,
    disputes: disputes.data ?? [],
    events: events.data ?? [],
    messages: (messages.data as MessageRow[] | null) ?? [],
    names,
    contacts: contacts.data ?? [],
  };
}

/** Count of RELEASED deals between this buyer and provider (drives the 4% repeat rate). */
export async function completedDealsBetween(buyerId: string, providerId: string): Promise<number> {
  const { createSupabaseAdminClient } = await import("@/lib/supabase/admin");
  const { count } = await createSupabaseAdminClient()
    .from("deals")
    .select("id", { count: "exact", head: true })
    .eq("buyer_id", buyerId)
    .eq("provider_id", providerId)
    .eq("status", "RELEASED");
  return count ?? 0;
}
