/**
 * Contact normalization shared by every module: leads and Google places must
 * produce the same value for the same number or address, or matching breaks.
 */

/** Trimmed and lowercased: "  John@Example.COM " → "john@example.com". */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Canadian / North American phone: digits only, without the country code 1.
 * "+1 (416) 555-0123", "1-416-555-0123" and "416.555.0123" → "4165550123".
 * Fewer than 7 digits ("ext. 12") → undefined.
 */
export function normalizePhone(
  phone: string | null | undefined,
): string | undefined {
  if (!phone) return undefined;
  let digits = phone.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1);
  return digits.length >= 7 ? digits : undefined;
}
