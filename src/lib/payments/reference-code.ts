/**
 * Payment reference codes, e.g. "BESA-7K3M-Q9XR". Payers type these into the
 * bank-transfer description, so they use Crockford Base32 (no I, L, O, U) and
 * end with a Luhn mod-32 check character to catch typos and transpositions.
 */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const PREFIX = "BESA";
const BODY_LENGTH = 7;

function luhnCheckChar(body: string): string {
  const n = ALPHABET.length;
  let factor = 2;
  let sum = 0;
  for (let i = body.length - 1; i >= 0; i--) {
    const codePoint = ALPHABET.indexOf(body.charAt(i));
    let addend = factor * codePoint;
    factor = factor === 2 ? 1 : 2;
    addend = Math.floor(addend / n) + (addend % n);
    sum += addend;
  }
  return ALPHABET.charAt((n - (sum % n)) % n);
}

function randomBody(): string {
  const bytes = new Uint8Array(BODY_LENGTH);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ALPHABET.charAt(b % ALPHABET.length)).join("");
}

function present(compact: string): string {
  return `${PREFIX}-${compact.slice(0, 4)}-${compact.slice(4)}`;
}

export function generateReferenceCode(): string {
  const body = randomBody();
  return present(body + luhnCheckChar(body));
}

/**
 * Normalize what a payer actually typed (lowercase, spaces, missing dashes,
 * O/I/L confusions) to the canonical form, or null if it is not a valid code.
 */
export function normalizeReferenceCode(input: string): string | null {
  const cleaned = input
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
  if (!cleaned.startsWith(PREFIX)) return null;
  const compact = cleaned.slice(PREFIX.length);
  if (compact.length !== BODY_LENGTH + 1) return null;
  if ([...compact].some((c) => !ALPHABET.includes(c))) return null;
  const body = compact.slice(0, BODY_LENGTH);
  if (luhnCheckChar(body) !== compact.slice(BODY_LENGTH)) return null;
  return present(compact);
}

/** Find a valid reference code anywhere inside a free-text bank description. */
export function extractReferenceCode(description: string): string | null {
  const candidates = description.toUpperCase().match(/BESA[\s-]*[0-9A-Z]{4}[\s-]*[0-9A-Z]{4}/g) ?? [];
  for (const candidate of candidates) {
    const normalized = normalizeReferenceCode(candidate);
    if (normalized) return normalized;
  }
  return null;
}
