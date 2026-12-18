import type { MaskBreakdown, PrivacyReceipt } from '../types/money.ts';

function keepLastFour(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length >= 4) {
    return `XXXX${digits.slice(-4)}`;
  }
  const clean = raw.replace(/\s+/g, '');
  return `XXXX${clean.slice(-4)}`;
}

/**
 * Masks sensitive Indian financial PII strictly in code before any AI call:
 * - Email addresses
 * - PAN (AAAAA9999A -> XXXX999A)
 * - Card numbers (13-19 digits, spaced or hyphenated -> XXXX1234)
 * - Aadhaar (12 digits 4-4-4 or labeled -> XXXX1234)
 * - Indian phone numbers (+91 / 0 / 10-digit mobile -> XXXX1234)
 * - Any remaining 9+ digit number (account/loan/policy/UAN -> XXXX1234)
 *
 * Preserves INR currency figures (comma/decimal formatted) and YYYY-MM-DD dates.
 */
export function maskSensitiveData(input: string): PrivacyReceipt {
  const breakdown: MaskBreakdown = {
    pan: 0,
    card: 0,
    aadhaar: 0,
    phone: 0,
    email: 0,
    longNumber: 0,
  };

  let text = input;

  // 1. Email addresses
  text = text.replace(
    /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    () => {
      breakdown.email += 1;
      return 'XXXX@XXXX';
    }
  );

  // 2. Indian PAN (5 letters + 4 digits + 1 letter)
  text = text.replace(/\b([A-Z]{5}[0-9]{4}[A-Z])\b/gi, (match) => {
    breakdown.pan += 1;
    return `XXXX${match.slice(-4).toUpperCase()}`;
  });

  // 3. Payment card numbers (grouped 13-19 digits or contiguous 15-16 digit card prefixes)
  text = text.replace(
    /(?<![\d.,A-Za-z])(?:\d[\s-]?){12,18}\d(?![\dA-Za-z]|,\d|\.\d)/g,
    (match) => {
      const digits = match.replace(/\D/g, '');
      if (digits.length < 13 || digits.length > 19) return match;
      const isGroupedCard = /[\s-]/.test(match);
      const isContiguousCard =
        (digits.length === 16 || digits.length === 15) &&
        /^[3456]/.test(digits);
      if (isGroupedCard || isContiguousCard) {
        breakdown.card += 1;
        return keepLastFour(digits);
      }
      breakdown.longNumber += 1;
      return keepLastFour(digits);
    }
  );

  // 4. Aadhaar numbers: grouped 4-4-4 (space or hyphen)
  text = text.replace(
    /(?<![\d.,])(\d{4})[\s-](\d{4})[\s-](\d{4})(?!\d|,\d|\.\d)/g,
    (_match, _g1, _g2, g3: string) => {
      breakdown.aadhaar += 1;
      return `XXXX${g3}`;
    }
  );

  // 4b. Aadhaar numbers: explicitly labeled contiguous 12 digits
  text = text.replace(
    /(\b(?:aadhaar|aadhar|uidai|uid|आधार)\s*(?:no\.?|number|num|#|:|-)?\s*)(\d{12})(?!\d|,\d|\.\d)/gi,
    (_match, prefix: string, digits: string) => {
      breakdown.aadhaar += 1;
      return `${prefix}XXXX${digits.slice(-4)}`;
    }
  );

  // 5. Phone numbers: Indian mobile (+91 / 91 / 0 optional, 10 digits starting 6-9)
  text = text.replace(
    /(?<![\d.,])(?:\+91[\s-]?|91[\s-]|0)?([6-9]\d{4})[\s-]?(\d{5})(?!\d|,\d|\.\d)/g,
    (match) => {
      const digits = match.replace(/\D/g, '');
      if (digits.length < 10) return match;
      breakdown.phone += 1;
      return keepLastFour(digits);
    }
  );

  // 5b. Indian landline numbers with STD code (e.g., 022-26541234, +91-22-26541234)
  text = text.replace(
    /(?<![\d.,])(?:\+91[\s-]?|0)\d{2,4}[\s-]\d{6,8}(?!\d|,\d|\.\d)/g,
    (match) => {
      const digits = match.replace(/\D/g, '');
      if (digits.length < 9) return match;
      breakdown.phone += 1;
      return keepLastFour(digits);
    }
  );

  // 6. Any remaining 9+ digit number (contiguous or space/hyphen grouped, excluding dates & comma currency)
  text = text.replace(
    /(?<![\d.,])\d(?:[\s-]?\d){8,}(?!\d|,\d|\.\d)/g,
    (match) => {
      const digits = match.replace(/\D/g, '');
      if (digits.length < 9) return match;
      breakdown.longNumber += 1;
      return keepLastFour(digits);
    }
  );

  const totalMasked =
    breakdown.pan +
    breakdown.card +
    breakdown.aadhaar +
    breakdown.phone +
    breakdown.email +
    breakdown.longNumber;

  return {
    maskedText: text,
    totalMasked,
    breakdown,
    timestamp: new Date().toISOString(),
  };
}
