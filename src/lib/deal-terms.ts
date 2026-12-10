/** Canonical terms + hash: what both parties sign off on when a deal is locked. */
import { createHash } from "node:crypto";

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object" && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, v]) => v !== undefined)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => [k, canonical(v)])
    );
  }
  return value instanceof Date ? value.toISOString() : value;
}

export function termsHash(terms: unknown): string {
  return createHash("sha256").update(JSON.stringify(canonical(terms))).digest("hex");
}

/** 10-char lowercase slug for /deal/[slug] links (~51 bits). */
export function dealSlug(): string {
  const alphabet = "abcdefghijkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => alphabet.charAt(b % 32)).join("");
}
