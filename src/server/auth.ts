import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import type { Locale } from "@/i18n/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ProfileRow } from "./types";

export interface SessionUser {
  id: string;
  email: string | null;
  createdAt: Date;
  profile: ProfileRow | null;
  isAdmin: boolean;
}

/** The signed-in user for this request (memoised per request), or null. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const [{ data: profile }, { data: isAdmin }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", data.user.id).maybeSingle<ProfileRow>(),
    supabase.rpc("is_admin"),
  ]);
  return {
    id: data.user.id,
    email: data.user.email ?? null,
    createdAt: new Date(data.user.created_at),
    profile: profile ?? null,
    isAdmin: isAdmin === true,
  };
});

export async function requireUser(lang: Locale): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(`/${lang}/login`);
  return user;
}

/** Signed in and onboarded (role chosen). Admins pass without a role. */
export async function requireOnboarded(lang: Locale): Promise<SessionUser> {
  const user = await requireUser(lang);
  if (!user.isAdmin && !user.profile?.role) redirect(`/${lang}/onboarding`);
  return user;
}

export async function requireRole(lang: Locale, role: "buyer" | "provider"): Promise<SessionUser> {
  const user = await requireOnboarded(lang);
  if (user.profile?.role !== role) redirect(`/${lang}/dashboard`);
  return user;
}

export async function requireAdmin(lang: Locale): Promise<SessionUser> {
  const user = await requireUser(lang);
  if (!user.isAdmin) redirect(`/${lang}/dashboard`);
  return user;
}
