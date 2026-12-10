import { NextResponse, type NextRequest } from "next/server";

import { centsToDecimal, toCsv } from "@/lib/csv";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSessionUser } from "@/server/auth";

export const dynamic = "force-dynamic";

/**
 * Fiscal accounting export. `?type=ledger` (default) lists every fund movement
 * with pass-through and platform fee in separate columns; `?type=payouts`
 * lists bank payouts to send/reconcile. Admin only.
 */
export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user?.isAdmin) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const db = createSupabaseAdminClient();
  const type = request.nextUrl.searchParams.get("type") === "payouts" ? "payouts" : "ledger";
  let csv: string;

  if (type === "ledger") {
    const { data } = await db.from("ledger_entries")
      .select("id, created_at, deal_id, milestone_id, entry_type, direction, currency, pass_through_amount_cents, platform_fee_amount_cents, idempotency_key, memo, deals(title, fee_rule)")
      .order("id").limit(50_000)
      .returns<{ id: number; created_at: string; deal_id: string; milestone_id: string | null; entry_type: string; direction: string;
        currency: string; pass_through_amount_cents: number; platform_fee_amount_cents: number; idempotency_key: string;
        memo: string | null; deals: { title: string; fee_rule: string } }[]>();
    csv = toCsv(
      ["entry_id", "date_utc", "deal_id", "deal_title", "fee_rule", "milestone_id", "entry_type", "direction", "currency",
        "pass_through_amount", "platform_fee_amount", "total", "idempotency_key", "memo"],
      (data ?? []).map((e) => [e.id, e.created_at, e.deal_id, e.deals.title, e.deals.fee_rule, e.milestone_id, e.entry_type,
        e.direction, e.currency, centsToDecimal(e.pass_through_amount_cents), centsToDecimal(e.platform_fee_amount_cents),
        centsToDecimal(e.pass_through_amount_cents + e.platform_fee_amount_cents), e.idempotency_key, e.memo])
    );
  } else {
    const { data } = await db.from("payouts")
      .select("id, created_at, deal_id, kind, currency, amount_cents, iban, account_holder_name, status, bank_reference, sent_at")
      .order("created_at").limit(50_000);
    csv = toCsv(
      ["payout_id", "created_utc", "deal_id", "kind", "currency", "amount", "iban", "account_holder", "status", "bank_reference", "sent_utc"],
      (data ?? []).map((p) => [p.id, p.created_at, p.deal_id, p.kind, p.currency, centsToDecimal(p.amount_cents), p.iban,
        p.account_holder_name, p.status, p.bank_reference, p.sent_at])
    );
    await db.from("payouts").update({ exported_at: new Date().toISOString() }).eq("status", "pending").is("exported_at", null);
  }

  return new NextResponse(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="besa-${type}-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
