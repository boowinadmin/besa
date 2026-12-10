import { z } from "zod";

import { decimalAmountSchema } from "./money";

const optional = (s: z.ZodString) => z.preprocess((v) => (v === "" ? undefined : v), s.optional());
/** Checkbox groups arrive as repeated form keys; the action passes them as arrays. */
const list = <T extends z.ZodTypeAny>(item: T) => z.preprocess((v) => (v == null ? [] : Array.isArray(v) ? v : [v]), z.array(item));

export const credentialsSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(8).max(72),
});

export const signUpSchema = credentialsSchema.extend({
  displayName: z.string().trim().min(2).max(80),
});

export const chooseRoleSchema = z.object({ role: z.enum(["buyer", "provider"]) });

/** Albanian NIPT/NUIS: letter, 8 digits, letter (e.g. L91234567A). */
export const NIPT_REGEX = /^[A-Z]\d{8}[A-Z]$/;

export const buyerProfileSchema = z.object({
  companyName: optional(z.string().trim().max(120)),
  niptNuis: optional(z.string().trim().toUpperCase().regex(NIPT_REGEX)),
  phone: optional(z.string().trim().regex(/^\+?[0-9 ]{7,20}$/)),
});

export const providerProfileSchema = z.object({
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9](-?[a-z0-9])*$/).min(3).max(40),
  headline: z.string().trim().min(3).max(120),
  bio: z.string().trim().max(2000).default(""),
  category: z.enum(["influencer", "ugc_video", "design", "web_dev", "photography"]),
  audienceTags: list(z.enum(["AL", "XK", "DIASPORA"])).pipe(z.array(z.enum(["AL", "XK", "DIASPORA"])).min(1)),
  city: optional(z.string().trim().max(60)),
  phone: optional(z.string().trim().regex(/^\+?[0-9 ]{7,20}$/)),
  published: z.preprocess((v) => v === "on" || v === true, z.boolean()),
});

export const packageSchema = z.object({
  title: z.string().trim().min(3).max(100),
  description: z.string().trim().max(2000).default(""),
  deliverables: z
    .string()
    .transform((s) => s.split("\n").map((l) => l.trim()).filter(Boolean))
    .pipe(z.array(z.string().max(200)).min(1).max(20)),
  turnaroundDays: z.coerce.number().int().min(1).max(60),
  revisionCap: z.coerce.number().int().min(0).max(10),
  price: decimalAmountSchema,
});

export const socialAccountSchema = z.object({
  platform: z.enum(["instagram", "tiktok", "youtube", "facebook"]),
  handle: z.string().trim().transform((s) => s.replace(/^@/, "")).pipe(z.string().regex(/^[A-Za-z0-9._]{1,40}$/)),
  followers: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().int().min(0).max(1e9).optional()),
});

export const kycSchema = z.object({
  legalName: z.string().trim().min(3).max(120),
  documentType: z.enum(["id_card", "passport", "business_registration"]),
});

/** Light IBAN check: shape + ISO 13616 mod-97. */
export function isValidIban(raw: string): boolean {
  const iban = raw.replace(/\s/g, "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false;
  const moved = iban.slice(4) + iban.slice(0, 4);
  const digits = moved.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let rem = 0;
  for (const d of digits) rem = (rem * 10 + Number(d)) % 97;
  return rem === 1;
}

export const payoutAccountSchema = z.object({
  iban: z.string().transform((s) => s.replace(/\s/g, "").toUpperCase()).refine(isValidIban, "invalid_iban"),
  accountHolderName: z.string().trim().min(3).max(120),
});

export { list };
