"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { isLocale } from "@/i18n/config";
import { generateBioCode } from "@/lib/payments/reference-code";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  buyerProfileSchema,
  chooseRoleSchema,
  kycSchema,
  packageSchema,
  payoutAccountSchema,
  providerProfileSchema,
  socialAccountSchema,
} from "@/lib/validation/onboarding";
import { getSessionUser } from "../auth";
import { ibanHash } from "../request-meta";
import type { ActionState } from "../types";
import { dbError, done, fail, parse } from "./_util";

const lang = (fd: FormData) => (isLocale(String(fd.get("lang"))) ? String(fd.get("lang")) : "sq");

async function saveContact(userId: string, phone: string | undefined, email: string | null) {
  const supabase = await createSupabaseServerClient();
  await supabase.from("profile_contacts").upsert({ user_id: userId, phone: phone ?? null, email });
}

export async function chooseRoleAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) return fail("unauthorized");
  const p = parse(chooseRoleSchema, fd);
  if (!p.ok) return p.state;
  if (user.profile?.role) redirect(`/${lang(fd)}/onboarding/${user.profile.role}`);
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("profiles").update({ role: p.data.role }).eq("id", user.id);
  if (error) return dbError(error);
  redirect(`/${lang(fd)}/onboarding/${p.data.role}`);
}

async function markOnboarded(userId: string) {
  await createSupabaseAdminClient().from("profiles").update({ onboarded_at: new Date().toISOString() })
    .eq("id", userId).is("onboarded_at", null);
}

export async function saveBuyerProfileAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user || user.profile?.role !== "buyer") return fail("unauthorized");
  const p = parse(buyerProfileSchema, fd);
  if (!p.ok) return p.state;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("buyer_profiles").upsert({
    user_id: user.id,
    company_name: p.data.companyName ?? null,
    nipt_nuis: p.data.niptNuis ?? null,
  });
  if (error) return dbError(error);
  await saveContact(user.id, p.data.phone, user.email);
  await markOnboarded(user.id);
  revalidatePath("/", "layout");
  return done();
}

export async function saveProviderProfileAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user || user.profile?.role !== "provider") return fail("unauthorized");
  const p = parse(providerProfileSchema, fd, ["audienceTags"]);
  if (!p.ok) return p.state;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("provider_profiles").upsert({
    user_id: user.id,
    slug: p.data.slug,
    headline: p.data.headline,
    bio: p.data.bio,
    category: p.data.category,
    audience_tags: p.data.audienceTags,
    city: p.data.city ?? null,
    published: p.data.published,
  });
  if (error) return error.code === "23505" ? fail("slug_taken") : dbError(error);
  await saveContact(user.id, p.data.phone, user.email);
  await markOnboarded(user.id);
  revalidatePath("/", "layout");
  return done();
}

export async function savePackageAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user || user.profile?.role !== "provider") return fail("unauthorized");
  const p = parse(packageSchema, fd);
  if (!p.ok) return p.state;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("service_packages").insert({
    provider_id: user.id,
    title: p.data.title,
    description: p.data.description,
    deliverables: p.data.deliverables,
    turnaround_days: p.data.turnaroundDays,
    revision_cap: p.data.revisionCap,
    price_cents: p.data.price,
    currency: "EUR",
  });
  if (error) return dbError(error);
  revalidatePath("/", "layout");
  return done();
}

export async function togglePackageAction(fd: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  const supabase = await createSupabaseServerClient();
  await supabase.from("service_packages").update({ active: fd.get("active") === "true" })
    .eq("id", String(fd.get("id"))).eq("provider_id", user.id);
  revalidatePath("/", "layout");
}

/** Bio code is generated server-side; the provider pastes it in their bio and an admin verifies. */
export async function addSocialAccountAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user || user.profile?.role !== "provider") return fail("unauthorized");
  const p = parse(socialAccountSchema, fd);
  if (!p.ok) return p.state;
  const base = { instagram: "https://instagram.com/", tiktok: "https://tiktok.com/@", youtube: "https://youtube.com/@", facebook: "https://facebook.com/" };
  const { error } = await createSupabaseAdminClient().from("provider_social_accounts").insert({
    provider_id: user.id,
    platform: p.data.platform,
    handle: p.data.handle,
    url: base[p.data.platform] + p.data.handle,
    followers: p.data.followers ?? null,
    bio_code: generateBioCode(),
  });
  if (error) return error.code === "23505" ? fail("handle_taken") : error.code === "23503" ? fail("profile_first") : dbError(error);
  revalidatePath("/", "layout");
  return done("bio_code_created");
}

export async function submitKycAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) return fail("unauthorized");
  const p = parse(kycSchema, fd);
  if (!p.ok) return p.state;
  const file = fd.get("document");
  if (!(file instanceof File) || file.size === 0 || file.size > 10 * 1024 * 1024) return fail("file_required");
  if (!["image/jpeg", "image/png", "application/pdf"].includes(file.type)) return fail("file_type");
  const supabase = await createSupabaseServerClient();
  const path = `${user.id}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]/g, "_")}`;
  const up = await supabase.storage.from("kyc").upload(path, file, { contentType: file.type });
  if (up.error) return fail("upload");
  const { error } = await supabase.from("kyc_verifications").insert({
    user_id: user.id, legal_name: p.data.legalName, document_type: p.data.documentType, document_path: path,
  });
  if (error) return error.code === "23505" ? fail("kyc_exists") : dbError(error);
  revalidatePath("/", "layout");
  return done("kyc_submitted");
}

export async function savePayoutAccountAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user || user.profile?.role !== "provider") return fail("unauthorized");
  const p = parse(payoutAccountSchema, fd);
  if (!p.ok) return p.state;
  const { error } = await createSupabaseAdminClient().from("payout_accounts").upsert({
    provider_id: user.id,
    iban: p.data.iban,
    account_holder_name: p.data.accountHolderName,
    iban_hash: ibanHash(p.data.iban),
  });
  if (error) return error.code === "23503" ? fail("profile_first") : dbError(error);
  revalidatePath("/", "layout");
  return done();
}
