import "server-only";

import { getServerEnv } from "@/lib/env/server";
import { ManualBankTransferProvider } from "./manual-bank-provider";
import type { PaymentProvider } from "./types";

/** The one place that picks the active provider. Swap here for a PSP/EMI later. */
export function getPaymentProvider(): PaymentProvider {
  const env = getServerEnv();
  return new ManualBankTransferProvider({
    beneficiaryName: env.BANK_BENEFICIARY_NAME,
    bankName: env.BANK_NAME,
    swiftBic: env.BANK_SWIFT_BIC,
    ibanByCurrency: { ALL: env.BANK_IBAN_ALL, EUR: env.BANK_IBAN_EUR },
    referenceSecret: env.APP_SECRET,
  });
}

export type * from "./types";
