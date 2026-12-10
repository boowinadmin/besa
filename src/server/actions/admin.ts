"use server";

import { revalidatePath } from "next/cache";

import { getPaymentProvider } from "@/lib/payments";
import { computeSplit } from "@/lib/settlement";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { confirmFundingSchema, flagSchema, payoutSentSchema, resolveDisputeSchema, reviewSchema } from "@/lib/validation/admin";
import { getSessionUser } from "../auth";
import { audit, refreshFlags } from "../services/audit";
import type { ActionState, DealRow, InstructionRow, MilestoneRow } from "../types";
import { dbError, fail, parse } from "./_util";

async function admin() {
  const user = await getSessionUser();
  return user?.isAdmin ? user : null;
}
const refresh = () => revalidatePath("/", "layout");

/** Match the statement line exactly (reference, currency, amount), then record funding atomically. */
export async function confirmFundingAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await admin();
  if (!me) return fail("unauthorized");
  const p = parse(confirmFundingSchema, fd);
  if (!p.ok) return p.state;
  const db = createSupabaseAdminClient();
  const { data: ins } = await db.from("payment_instructions").select("*").eq("id", p.data.instructionId).single<InstructionRow>();
  if (!ins) return fail("not_found");
  const check = getPaymentProvider().confirmFunding(
    { referenceCode: ins.reference_code, currency: ins.currency, amountCents: ins.amount_cents },
    { currency: p.data.currency, amountCents: p.data.amount, description: p.data.description, bankTransactionId: p.data.bankTransactionId }
  );
  if (check.status !== "matched") return fail(check.status);
  const { data: deal, error } = await db.rpc("confirm_funding", {
    p_instruction_id: ins.id, p_bank_tx: p.data.bankTransactionId, p_admin: me.id,
  }).single<DealRow>();
  if (error) return dbError(error);
  await audit("deal.funded", me.id, ins.deal_id, { bank_tx: p.data.bankTransactionId });
  if (deal) await refreshFlags(deal);
  refresh();
  return { ok: true, message: "funded" };
}

/** Approving a bio code also gives the provider the Verified badge. */
export async function reviewSocialAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await admin();
  if (!me) return fail("unauthorized");
  const p = parse(reviewSchema, fd);
  if (!p.ok) return p.state;
  const db = createSupabaseAdminClient();
  const approved = p.data.decision === "approved";
  const { data, error } = await db.from("provider_social_accounts")
    .update({ status: p.data.decision, verified_by: me.id, verified_at: approved ? new Date().toISOString() : null })
    .eq("id", p.data.id).eq("status", "pending").select("provider_id").single();
  if (error) return dbError(error);
  if (approved && data) await db.from("provider_profiles").update({ is_verified: true }).eq("user_id", data.provider_id);
  await audit(`social.${p.data.decision}`, me.id, null, { social: p.data.id });
  refresh();
  return { ok: true, message: "saved" };
}

export async function reviewKycAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await admin();
  if (!me) return fail("unauthorized");
  const p = parse(reviewSchema, fd);
  if (!p.ok) return p.state;
  const { error } = await createSupabaseAdminClient().from("kyc_verifications").update({
    status: p.data.decision, reviewed_by: me.id, reviewed_at: new Date().toISOString(),
    rejection_reason: p.data.decision === "rejected" ? p.data.reason ?? null : null,
  }).eq("id", p.data.id).eq("status", "pending");
  if (error) return dbError(error);
  await audit(`kyc.${p.data.decision}`, me.id, null, { kyc: p.data.id });
  refresh();
  return { ok: true, message: "saved" };
}

export async function resolveDisputeAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await admin();
  if (!me) return fail("unauthorized");
  const p = parse(resolveDisputeSchema, fd);
  if (!p.ok) return p.state;
  const db = createSupabaseAdminClient();
  const { data: dispute } = await db.from("disputes").select("milestone_id, deal_id").eq("id", p.data.disputeId).single();
  if (!dispute?.milestone_id) return fail("not_found");
  let providerAmount: number | null = null;
  let feeKept: number | null = null;
  if (p.data.resolution === "SPLIT_SETTLED") {
    if (p.data.providerAmount === undefined) return fail("invalid_amount");
    const { data: m } = await db.from("milestones").select("*").eq("id", dispute.milestone_id).single<MilestoneRow>();
    if (!m) return fail("not_found");
    try {
      const split = computeSplit(m, p.data.providerAmount);
      providerAmount = split.provider_amount_cents;
      feeKept = split.fee_kept_cents;
    } catch {
      return fail("invalid_amount");
    }
  }
  const { error } = await db.rpc("resolve_dispute", {
    p_dispute_id: p.data.disputeId, p_resolution: p.data.resolution, p_admin: me.id,
    p_provider_amount: providerAmount, p_fee_kept: feeKept, p_note: p.data.note,
  });
  if (error) return dbError(error);
  await audit("dispute.resolved", me.id, dispute.deal_id, { resolution: p.data.resolution });
  refresh();
  return { ok: true, message: "saved" };
}

export async function markPayoutSentAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await admin();
  if (!me) return fail("unauthorized");
  const p = parse(payoutSentSchema, fd);
  if (!p.ok) return p.state;
  const db = createSupabaseAdminClient();
  const { data: payout } = await db.from("payouts").select("iban, kind").eq("id", p.data.id).single();
  if (!payout) return fail("not_found");
  if (!payout.iban && payout.kind !== "refund" && payout.kind !== "split_buyer") return fail("payout_not_ready");
  const { error } = await db.from("payouts").update({ status: "sent", sent_at: new Date().toISOString(), bank_reference: p.data.bankReference })
    .eq("id", p.data.id).eq("status", "pending");
  if (error) return dbError(error);
  await audit("payout.sent", me.id, null, { payout: p.data.id });
  refresh();
  return { ok: true, message: "saved" };
}

export async function reviewFlagAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await admin();
  if (!me) return fail("unauthorized");
  const p = parse(flagSchema, fd);
  if (!p.ok) return p.state;
  const { error } = await createSupabaseAdminClient().from("deal_flags")
    .update({ status: p.data.decision, reviewed_by: me.id, reviewed_at: new Date().toISOString() }).eq("id", p.data.id);
  if (error) return dbError(error);
  refresh();
  return { ok: true, message: "saved" };
}
