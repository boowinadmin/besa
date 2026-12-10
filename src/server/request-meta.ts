import "server-only";

import { createHmac } from "node:crypto";
import { headers } from "next/headers";

import { getServerEnv } from "@/lib/env/server";

export function hmacHex(value: string): string {
  return createHmac("sha256", getServerEnv().APP_SECRET).update(value).digest("hex");
}

/** IP is never stored raw: only an HMAC, so equal IPs still match for collusion checks. */
export async function requestMeta(): Promise<{ ipHash: string | null; userAgent: string | null }> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip");
  return { ipHash: ip ? hmacHex(`ip:${ip}`) : null, userAgent: h.get("user-agent")?.slice(0, 400) ?? null };
}

export function ibanHash(iban: string): string {
  return hmacHex(`iban:${iban.replace(/\s/g, "").toUpperCase()}`);
}
