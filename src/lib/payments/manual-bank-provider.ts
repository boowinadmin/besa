import { PAYMENT_DEADLINE_HOURS } from "@/lib/deal-state/windows";
import type { Currency } from "@/lib/money/currency";
import { extractReferenceCode, referenceCodeFor } from "./reference-code";
import type {
  EscrowIntent,
  EscrowIntentRequest,
  FundingCheck,
  IncomingTransfer,
  PaymentProvider,
  PaymentRail,
  PayoutRequest,
  PayoutResult,
} from "./types";

export function railFor(currency: Currency): PaymentRail {
  return currency === "ALL" ? "IPSA" : "SEPA";
}

export interface ManualBankConfig {
  beneficiaryName: string;
  bankName: string;
  swiftBic: string;
  ibanByCurrency: Record<Currency, string>;
  referenceSecret: string;
}

/**
 * Phase 1: buyer wires the exact total quoting the reference code, uploads the
 * receipt, and an admin matches the bank statement line before FUNDED.
 */
export class ManualBankTransferProvider implements PaymentProvider {
  readonly id = "manual_bank" as const;

  constructor(private readonly config: ManualBankConfig) {}

  createEscrowIntent(req: EscrowIntentRequest): EscrowIntent {
    return {
      provider: this.id,
      rail: railFor(req.currency),
      referenceCode: referenceCodeFor(req.dealId, req.createdAt.getUTCFullYear(), this.config.referenceSecret, req.attempt),
      currency: req.currency,
      amountCents: req.amountCents,
      bank: {
        beneficiaryName: this.config.beneficiaryName,
        bankName: this.config.bankName,
        iban: this.config.ibanByCurrency[req.currency],
        swiftBic: this.config.swiftBic,
      },
      expiresAt: new Date(req.createdAt.getTime() + PAYMENT_DEADLINE_HOURS * 3_600_000),
    };
  }

  /** Exact reference, exact currency, exact amount. No partial funding. */
  confirmFunding(expected: Pick<EscrowIntent, "referenceCode" | "currency" | "amountCents">, t: IncomingTransfer): FundingCheck {
    const found = extractReferenceCode(t.description);
    if (!found) return { status: "reference_not_found" };
    if (found !== expected.referenceCode) return { status: "reference_mismatch", found };
    if (t.currency !== expected.currency) return { status: "currency_mismatch" };
    if (t.amountCents !== expected.amountCents) {
      return { status: "amount_mismatch", expectedCents: expected.amountCents, receivedCents: t.amountCents };
    }
    return { status: "matched" };
  }

  /** Manual rail: the payout goes into the admin's pending queue and CSV export. */
  triggerPayout(req: PayoutRequest): PayoutResult {
    return { status: "pending_manual", rail: railFor(req.currency) };
  }
}
