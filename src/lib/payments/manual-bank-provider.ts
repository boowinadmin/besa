import type { Currency } from "@/domain/money/currency";
import { extractReferenceCode, generateReferenceCode } from "./reference-code";
import type {
  BankDetails,
  FundingInstructions,
  FundingMatchResult,
  FundingRequest,
  IncomingTransfer,
  PaymentProvider,
  PaymentRail,
  PayoutInstruction,
  PayoutRequest,
} from "./types";

/** ASSUMPTION: buyers get 7 days to send a manual transfer before the intent expires. */
export const FUNDING_WINDOW_DAYS = 7;

export function railFor(currency: Currency): PaymentRail {
  return currency === "ALL" ? "IPSA" : "SEPA";
}

export interface ManualBankConfig {
  beneficiaryName: string;
  bankName: string;
  swiftBic: string;
  ibanByCurrency: Record<Currency, string>;
}

/**
 * Phase 1 provider: the buyer pays by bank transfer quoting a unique reference
 * code; an admin matches the statement line, which confirms funding.
 */
export class ManualBankProvider implements PaymentProvider {
  readonly id = "manual_bank" as const;

  constructor(
    private readonly config: ManualBankConfig,
    private readonly now: () => Date = () => new Date()
  ) {}

  private bankFor(currency: Currency): BankDetails {
    return {
      beneficiaryName: this.config.beneficiaryName,
      bankName: this.config.bankName,
      iban: this.config.ibanByCurrency[currency],
      swiftBic: this.config.swiftBic,
    };
  }

  createFundingInstructions(request: FundingRequest): FundingInstructions {
    const expiresAt = new Date(this.now().getTime() + FUNDING_WINDOW_DAYS * 86_400_000);
    return {
      provider: this.id,
      rail: railFor(request.currency),
      referenceCode: generateReferenceCode(),
      currency: request.currency,
      amountMinor: request.amountMinor,
      bank: this.bankFor(request.currency),
      expiresAt,
    };
  }

  /** Strict matching: exact reference, exact currency, exact amount. No partial funding. */
  matchIncomingTransfer(expected: FundingInstructions, transfer: IncomingTransfer): FundingMatchResult {
    const found = extractReferenceCode(transfer.description);
    if (!found) return { status: "reference_not_found" };
    if (found !== expected.referenceCode) return { status: "reference_mismatch", found };
    if (transfer.currency !== expected.currency) {
      return { status: "currency_mismatch", expected: expected.currency, received: transfer.currency };
    }
    if (transfer.amountMinor !== expected.amountMinor) {
      return { status: "amount_mismatch", expectedMinor: expected.amountMinor, receivedMinor: transfer.amountMinor };
    }
    return { status: "matched", referenceCode: found };
  }

  createPayout(request: PayoutRequest): PayoutInstruction {
    return {
      provider: this.id,
      rail: railFor(request.currency),
      status: "pending_manual",
      referenceCode: generateReferenceCode(),
      request,
    };
  }
}
