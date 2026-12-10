import type { Currency } from "@/lib/money/currency";

export type PaymentProviderId = "manual_bank";
/** IPSA = Albanian domestic interbank (ALL); SEPA = euro transfers. */
export type PaymentRail = "IPSA" | "SEPA";

export interface EscrowIntentRequest {
  dealId: string;
  currency: Currency;
  /** Exact amount the buyer must send (total_buyer_payable_cents). */
  amountCents: number;
  createdAt: Date;
  /** Bumped only after a reference-code collision. */
  attempt?: number;
}

export interface BankDetails {
  beneficiaryName: string;
  bankName: string;
  iban: string;
  swiftBic: string;
}

export interface EscrowIntent {
  provider: PaymentProviderId;
  rail: PaymentRail;
  referenceCode: string;
  currency: Currency;
  amountCents: number;
  bank: BankDetails;
  expiresAt: Date;
}

/** A transfer as read off the bank statement by an admin (later: a PSP webhook). */
export interface IncomingTransfer {
  currency: Currency;
  amountCents: number;
  description: string;
  bankTransactionId: string;
}

export type FundingCheck =
  | { status: "matched" }
  | { status: "reference_not_found" }
  | { status: "reference_mismatch"; found: string }
  | { status: "currency_mismatch" }
  | { status: "amount_mismatch"; expectedCents: number; receivedCents: number };

export interface PayoutRequest {
  payoutId: string;
  currency: Currency;
  amountCents: number;
  iban: string;
  accountHolderName: string;
  reference: string;
}

export interface PayoutResult {
  status: "pending_manual" | "submitted";
  rail: PaymentRail;
}

/**
 * Swap point for a licensed Albanian PSP/EMI. Implementations never write to
 * the database; callers persist results through the money-flow RPCs.
 */
export interface PaymentProvider {
  readonly id: PaymentProviderId;
  createEscrowIntent(request: EscrowIntentRequest): EscrowIntent;
  confirmFunding(expected: Pick<EscrowIntent, "referenceCode" | "currency" | "amountCents">, transfer: IncomingTransfer): FundingCheck;
  triggerPayout(request: PayoutRequest): PayoutResult;
}
