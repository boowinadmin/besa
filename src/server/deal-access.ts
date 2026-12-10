import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSessionUser, type SessionUser } from "./auth";
import type { DealRow, MilestoneRow } from "./types";

export type PartyRole = "buyer" | "provider";

/** Loads the deal through RLS (so only parties get it) and the caller's role on it. */
export async function dealForParty(dealId: string): Promise<{ user: SessionUser; deal: DealRow; role: PartyRole } | null> {
  const user = await getSessionUser();
  if (!user) return null;
  const supabase = await createSupabaseServerClient();
  const { data: deal } = await supabase.from("deals").select("*").eq("id", dealId).maybeSingle<DealRow>();
  if (!deal) return null;
  const role = deal.buyer_id === user.id ? "buyer" : deal.provider_id === user.id ? "provider" : null;
  return role ? { user, deal, role } : null;
}

export async function milestoneForParty(milestoneId: string) {
  const supabase = await createSupabaseServerClient();
  const { data: m } = await supabase.from("milestones").select("*").eq("id", milestoneId).maybeSingle<MilestoneRow>();
  if (!m) return null;
  const ctx = await dealForParty(m.deal_id);
  return ctx ? { ...ctx, milestone: m } : null;
}
