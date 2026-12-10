"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { isLocale } from "@/i18n/config";
import { TransitionError } from "@/lib/deal-state";
import { MoneyError } from "@/lib/money/minor-units";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createDealSchema, escrowLinkSchema, idSchema } from "@/lib/validation/deals";
import { getSessionUser } from "../auth";
import { dealForParty } from "../deal-access";
import { createEscrowLink, createMarketplaceDeal } from "../services/deals";
import { acceptDeal, claimEscrowLink, recordReceipt } from "../services/funding";
import type { ActionState, DealRow, InstructionRow } from "../types";
import { dbError, fail, parse } from "./_util";

const lang = (fd: FormData) => (isLocale(String(fd.get("lang"))) ? String(fd.get("lang")) : "sq");

function toState(e: unknown): ActionState {
  if (e instanceof TransitionError) return fail("illegal_transition");
  if (e instanceof MoneyError) return fail("invalid_amount");
  if (e instanceof Error && /^[a-z_]+$/.test(e.message)) return fail(e.message);
  return dbError(e as { code?: string; message?: string });
}

export async function createDealAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user || user.profile?.role !== "buyer") return fail("buyers_only");
  const p = parse(createDealSchema, fd, ["milestoneTitles", "milestonePercents"]);
  if (!p.ok) return p.state;
  if (p.data.providerId === user.id) return fail("own_link");
  let id: string;
  try {
    id = await createMarketplaceDeal(user.id, p.data);
  } catch (e) {
    return toState(e);
  }
  redirect(`/${lang(fd)}/deals/${id}`);
}

export async function createEscrowLinkAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user || user.profile?.role !== "provider") return fail("providers_only");
  const supabase = await createSupabaseServerClient();
  const { data: verified } = await supabase.from("provider_profiles").select("is_verified").eq("user_id", user.id).maybeSingle();
  if (!verified?.is_verified) return fail("verified_only");
  const p = parse(escrowLinkSchema, fd);
  if (!p.ok) return p.state;
  let slug: string;
  try {
    slug = await createEscrowLink(user.id, p.data);
  } catch (e) {
    return toState(e);
  }
  redirect(`/${lang(fd)}/deal/${slug}?created=1`);
}

export async function acceptDealAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const p = parse(idSchema, fd);
  if (!p.ok) return p.state;
  const ctx = await dealForParty(p.data.id);
  if (!ctx) return fail("not_found");
  try {
    await acceptDeal(ctx.deal, ctx.role, ctx.user.id);
  } catch (e) {
    return toState(e);
  }
  revalidatePath(`/${lang(fd)}/deals/${ctx.deal.id}`);
  return { ok: true, message: "accepted" };
}

export async function claimLinkAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  const slug = String(fd.get("slug") ?? "");
  if (!user) redirect(`/${lang(fd)}/login?next=/deal/${slug}`);
  if (!user.profile?.role) redirect(`/${lang(fd)}/onboarding`);
  const { data: deal } = await createSupabaseAdminClient().from("deals").select("*").eq("slug", slug).maybeSingle<DealRow>();
  if (!deal) return fail("not_found");
  try {
    await claimEscrowLink(deal, user.id);
  } catch (e) {
    return toState(e);
  }
  redirect(`/${lang(fd)}/deals/${deal.id}`);
}

export async function cancelDealAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const p = parse(idSchema, fd);
  if (!p.ok) return p.state;
  const ctx = await dealForParty(p.data.id);
  if (!ctx) return fail("not_found");
  const db = createSupabaseAdminClient();
  const { error } = await db.rpc("transition_deal", {
    p_deal_id: ctx.deal.id, p_to: "CANCELLED", p_role: ctx.role, p_actor_id: ctx.user.id, p_note: "Cancelled before funding",
  });
  if (error) return dbError(error);
  await db.from("payment_instructions").update({ status: "cancelled" }).eq("deal_id", ctx.deal.id).in("status", ["pending", "receipt_uploaded"]);
  revalidatePath(`/${lang(fd)}/deals/${ctx.deal.id}`);
  return { ok: true, message: "cancelled" };
}

export async function uploadReceiptAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const p = parse(idSchema, fd);
  if (!p.ok) return p.state;
  const ctx = await dealForParty(p.data.id);
  if (!ctx || ctx.role !== "buyer") return fail("unauthorized");
  const file = fd.get("receipt");
  if (!(file instanceof File) || file.size === 0 || file.size > 10 * 1024 * 1024) return fail("file_required");
  if (!["image/jpeg", "image/png", "application/pdf"].includes(file.type)) return fail("file_type");
  const supabase = await createSupabaseServerClient();
  const { data: instruction } = await supabase.from("payment_instructions").select("*").eq("deal_id", ctx.deal.id)
    .in("status", ["pending", "receipt_uploaded"]).maybeSingle<InstructionRow>();
  if (!instruction) return fail("not_found");
  const path = `${ctx.deal.id}/receipt-${Date.now()}.${file.type === "application/pdf" ? "pdf" : "jpg"}`;
  const up = await supabase.storage.from("receipts").upload(path, file, { contentType: file.type });
  if (up.error) return fail("upload");
  try {
    await recordReceipt(instruction, path);
  } catch (e) {
    return toState(e);
  }
  revalidatePath(`/${lang(fd)}/deals/${ctx.deal.id}`);
  return { ok: true, message: "receipt_uploaded" };
}
