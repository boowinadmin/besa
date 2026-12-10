"use server";

import { revalidatePath } from "next/cache";

import { isLocale } from "@/i18n/config";
import { addHours, checkMilestoneTransition, type MilestoneStatus } from "@/lib/deal-state";
import { redactContacts } from "@/lib/risk/redact";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { disputeSchema, draftSchema, liveSchema, messageSchema } from "@/lib/validation/deals";
import { dealForParty, milestoneForParty } from "../deal-access";
import { audit } from "../services/audit";
import type { ActionState } from "../types";
import { dbError, fail, parse } from "./_util";

const lang = (fd: FormData) => (isLocale(String(fd.get("lang"))) ? String(fd.get("lang")) : "sq");
const ok = (message: string): ActionState => ({ ok: true, message });

type Loaded = NonNullable<Awaited<ReturnType<typeof milestoneForParty>>>;

async function load(fd: FormData, to: MilestoneStatus): Promise<{ ctx: Loaded; error?: undefined } | { error: ActionState }> {
  const ctx = await milestoneForParty(String(fd.get("milestoneId") ?? ""));
  if (!ctx) return { error: fail("not_found") };
  if (!checkMilestoneTransition(ctx.milestone.status, to, ctx.role).ok) return { error: fail("illegal_transition") };
  return { ctx };
}

function refresh(fd: FormData, dealId: string) {
  revalidatePath(`/${lang(fd)}/deals/${dealId}`);
}

export async function startMilestoneAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const r = await load(fd, "IN_PROGRESS");
  if (r.error !== undefined) return r.error;
  const { error } = await createSupabaseAdminClient().rpc("start_milestone", {
    p_milestone_id: r.ctx.milestone.id, p_role: r.ctx.role, p_actor: r.ctx.user.id,
  });
  if (error) return dbError(error);
  refresh(fd, r.ctx.deal.id);
  return ok("started");
}

/** Draft goes to the private vault (file) or as a preview link; every version is kept. */
export async function submitDraftAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const p = parse(draftSchema, fd);
  if (!p.ok) return p.state;
  const r = await load(fd, "DRAFT_SUBMITTED");
  if (r.error !== undefined) return r.error;
  const { ctx } = r;
  const file = fd.get("file");
  let storagePath: string | null = null;
  if (file instanceof File && file.size > 0) {
    if (file.size > 100 * 1024 * 1024) return fail("file_too_big");
    storagePath = `${ctx.deal.id}/${ctx.milestone.id}/${Date.now()}-${file.name.replace(/[^\w.-]/g, "_")}`;
    const up = await (await createSupabaseServerClient()).storage.from("deliverables").upload(storagePath, file, { contentType: file.type });
    if (up.error) return fail("upload");
  }
  if (!storagePath && !p.data.url) return fail("file_required");
  const db = createSupabaseAdminClient();
  const { count } = await db.from("deliverables").select("id", { count: "exact", head: true })
    .eq("milestone_id", ctx.milestone.id).eq("kind", "draft");
  const ins = await db.from("deliverables").insert({
    milestone_id: ctx.milestone.id, kind: "draft", version: (count ?? 0) + 1, storage_path: storagePath,
    live_url: p.data.url ?? null, note: p.data.note ?? null, uploaded_by: ctx.user.id,
  });
  if (ins.error) return dbError(ins.error);
  const { error } = await db.rpc("transition_milestone", {
    p_milestone_id: ctx.milestone.id, p_to: "DRAFT_SUBMITTED", p_role: "provider", p_actor_id: ctx.user.id, p_note: p.data.note ?? null,
  });
  if (error) return dbError(error);
  refresh(fd, ctx.deal.id);
  return ok("draft_submitted");
}

async function buyerDecision(fd: FormData, to: "DRAFT_APPROVED" | "REVISION_REQUESTED"): Promise<ActionState> {
  const r = await load(fd, to);
  if (r.error !== undefined) return r.error;
  if (to === "REVISION_REQUESTED" && r.ctx.milestone.revision_count >= r.ctx.milestone.revision_cap) return fail("revision_cap");
  const note = String(fd.get("note") ?? "").slice(0, 1000) || null;
  const { error } = await createSupabaseAdminClient().rpc("transition_milestone", {
    p_milestone_id: r.ctx.milestone.id, p_to: to, p_role: "buyer", p_actor_id: r.ctx.user.id, p_note: note,
  });
  if (error) return dbError(error);
  refresh(fd, r.ctx.deal.id);
  return ok(to === "DRAFT_APPROVED" ? "draft_approved" : "revision_requested");
}

export async function approveDraftAction(_: ActionState, fd: FormData) {
  return buyerDecision(fd, "DRAFT_APPROVED");
}
export async function requestRevisionAction(_: ActionState, fd: FormData) {
  return buyerDecision(fd, "REVISION_REQUESTED");
}

/** Live URL / final delivery starts the countdown to auto-release. */
export async function submitLiveAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const p = parse(liveSchema, fd);
  if (!p.ok) return p.state;
  const r = await load(fd, "DELIVERED_LIVE_WINDOW");
  if (r.error !== undefined) return r.error;
  const { ctx } = r;
  const db = createSupabaseAdminClient();
  const autoReleaseAt = addHours(new Date(), ctx.milestone.review_window_hours);
  const ins = await db.from("deliverables").insert({
    milestone_id: ctx.milestone.id, kind: ctx.deal.kind === "campaign" ? "live_proof" : "final", version: 1,
    live_url: p.data.url, uploaded_by: ctx.user.id,
  });
  if (ins.error && ins.error.code !== "23505") return dbError(ins.error);
  const { error } = await db.rpc("transition_milestone", {
    p_milestone_id: ctx.milestone.id, p_to: "DELIVERED_LIVE_WINDOW", p_role: "provider", p_actor_id: ctx.user.id,
    p_auto_release_at: autoReleaseAt.toISOString(), p_live_url: p.data.url,
  });
  if (error) return dbError(error);
  refresh(fd, ctx.deal.id);
  return ok("live_submitted");
}

export async function releaseEarlyAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const r = await load(fd, "RELEASED");
  if (r.error !== undefined) return r.error;
  const { error } = await createSupabaseAdminClient().rpc("release_milestone", {
    p_milestone_id: r.ctx.milestone.id, p_role: "buyer", p_actor: r.ctx.user.id,
  });
  if (error) return dbError(error);
  await audit("milestone.released", r.ctx.user.id, r.ctx.deal.id, { milestone: r.ctx.milestone.id });
  refresh(fd, r.ctx.deal.id);
  return ok("released");
}

export async function openDisputeAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const p = parse(disputeSchema, fd);
  if (!p.ok) return p.state;
  const r = await load(fd, "DISPUTED");
  if (r.error !== undefined) return r.error;
  const { error } = await createSupabaseAdminClient().rpc("open_dispute", {
    p_milestone_id: r.ctx.milestone.id, p_role: r.ctx.role, p_actor: r.ctx.user.id, p_reason: p.data.reason,
  });
  if (error) return dbError(error);
  await audit("dispute.opened", r.ctx.user.id, r.ctx.deal.id);
  refresh(fd, r.ctx.deal.id);
  return ok("dispute_opened");
}

/** Evidence chat: stored verbatim for arbitration, shown masked until the deal is funded. */
export async function sendMessageAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const p = parse(messageSchema, fd);
  if (!p.ok) return p.state;
  const ctx = await dealForParty(p.data.dealId);
  if (!ctx) return fail("not_found");
  if (["RELEASED", "REFUNDED", "SPLIT_SETTLED", "CANCELLED"].includes(ctx.deal.status)) return fail("deal_closed");
  const { error } = await createSupabaseAdminClient().from("messages").insert({
    deal_id: ctx.deal.id, sender_id: ctx.user.id, body: p.data.body, body_redacted: redactContacts(p.data.body),
  });
  if (error) return dbError(error);
  refresh(fd, ctx.deal.id);
  return { ok: true };
}
