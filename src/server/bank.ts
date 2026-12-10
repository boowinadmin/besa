import "server-only";

import type { BankInfo } from "@/components/deals/funding-panel";
import type { Currency } from "@/lib/money/currency";
import { getServerEnv } from "@/lib/env/server";

/** Escrow account details for the deal's currency. Missing config shows a placeholder, never a crash. */
export function bankInfoFor(currency: Currency): BankInfo {
  try {
    const env = getServerEnv();
    return {
      beneficiary: env.BANK_BENEFICIARY_NAME,
      bank: env.BANK_NAME,
      iban: currency === "ALL" ? env.BANK_IBAN_ALL : env.BANK_IBAN_EUR,
      swift: env.BANK_SWIFT_BIC,
    };
  } catch {
    return { beneficiary: "—", bank: "—", iban: "—", swift: "—" };
  }
}
