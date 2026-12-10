import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { PackageRow, ProviderProfileRow, SocialAccountRow } from "../types";

export interface ProviderSetup {
  profile: ProviderProfileRow | null;
  packages: PackageRow[];
  socials: SocialAccountRow[];
  kyc: { legal_name: string; status: "pending" | "approved" | "rejected"; rejection_reason: string | null } | null;
  payout: { iban: string; account_holder_name: string } | null;
  payoutReady: boolean;
}

export async function getProviderSetup(userId: string): Promise<ProviderSetup> {
  const supabase = await createSupabaseServerClient();
  const [profile, packages, socials, kyc, payout, ready] = await Promise.all([
    supabase.from("provider_profiles").select("*").eq("user_id", userId).maybeSingle<ProviderProfileRow>(),
    supabase.from("service_packages").select("*").eq("provider_id", userId).order("created_at").returns<PackageRow[]>(),
    supabase.from("provider_social_accounts").select("*").eq("provider_id", userId).order("created_at").returns<SocialAccountRow[]>(),
    supabase.from("kyc_verifications").select("legal_name, status, rejection_reason").eq("user_id", userId)
      .order("created_at", { ascending: false }).limit(1).maybeSingle<NonNullable<ProviderSetup["kyc"]>>(),
    supabase.from("payout_accounts").select("iban, account_holder_name").eq("provider_id", userId)
      .maybeSingle<NonNullable<ProviderSetup["payout"]>>(),
    supabase.rpc("payout_ready", { p_provider: userId }),
  ]);
  return {
    profile: profile.data ?? null,
    packages: packages.data ?? [],
    socials: socials.data ?? [],
    kyc: kyc.data ?? null,
    payout: payout.data ?? null,
    payoutReady: ready.data === true,
  };
}

export async function getBuyerProfile(userId: string) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("buyer_profiles").select("company_name, nipt_nuis").eq("user_id", userId)
    .maybeSingle<{ company_name: string | null; nipt_nuis: string | null }>();
  return data;
}

export async function getMyContact(userId: string) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("profile_contacts").select("phone, email").eq("user_id", userId)
    .maybeSingle<{ phone: string | null; email: string | null }>();
  return data;
}
