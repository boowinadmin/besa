import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AudienceTag, PackageRow, ProviderCategory, ProviderProfileRow, SocialAccountRow } from "../types";

export interface DirectoryEntry extends ProviderProfileRow {
  display_name: string;
  from_price_cents: number | null;
  socials: Pick<SocialAccountRow, "platform" | "handle" | "followers">[];
}

export interface DirectoryFilters {
  category?: ProviderCategory;
  audience?: AudienceTag;
  q?: string;
  maxPriceCents?: number;
  verifiedOnly?: boolean;
}

type DirectoryRow = ProviderProfileRow & {
  service_packages: { price_cents: number; active: boolean }[];
  provider_social_accounts: Pick<SocialAccountRow, "platform" | "handle" | "followers" | "status">[];
};

/** Public directory. RLS returns only published providers and approved socials to visitors. */
export async function listProviders(f: DirectoryFilters): Promise<DirectoryEntry[]> {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("provider_profiles")
    .select("*, service_packages(price_cents, active), provider_social_accounts(platform, handle, followers, status)")
    .eq("published", true)
    .order("is_verified", { ascending: false })
    .order("reliability_score", { ascending: false })
    .limit(200);
  if (f.category) query = query.eq("category", f.category);
  if (f.audience) query = query.contains("audience_tags", [f.audience]);
  if (f.verifiedOnly) query = query.eq("is_verified", true);
  if (f.q) query = query.or(`headline.ilike.%${f.q.replace(/[%,()]/g, "")}%,slug.ilike.%${f.q.replace(/[%,()]/g, "")}%`);
  const { data, error } = await query.returns<DirectoryRow[]>();
  if (error) throw error;

  const names = await displayNames((data ?? []).map((p) => p.user_id));
  return (data ?? [])
    .map(({ service_packages, provider_social_accounts, ...p }) => {
      const prices = service_packages.filter((s) => s.active).map((s) => s.price_cents);
      return {
        ...p,
        display_name: names.get(p.user_id) ?? p.slug,
        from_price_cents: prices.length ? Math.min(...prices) : null,
        socials: provider_social_accounts.filter((s) => s.status === "approved"),
      };
    })
    .filter((p) => f.maxPriceCents === undefined || (p.from_price_cents ?? Infinity) <= f.maxPriceCents);
}

/** Display names come from a security-definer function so profiles stay private. */
export async function displayNames(ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map();
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("public_display_names", { p_ids: ids });
  const rows = (data as { id: string; display_name: string }[] | null) ?? [];
  return new Map(rows.map((r) => [r.id, r.display_name]));
}

export interface ProviderPage {
  profile: ProviderProfileRow;
  displayName: string;
  packages: PackageRow[];
  socials: SocialAccountRow[];
}

export async function getProviderBySlug(slug: string): Promise<ProviderPage | null> {
  const supabase = await createSupabaseServerClient();
  const { data: profile } = await supabase.from("provider_profiles").select("*").eq("slug", slug).maybeSingle<ProviderProfileRow>();
  if (!profile) return null;
  const [{ data: packages }, { data: socials }, names] = await Promise.all([
    supabase.from("service_packages").select("*").eq("provider_id", profile.user_id).eq("active", true)
      .order("price_cents").returns<PackageRow[]>(),
    supabase.from("provider_social_accounts").select("*").eq("provider_id", profile.user_id)
      .eq("status", "approved").returns<SocialAccountRow[]>(),
    displayNames([profile.user_id]),
  ]);
  return { profile, displayName: names.get(profile.user_id) ?? slug, packages: packages ?? [], socials: socials ?? [] };
}
