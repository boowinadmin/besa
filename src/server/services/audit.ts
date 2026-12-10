import "server-only";

import { evaluateFlags } from "@/lib/risk/flags";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requestMeta } from "../request-meta";
import type { DealRow } from "../types";

export async function audit(action: string, actorId: string | null, dealId: string | null, details: object = {}) {
  const meta = await requestMeta();
  await createSupabaseAdminClient().from("audit_logs").insert({
    actor_id: actorId, deal_id: dealId, action, ip_hash: meta.ipHash, user_agent: meta.userAgent, details,
  });
}

/** Re-evaluates collusion flags for a deal (on creation, claim and funding). */
export async function refreshFlags(deal: DealRow) {
  if (!deal.buyer_id) return;
  const db = createSupabaseAdminClient();
  const [ips, ibans, users] = await Promise.all([
    db.from("audit_logs").select("actor_id, ip_hash").in("actor_id", [deal.buyer_id, deal.provider_id]).not("ip_hash", "is", null),
    db.from("payout_accounts").select("provider_id, iban_hash").in("provider_id", [deal.buyer_id, deal.provider_id]),
    db.from("profiles").select("id, created_at").in("id", [deal.buyer_id, deal.provider_id]),
  ]);
  const of = <T extends Record<string, unknown>>(rows: T[] | null, idKey: keyof T, id: string, val: keyof T) =>
    (rows ?? []).filter((r) => r[idKey] === id).map((r) => String(r[val]));
  const created = (id: string) => new Date(String((users.data ?? []).find((u) => u.id === id)?.created_at ?? Date.now()));
  const flags = evaluateFlags({
    subtotalCents: deal.subtotal_cents,
    currency: deal.currency,
    buyerIpHashes: of(ips.data, "actor_id", deal.buyer_id, "ip_hash"),
    providerIpHashes: of(ips.data, "actor_id", deal.provider_id, "ip_hash"),
    buyerIbanHashes: of(ibans.data, "provider_id", deal.buyer_id, "iban_hash"),
    providerIbanHashes: of(ibans.data, "provider_id", deal.provider_id, "iban_hash"),
    buyerCreatedAt: created(deal.buyer_id),
    providerCreatedAt: created(deal.provider_id),
    now: new Date(),
  });
  if (flags.length) {
    await db.from("deal_flags").upsert(
      flags.map((f) => ({ deal_id: deal.id, kind: f.kind, details: f.details })),
      { onConflict: "deal_id,kind", ignoreDuplicates: true }
    );
  }
}
