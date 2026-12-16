import type { NextFunction, Request, Response } from 'express';
import { maskSensitiveData } from '../src/engine/masker.ts';

/**
 * Egress guard: the last check before any text goes to Gemini.
 * The browser already masks PII; this re-checks on the server and masks anything
 * that slipped through, so raw identifiers never reach a model.
 */
export function guardEgress(text: string, route: string): string {
  if (!text) return text;
  const receipt = maskSensitiveData(text);
  const b = receipt.breakdown;
  const caught = b.pan + b.card + b.aadhaar + b.phone + b.email + b.longNumber;
  if (caught > 0) {
    console.warn(`[egress-guard] ${route}: masked ${caught} value(s) before Gemini`);
  }
  return receipt.maskedText;
}

/** Security headers that do not break the AI Studio preview iframe or Gemini Live. */
export function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('Permissions-Policy', 'microphone=(self), camera=(self), geolocation=()');
  next();
}

/** Simple per-IP rate limit for /api routes: 40 requests a minute. */
const WINDOW_MS = 60_000;
const LIMIT = 40;
const hits = new Map<string, { count: number; resetAt: number }>();

export function apiRateLimit(req: Request, res: Response, next: NextFunction): void {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || entry.resetAt < now) {
    hits.set(key, { count: 1, resetAt: now + WINDOW_MS });
    next();
    return;
  }
  entry.count += 1;
  if (entry.count > LIMIT) {
    const retryAfterSeconds = Math.ceil((entry.resetAt - now) / 1000);
    res.setHeader('Retry-After', String(retryAfterSeconds));
    res.status(429).json({ error: 'Too many requests. Try again shortly.', retryAfterSeconds });
    return;
  }
  next();
}
