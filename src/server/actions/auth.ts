"use server";

import { redirect } from "next/navigation";

import { isLocale } from "@/i18n/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { credentialsSchema, signUpSchema } from "@/lib/validation/onboarding";
import type { ActionState } from "../types";
import { done, fail, parse } from "./_util";

function langOf(fd: FormData) {
  const l = String(fd.get("lang") ?? "sq");
  return isLocale(l) ? l : "sq";
}

export async function signInAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const p = parse(credentialsSchema, fd);
  if (!p.ok) return p.state;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(p.data);
  if (error) return fail("credentials");
  redirect(`/${langOf(fd)}/dashboard`);
}

export async function signUpAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const p = parse(signUpSchema, fd);
  if (!p.ok) return p.state;
  const lang = langOf(fd);
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email: p.data.email,
    password: p.data.password,
    options: {
      data: { display_name: p.data.displayName },
      emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/auth/callback?next=/${lang}/onboarding`,
    },
  });
  if (error) return fail(error.message.includes("registered") ? "email_taken" : "server");
  if (data.session) redirect(`/${lang}/onboarding`);
  return done("check_email");
}

export async function magicLinkAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const email = String(fd.get("email") ?? "");
  if (!credentialsSchema.shape.email.safeParse(email).success) return fail("invalid");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/auth/callback?next=/${langOf(fd)}/dashboard` },
  });
  return error ? fail("server") : done("check_email");
}

export async function signOutAction(fd: FormData): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect(`/${langOf(fd)}`);
}
