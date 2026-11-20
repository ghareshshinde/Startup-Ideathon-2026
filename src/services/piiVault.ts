/**
 * On-device PII vault.
 *
 * Real PAN, Aadhaar, card, account, phone and email values are encrypted here with
 * AES-256-GCM under a key that is generated in this browser session and marked
 * non-extractable, so no code (and no model) can ever read the key out.
 *
 * Nothing in this module is imported by any AI path: Gemini, the ADK agent and
 * Gemini Live only ever receive the masked text produced by maskSensitiveData().
 * Only the masked token (for example XXXX4821) is kept in plain form.
 */

export type VaultKind = 'pan' | 'aadhaar' | 'card' | 'account' | 'phone' | 'email';

interface VaultEntry {
  token: string;
  kind: VaultKind;
  iv: Uint8Array;
  cipher: ArrayBuffer;
  sourceLabel: string;
  storedAt: number;
}

const entries = new Map<string, VaultEntry>();
let keyPromise: Promise<CryptoKey> | null = null;

function getKey(): Promise<CryptoKey> {
  if (!keyPromise) {
    keyPromise = crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
      'encrypt',
      'decrypt',
    ]);
  }
  return keyPromise;
}

const DETECTORS: Array<{ kind: VaultKind; re: RegExp }> = [
  { kind: 'email', re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
  { kind: 'pan', re: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/gi },
  { kind: 'aadhaar', re: /\b\d{4}\s\d{4}\s\d{4}\b/g },
  { kind: 'card', re: /\b(?:\d{4}[\s-]){3}\d{1,7}\b/g },
  { kind: 'phone', re: /(?:\+91[\s-]?|\b0)?[6-9]\d{9}\b/g },
  { kind: 'account', re: /\b\d{9,18}\b/g },
];

function tokenFor(raw: string): string {
  const clean = raw.replace(/[\s-]/g, '');
  return `XXXX${clean.slice(-4)}`;
}

/** Finds sensitive values in raw text and stores each one encrypted. Returns how many were vaulted. */
export async function vaultSensitiveValues(rawText: string, sourceLabel: string): Promise<number> {
  if (!rawText || typeof crypto === 'undefined' || !crypto.subtle) return 0;
  const found = new Map<string, VaultKind>();
  for (const { kind, re } of DETECTORS) {
    for (const m of rawText.matchAll(re)) {
      const value = m[0].trim();
      if (!found.has(value)) found.set(value, kind);
    }
  }
  if (found.size === 0) return 0;

  try {
    const key = await getKey();
    const enc = new TextEncoder();
    for (const [value, kind] of found) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(value));
      const token = tokenFor(value);
      entries.set(`${kind}:${token}:${sourceLabel}`, {
        token,
        kind,
        iv,
        cipher,
        sourceLabel,
        storedAt: Date.now(),
      });
    }
  } catch {
    return 0;
  }
  return found.size;
}

/** Counts by kind; never returns real values. */
export function vaultStats(): { total: number; byKind: Record<VaultKind, number> } {
  const byKind: Record<VaultKind, number> = {
    pan: 0,
    aadhaar: 0,
    card: 0,
    account: 0,
    phone: 0,
    email: 0,
  };
  for (const e of entries.values()) byKind[e.kind] += 1;
  return { total: entries.size, byKind };
}

/** Clears the vault (used by "Delete everything"). */
export function clearVault(): void {
  entries.clear();
}
