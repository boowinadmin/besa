import { z } from "zod";

import { ESCROW_STATUSES } from "@/domain/escrow/states";
import { FEE_PAYERS } from "@/domain/fees/schedule";
import { currencySchema, decimalAmountSchema, minorUnitsSchema } from "./money";

export const ESCROW_KINDS = ["campaign", "service", "link"] as const;

export const createEscrowSchema = z.object({
  kind: z.enum(ESCROW_KINDS),
  role: z.enum(["buyer", "seller"]),
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().max(4000).default(""),
  currency: currencySchema,
  amount: decimalAmountSchema,
  feePayer: z.enum(FEE_PAYERS).default("buyer"),
  counterpartyEmail: z.email().optional(),
});
export type CreateEscrowInput = z.infer<typeof createEscrowSchema>;

export const transitionEscrowSchema = z.object({
  escrowId: z.uuid(),
  to: z.enum(ESCROW_STATUSES),
  note: z.string().trim().max(1000).optional(),
});
export type TransitionEscrowInput = z.infer<typeof transitionEscrowSchema>;

export const confirmFundingSchema = z.object({
  paymentIntentId: z.uuid(),
  bankTransactionId: z.string().trim().min(1).max(140),
  currency: currencySchema,
  amountMinor: minorUnitsSchema.positive(),
  description: z.string().trim().min(1).max(500),
  receivedAt: z.coerce.date(),
});
export type ConfirmFundingInput = z.infer<typeof confirmFundingSchema>;
