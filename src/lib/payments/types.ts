import type { Currency } from "@/domain/money/currency";

export type PaymentProviderId = "manual_bank";

/** IPSA = Albanian domestic interbank (ALL); SEPA = euro transfers. */
export type PaymentRail = "IPSA" | "SEPA";

export interface FundingRequest {
  escrowId: string;
  currency: Currency;
  /** Exact amount the buyer must send (deal price + buyer fee share). */
  amountMinor: number;
}

export interface BankDetails {
  beneficiaryName: string;
  bankName: string;
  iban: string;
  swiftBic: string;
}

export interface FundingInstructions {
  provider: PaymentProviderId;
  rail: PaymentRail;
  referenceCode: string;
  currency: Currency;
  amountMinor: number;
  bank: BankDetails;
  expiresAt: Date;
}

/** An incoming transfer as seen on a bank statement (or later, a PSP webhook). */
export interface IncomingTransfer {
  currency: Currency;
  amountMinor: number;
  description: string;
  bankTransactionId: string;
  receivedAt: Date;
}

export type FundingMatchResult =
  | { status: "matched"; referenceCode: string }
  | { status: "reference_not_found" }
  | { status: "reference_mismatch"; found: string }
  | { status: "currency_mismatch"; expected: Currency; received: Currency }
  | { status: "amount_mismatch"; expectedMinor: number; receivedMinor: number };

export interface PayoutRequest {
  escrowId: string;
  currency: Currency;
  amountMinor: number;
  recipientIban: string;
  recipientName: string;
  kind: "release" | "refund";
}

export interface PayoutInstruction {
  provider: PaymentProviderId;
  rail: PaymentRail;
  /** Manual providers return `pending_manual`; an API PSP would return `submitted`. */
  status: "pending_manual" | "submitted";
  referenceCode: string;
  request: PayoutRequest;
}

/**
 * Swap point for a licensed Albanian PSP/EMI later. Implementations must not
 * write to the database: callers persist results and ledger entries.
 */
export interface PaymentProvider {
  readonly id: PaymentProviderId;
  createFundingInstructions(request: FundingRequest): FundingInstructions;
  matchIncomingTransfer(expected: FundingInstructions, transfer: IncomingTransfer): FundingMatchResult;
  createPayout(request: PayoutRequest): PayoutInstruction;
}
