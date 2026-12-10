import "server-only";

import { z } from "zod";

const serverEnvSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  /** HMAC key for reference codes, IP hashes and IBAN hashes. 32+ random chars. */
  APP_SECRET: z.string().min(32),
  CRON_SECRET: z.string().min(16),
  BANK_BENEFICIARY_NAME: z.string().min(1),
  BANK_NAME: z.string().min(1),
  BANK_IBAN_ALL: z.string().regex(/^AL\d{2}[0-9A-Z]{24}$/, "Albanian IBAN expected"),
  BANK_IBAN_EUR: z.string().regex(/^[A-Z]{2}\d{2}[0-9A-Z]{11,30}$/, "IBAN expected"),
  BANK_SWIFT_BIC: z.string().regex(/^[A-Z0-9]{8}([A-Z0-9]{3})?$/, "SWIFT/BIC expected"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

/** Secrets never leave the server: `server-only` fails the build if imported client-side. */
export function getServerEnv(): ServerEnv {
  return serverEnvSchema.parse(process.env);
}
