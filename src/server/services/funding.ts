import "server-only";

import { addHours, assertDealTransition, PAYMENT_DEADLINE_HOURS } from "@/lib/deal-state";
import { termsHash } from "@/lib/deal-terms";
import { getPaymentProvider } from "@/lib/payments";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { DealRow, InstructionRow } from "../types";
import { audit, refreshFlags } from "./audit";

/** Issues the bank-transfer instruction. Retries the deterministic code on a (rare) collision. */
async function issueInstruction(deal: DealRow): Promise<void> {
  const db = createSupabaseAdminClient();
  const provider = getPaymentProvider();
  const now = new Date();
  for (let attempt = 0; attempt < 5; attempt++) {
    const intent = provider.createEscrowIntent({
      dealId: deal.id, currency: deal.currency, amountCents: deal.total_buyer_payable_cents, createdAt: now, attempt,
    });
    const { error } = await db.from("payment_instructions").insert({
      deal_id: deal.id,
      provider: intent.provider,
      rail: intent.rail,
      reference_code: intent.referenceCode,
      currency: intent.currency,
      amount_cents: intent.amountCents,
      expires_at: intent.expiresAt.toISOString(),
    });
    if (!error) {
      await db.from("deals").update({ payment_due_at: intent.expiresAt.toISOString() }).eq("id", deal.id);
      return;
    }
    if (error.code !== "23505") throw error;
  }
  throw new Error("could not allocate a unique reference code");
}

// Fields that change during the deal lifecycle are left out of the terms fingerprint.
const VOLATILE = new Set(["id", "status", "created_at", "updated_at", "terms_locked_at", "terms_hash", "funded_at", "closed_at"]);

/** Counterparty accepts a DRAFT marketplace deal: terms are hashed, locked, and funding is requested. */
export async function acceptDeal(deal: DealRow, role: "buyer" | "provider", actorId: string): Promise<void> {
  assertDealTransition(deal.status, "AWAITING_FUNDING", role);
  if (deal.created_by === actorId) throw new Error("counterparty_must_accept");
  const db = createSupabaseAdminClient();
  const [{ data: milestones }, { data: brief }] = await Promise.all([
    db.from("milestones").select("position, title, amount_cents, provider_net_cents, platform_fee_cents, revision_cap").eq("deal_id", deal.id),
    db.from("campaign_briefs").select("*").eq("deal_id", deal.id).maybeSingle(),
  ]);
  const terms = Object.fromEntries(Object.entries(deal).filter(([k]) => !VOLATILE.has(k)));
  const hash = termsHash({ terms, milestones, brief });
  const lock = await db.from("deals").update({ terms_locked_at: new Date().toISOString(), terms_hash: hash })
    .eq("id", deal.id).is("terms_locked_at", null);
  if (lock.error) throw lock.error;
  const tr = await db.rpc("transition_deal", { p_deal_id: deal.id, p_to: "AWAITING_FUNDING", p_role: role, p_actor_id: actorId, p_note: "Terms accepted" });
  if (tr.error) throw tr.error;
  await issueInstruction(deal);
  await audit("deal.accepted", actorId, deal.id);
}

/** Buyer claims an escrow link: becomes the buyer, accepts the locked terms, gets bank details. */
export async function claimEscrowLink(deal: DealRow, buyerId: string): Promise<void> {
  if (deal.kind !== "escrow_link" || deal.status !== "DRAFT" || deal.buyer_id) throw new Error("link_unavailable");
  if (deal.provider_id === buyerId) throw new Error("own_link");
  const db = createSupabaseAdminClient();
  const claim = await db.from("deals").update({ buyer_id: buyerId }).eq("id", deal.id).is("buyer_id", null).select("*").single<DealRow>();
  if (claim.error) throw claim.error;
  const tr = await db.rpc("transition_deal", { p_deal_id: deal.id, p_to: "AWAITING_FUNDING", p_role: "buyer", p_actor_id: buyerId, p_note: "Escrow link accepted" });
  if (tr.error) throw tr.error;
  await issueInstruction(claim.data);
  await audit("link.claimed", buyerId, deal.id);
  await refreshFlags(claim.data);
}

export async function recordReceipt(instruction: InstructionRow, path: string): Promise<void> {
  const { error } = await createSupabaseAdminClient().from("payment_instructions")
    .update({ status: "receipt_uploaded", receipt_path: path, receipt_uploaded_at: new Date().toISOString() })
    .eq("id", instruction.id).in("status", ["pending", "receipt_uploaded"]);
  if (error) throw error;
}

export { PAYMENT_DEADLINE_HOURS, addHours };
