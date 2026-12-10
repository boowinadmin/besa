/**
 * Funding reference codes, e.g. "ESC-2026-8F9A2K". Deterministic per deal
 * (HMAC of the deal id), Crockford Base32 (no I, L, O, U) so they survive
 * being retyped into a bank form, and the last character is a Luhn mod-32
 * check that catches single typos and most transpositions.
 */
import { createHmac } from "node:crypto";

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const BODY = 5;

export function checkChar(body: string): string {
  const n = ALPHABET.length;
  let factor = 2;
  let sum = 0;
  for (let i = body.length - 1; i >= 0; i--) {
    let addend = factor * ALPHABET.indexOf(body.charAt(i));
    factor = factor === 2 ? 1 : 2;
    addend = Math.floor(addend / n) + (addend % n);
    sum += addend;
  }
  return ALPHABET.charAt((n - (sum % n)) % n);
}

/** `attempt` > 0 only after a unique-constraint collision. */
export function referenceCodeFor(dealId: string, year: number, secret: string, attempt = 0): string {
  const digest = createHmac("sha256", secret).update(`${dealId}:${attempt}`).digest();
  let body = "";
  for (let i = 0; i < BODY; i++) body += ALPHABET.charAt((digest[i] ?? 0) % 32);
  return `ESC-${year}-${body}${checkChar(body)}`;
}

/** Canonicalise what a payer typed; null if it is not a valid code. */
export function normalizeReferenceCode(input: string): string | null {
  const cleaned = input.toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
  const m = /^ESC(\d{4})([0-9A-Z]{6})$/.exec(cleaned);
  if (!m) return null;
  const [, year = "", code = ""] = m;
  if ([...code].some((c) => !ALPHABET.includes(c))) return null;
  if (checkChar(code.slice(0, BODY)) !== code.slice(BODY)) return null;
  return `ESC-${year}-${code}`;
}

/** Find a valid code anywhere in a free-text bank description. */
export function extractReferenceCode(text: string): string | null {
  for (const c of text.toUpperCase().match(/ESC[\s-]*\d{4}[\s-]*[0-9A-Z]{6}/g) ?? []) {
    const n = normalizeReferenceCode(c);
    if (n) return n;
  }
  return null;
}

/** 4-digit bio code, e.g. "BESA-4829", placed in an Instagram/TikTok bio. */
export function generateBioCode(): string {
  const n = new Uint32Array(1);
  crypto.getRandomValues(n);
  return `BESA-${String((n[0] ?? 0) % 10_000).padStart(4, "0")}`;
}
