import { z } from "zod";

import { currencySchema, decimalAmountSchema } from "./money";

export const confirmFundingSchema = z.object({
  instructionId: z.uuid(),
  bankTransactionId: z.string().trim().min(3).max(140),
  currency: currencySchema,
  amount: decimalAmountSchema,
  description: z.string().trim().min(3).max(500),
});

export const reviewSchema = z.object({
  id: z.uuid(),
  decision: z.enum(["approved", "rejected"]),
  reason: z.string().trim().max(500).optional(),
});

export const resolveDisputeSchema = z.object({
  disputeId: z.uuid(),
  resolution: z.enum(["RELEASED", "REFUNDED", "SPLIT_SETTLED"]),
  providerAmount: z.preprocess((v) => (v === "" ? undefined : v), decimalAmountSchema.optional()),
  note: z.string().trim().min(5).max(4000),
});

export const payoutSentSchema = z.object({ id: z.uuid(), bankReference: z.string().trim().min(3).max(140) });

export const flagSchema = z.object({ id: z.uuid(), decision: z.enum(["dismissed", "confirmed"]) });
