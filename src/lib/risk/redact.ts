/**
 * Masks phone numbers, emails and messenger handles in chat before a deal is
 * funded, so parties can't take the deal off-platform.
 */
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
// 7+ digits, allowing spaces, dots, dashes, brackets and a leading +.
const PHONE = /(?:\+|00)?\d[\d\s().-]{6,}\d/g;
const MESSENGER = /\b(?:whats\s?app|viber|telegram|wa\.me|t\.me)\b[^\s]*/gi;

export const REDACTED = "[•••]";

export function redactContacts(text: string): string {
  return text.replace(EMAIL, REDACTED).replace(MESSENGER, REDACTED).replace(PHONE, (m) =>
    m.replace(/\D/g, "").length >= 7 ? REDACTED : m
  );
}

export function containsContact(text: string): boolean {
  return redactContacts(text) !== text;
}
