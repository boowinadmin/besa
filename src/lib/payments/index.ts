import "server-only";

import { getServerEnv } from "@/lib/env/server";
import { ManualBankProvider } from "./manual-bank-provider";
import type { PaymentProvider } from "./types";

/** Single place to choose the active provider. Swap here for a PSP/EMI later. */
export function getPaymentProvider(): PaymentProvider {
  const env = getServerEnv();
  return new ManualBankProvider({
    beneficiaryName: env.BANK_BENEFICIARY_NAME,
    bankName: env.BANK_NAME,
    swiftBic: env.BANK_SWIFT_BIC,
    ibanByCurrency: { ALL: env.BANK_IBAN_ALL, EUR: env.BANK_IBAN_EUR },
  });
}

export type * from "./types";
