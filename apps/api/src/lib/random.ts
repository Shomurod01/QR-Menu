import { randomBytes, randomInt } from 'node:crypto';

/** URL-safe random token (used for guest session tokens). */
export function randomToken(bytes = 24): string {
  return randomBytes(bytes).toString('base64url');
}

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Short code without ambiguous characters (0/O, 1/I), e.g. for QR slugs and pre-orders. */
export function shortCode(length = 8): string {
  let out = '';
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}
