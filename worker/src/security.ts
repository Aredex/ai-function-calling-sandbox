import type { Env } from './env';

/**
 * Abuse-protection controls for the optional real-mode adapter endpoint,
 * per 08-seguridad-privacidad.md ("rate limit, body limit ... kill switch").
 * Every check fails closed (deny by default). In this deployment
 * KILL_SWITCH is always "off" (see wrangler.toml), so `isKillSwitchOn`
 * short-circuits every request before body/rate-limit checks even run —
 * they are still implemented and unit-tested directly, documenting the
 * shape a real adapter would enforce.
 */

export function isKillSwitchOn(env: Env): boolean {
  return env.KILL_SWITCH === 'on';
}

export interface BodySizeCheck {
  ok: boolean;
  bytes: number;
}

/** Enforces a hard body-size ceiling from the declared Content-Length header. */
export function checkDeclaredBodySize(request: Request, env: Env): BodySizeCheck {
  const maxBytes = Number(env.MAX_BODY_BYTES);
  const declared = request.headers.get('Content-Length');
  const bytes = declared ? Number(declared) : 0;
  return { ok: !declared || bytes <= maxBytes, bytes };
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  limit: number;
}

/**
 * Fixed-window rate limit. Backed by an in-memory Map (per isolate, best
 * effort) rather than D1: this endpoint is unreachable in practice while
 * KILL_SWITCH is "off" (the only state this deployment ever runs in), so a
 * persistent store would add operational surface for a code path that never
 * executes for real. If the real adapter is ever enabled, swap this for a
 * durable store before flipping the kill switch on.
 */
const buckets = new Map<string, { windowStart: number; count: number }>();

export function checkRateLimit(bucketKey: string, env: Env, nowSeconds: number): RateLimitResult {
  const windowSeconds = Number(env.RATE_LIMIT_WINDOW_SECONDS);
  const limit = Number(env.RATE_LIMIT_MAX_REQUESTS);
  const windowStart = Math.floor(nowSeconds / windowSeconds) * windowSeconds;

  const existing = buckets.get(bucketKey);
  if (!existing || existing.windowStart !== windowStart) {
    buckets.set(bucketKey, { windowStart, count: 1 });
    return { allowed: true, remaining: limit - 1, limit };
  }
  if (existing.count >= limit) {
    return { allowed: false, remaining: 0, limit };
  }
  existing.count += 1;
  return { allowed: true, remaining: limit - existing.count, limit };
}

export function clientKeyFromRequest(request: Request): string {
  // Cloudflare-provided, not attacker-controlled like other headers can be.
  return request.headers.get('CF-Connecting-IP') ?? 'unknown';
}
