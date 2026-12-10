import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { DealRow, DisputeRow, InstructionRow, SocialAccountRow } from "../types";

/** Admin queues. Callers must have passed requireAdmin(); these use the service role. */
const db = () => createSupabaseAdminClient();

async function names(ids: (string | null | undefined)[]): Promise<Map<string, string>> {
  const list = [...new Set(ids.filter((x): x is string => !!x))];
  if (!list.length) return new Map();
  const { data } = await db().from("profiles").select("id, display_name").in("id", list);
  return new Map((data ?? []).map((r) => [r.id as string, r.display_name as string]));
}

export async function queueCounts() {
  const c = (q: PromiseLike<{ count: number | null }>) => q.then((r) => r.count ?? 0);
  const [payments, socials, kyc, disputes, payouts, flags] = await Promise.all([
    c(db().from("payment_instructions").select("id", { count: "exact", head: true }).in("status", ["pending", "receipt_uploaded"])),
    c(db().from("provider_social_accounts").select("id", { count: "exact", head: true }).eq("status", "pending")),
    c(db().from("kyc_verifications").select("id", { count: "exact", head: true }).eq("status", "pending")),
    c(db().from("disputes").select("id", { count: "exact", head: true }).eq("status", "open")),
    c(db().from("payouts").select("id", { count: "exact", head: true }).eq("status", "pending")),
    c(db().from("deal_flags").select("id", { count: "exact", head: true }).eq("status", "open")),
  ]);
  return { payments, socials, kyc, disputes, payouts, flags };
}

export async function pendingPayments() {
  const { data } = await db().from("payment_instructions").select("*, deals(title, buyer_id, provider_id, total_buyer_payable_cents)")
    .in("status", ["pending", "receipt_uploaded"]).order("created_at")
    .returns<(InstructionRow & { deals: Pick<DealRow, "title" | "buyer_id" | "provider_id" | "total_buyer_payable_cents"> })[]>();
  const rows = data ?? [];
  const paths = rows.map((r) => r.receipt_path).filter((p): p is string => !!p);
  const signed = paths.length ? (await db().storage.from("receipts").createSignedUrls(paths, 900)).data ?? [] : [];
  const urls = new Map(signed.map((s) => [s.path, s.signedUrl]));
  const n = await names(rows.map((r) => r.deals.buyer_id));
  return rows.map((r) => ({ ...r, buyerName: n.get(r.deals.buyer_id ?? "") ?? "—", receiptUrl: r.receipt_path ? urls.get(r.receipt_path) ?? null : null }));
}

export async function pendingVerifications() {
  const [socials, kyc] = await Promise.all([
    db().from("provider_social_accounts").select("*").eq("status", "pending").order("created_at").returns<SocialAccountRow[]>(),
    db().from("kyc_verifications").select("*").eq("status", "pending").order("created_at")
      .returns<{ id: string; user_id: string; legal_name: string; document_type: string; document_path: string; created_at: string }[]>(),
  ]);
  const paths = (kyc.data ?? []).map((k) => k.document_path);
  const signed = paths.length ? (await db().storage.from("kyc").createSignedUrls(paths, 900)).data ?? [] : [];
  const urls = new Map(signed.map((s) => [s.path, s.signedUrl]));
  const n = await names([...(socials.data ?? []).map((s) => s.provider_id), ...(kyc.data ?? []).map((k) => k.user_id)]);
  return {
    socials: (socials.data ?? []).map((s) => ({ ...s, name: n.get(s.provider_id) ?? "—" })),
    kyc: (kyc.data ?? []).map((k) => ({ ...k, name: n.get(k.user_id) ?? "—", url: urls.get(k.document_path) ?? null })),
  };
}

export async function openDisputes() {
  const { data } = await db().from("disputes").select("*, deals(title, currency)").eq("status", "open").order("opened_at")
    .returns<(DisputeRow & { deals: { title: string; currency: "EUR" | "ALL" } })[]>();
  return data ?? [];
}

export async function pendingPayouts() {
  const { data } = await db().from("payouts").select("*, deals(title)").order("created_at", { ascending: false }).limit(300)
    .returns<{ id: string; deal_id: string; recipient_id: string; kind: string; currency: "EUR" | "ALL"; amount_cents: number;
      iban: string | null; account_holder_name: string | null; status: string; bank_reference: string | null; created_at: string;
      deals: { title: string } }[]>();
  const n = await names((data ?? []).map((p) => p.recipient_id));
  return (data ?? []).map((p) => ({ ...p, recipientName: n.get(p.recipient_id) ?? "—" }));
}

export async function openFlags() {
  const { data } = await db().from("deal_flags").select("*, deals(title, subtotal_cents, currency)").eq("status", "open")
    .order("created_at", { ascending: false })
    .returns<{ id: string; deal_id: string; kind: string; details: Record<string, unknown>; created_at: string;
      deals: { title: string; subtotal_cents: number; currency: "EUR" | "ALL" } }[]>();
  return data ?? [];
}
