import { z } from "zod";

import { currencySchema, decimalAmountSchema } from "./money";

const optionalDate = z.preprocess((v) => (v === "" || v == null ? undefined : v), z.coerce.date().optional());
const lines = z.string().default("").transform((s) => s.split(/[\n,]/).map((l) => l.trim()).filter(Boolean));

export const POST_FORMATS = ["story", "feed", "reel", "tiktok", "youtube"] as const;

const base = z.object({
  providerId: z.uuid(),
  packageId: z.preprocess((v) => (v === "" ? undefined : v), z.uuid().optional()),
  title: z.string().trim().min(3).max(120),
  summary: z.string().trim().max(4000).default(""),
  currency: currencySchema,
  amount: decimalAmountSchema,
  deadline: optionalDate,
});

export const campaignDealSchema = base.extend({
  kind: z.literal("campaign"),
  platform: z.enum(["instagram", "tiktok", "youtube", "facebook"]),
  story: z.coerce.number().int().min(0).max(20).default(0),
  feed: z.coerce.number().int().min(0).max(20).default(0),
  reel: z.coerce.number().int().min(0).max(20).default(0),
  tiktok: z.coerce.number().int().min(0).max(20).default(0),
  youtube: z.coerce.number().int().min(0).max(20).default(0),
  requiredTags: lines.pipe(z.array(z.string().max(60)).max(20)),
  requiredLinks: lines.pipe(z.array(z.url().startsWith("https://")).max(10)),
  postingDeadline: z.coerce.date(),
  revisionCap: z.coerce.number().int().min(0).max(5).default(1),
});

export const projectDealSchema = base.extend({
  kind: z.literal("milestone_project"),
  milestoneTitles: z.array(z.string().trim().min(2).max(120)).min(2).max(10),
  milestonePercents: z.array(z.coerce.number().int().min(1).max(99)).min(2).max(10),
  revisionCap: z.coerce.number().int().min(0).max(10).default(2),
});

export const createDealSchema = z.discriminatedUnion("kind", [campaignDealSchema, projectDealSchema]);
export type CreateDealInput = z.infer<typeof createDealSchema>;

export const escrowLinkSchema = z.object({
  title: z.string().trim().min(3).max(120),
  summary: z.string().trim().min(3).max(2000),
  currency: currencySchema,
  amount: decimalAmountSchema,
  deadline: z.coerce.date(),
  feePayer: z.enum(["buyer", "provider", "split"]),
});
export type EscrowLinkInput = z.infer<typeof escrowLinkSchema>;

export const idSchema = z.object({ id: z.uuid() });

export const draftSchema = z.object({
  milestoneId: z.uuid(),
  url: z.preprocess((v) => (v === "" ? undefined : v), z.url().startsWith("https://").optional()),
  note: z.string().trim().max(2000).optional(),
});

export const liveSchema = z.object({ milestoneId: z.uuid(), url: z.url().startsWith("https://") });

export const disputeSchema = z.object({ milestoneId: z.uuid(), reason: z.string().trim().min(10).max(4000) });

export const messageSchema = z.object({ dealId: z.uuid(), body: z.string().trim().min(1).max(4000) });
