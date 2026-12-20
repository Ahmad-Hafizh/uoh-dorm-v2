/**
 * Shared phone number formatting utilities for Saudi / international numbers
 * used across Forms and Students modules.
 */

const ARABIC_INDIC_OFFSET = 0x0660;
const EXT_ARABIC_INDIC_OFFSET = 0x06f0;

function toAsciiDigits(input: string): string {
  return input
    .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - ARABIC_INDIC_OFFSET))
    .replace(/[\u06f0-\u06f9]/g, (ch) => String(ch.charCodeAt(0) - EXT_ARABIC_INDIC_OFFSET));
}

/**
 * Validates and normalizes common Saudi mobile inputs (`05XXXXXXXX`, `5XXXXXXXX`,
 * `9665XXXXXXXX`, `+9665XXXXXXXX`, `009665XXXXXXXX`) into canonical `+9665XXXXXXXX`.
 * Returns `null` if the input is not a valid Saudi mobile number.
 */
export function normalizeSaudiMobile(rawPhone?: string | null): string | null {
  if (!rawPhone) return null;
  let cleaned = toAsciiDigits(String(rawPhone)).replace(/[\s\-().]/g, "");
  if (!cleaned) return null;

  if (cleaned.startsWith("+")) {
    cleaned = cleaned.slice(1);
  } else if (cleaned.startsWith("00")) {
    cleaned = cleaned.slice(2);
  }

  if (cleaned.startsWith("05") && cleaned.length === 10) {
    cleaned = `966${cleaned.slice(1)}`;
  } else if (cleaned.startsWith("5") && cleaned.length === 9) {
    cleaned = `966${cleaned}`;
  }

  if (!/^9665\d{8}$/.test(cleaned)) return null;
  return `+${cleaned}`;
}

export function isValidSaudiMobile(rawPhone?: string | null): boolean {
  return normalizeSaudiMobile(rawPhone) !== null;
}

export function formatSaudiPhoneForWA(rawPhone?: string | null): string | null {
  if (!rawPhone) return null;
  // Remove spaces, dashes, parentheses, and '+' symbol
  let cleaned = String(rawPhone).replace(/[\s\-()+]/g, "");
  if (!cleaned) return null;
  // Strip leading '00' international prefix
  if (cleaned.startsWith("00")) {
    cleaned = cleaned.slice(2);
  }
  // Local Saudi mobile starting with '05' -> '9665...'
  if (cleaned.startsWith("05")) {
    cleaned = "9665" + cleaned.slice(2);
  } else if (cleaned.length === 9 && cleaned.startsWith("5")) {
    // 9-digit local Saudi mobile starting with '5' -> '9665...'
    cleaned = "966" + cleaned;
  }
  // Ensure purely numeric and valid phone length
  if (!/^\d{8,15}$/.test(cleaned)) return null;
  return cleaned;
}

export function buildWhatsAppUrl(
  rawPhone?: string | null,
  message?: string
): string | null {
  const waPhone = formatSaudiPhoneForWA(rawPhone);
  if (!waPhone) return null;
  if (message && message.trim().length > 0) {
    return `https://wa.me/${waPhone}?text=${encodeURIComponent(message)}`;
  }
  return `https://wa.me/${waPhone}`;
}

export function buildTelUrl(rawPhone?: string | null): string | null {
  const waPhone = formatSaudiPhoneForWA(rawPhone);
  if (!waPhone) return null;
  return `tel:+${waPhone}`;
}
