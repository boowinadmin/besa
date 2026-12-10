import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

import { getServerEnv } from "@/lib/env/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

function authorized(request: NextRequest): boolean {
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${getServerEnv().CRON_SECRET}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Runs every 5 minutes (vercel.json). Releases milestones whose live/review
 * window has passed unchallenged, and cancels deals not funded within 48h.
 * Safe to run twice: release_milestone rejects a second RELEASED transition and
 * payouts/ledger rows use idempotency keys.
 */
export async function GET(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const db = createSupabaseAdminClient();
  const now = new Date().toISOString();

  const { data: due } = await db.from("milestones").select("id")
    .eq("status", "DELIVERED_LIVE_WINDOW").lte("auto_release_at", now).limit(200);
  const released: string[] = [];
  const failed: { id: string; error: string }[] = [];
  for (const m of due ?? []) {
    const { error } = await db.rpc("release_milestone", { p_milestone_id: m.id, p_role: "system", p_actor: null });
    if (error) failed.push({ id: m.id, error: error.message });
    else released.push(m.id);
  }

  const { data: unpaid } = await db.from("deals").select("id")
    .eq("status", "AWAITING_FUNDING").lte("payment_due_at", now).limit(200);
  const cancelled: string[] = [];
  for (const d of unpaid ?? []) {
    const { error } = await db.rpc("transition_deal", {
      p_deal_id: d.id, p_to: "CANCELLED", p_role: "system", p_actor_id: null, p_note: "Not funded within 48 hours",
    });
    if (error) continue;
    await db.from("payment_instructions").update({ status: "expired" }).eq("deal_id", d.id).in("status", ["pending", "receipt_uploaded"]);
    cancelled.push(d.id);
  }

  return NextResponse.json({ ranAt: now, released, cancelled, failed });
}
