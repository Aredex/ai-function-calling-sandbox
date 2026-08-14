import { describe, expect, it, vi } from 'vitest';
import worker from '../src/index';
import { checkDeclaredBodySize, checkRateLimit, isKillSwitchOn } from '../src/security';
import type { Env } from '../src/env';

function makeEnv(overrides: Partial<Env> = {}): Env {
  return {
    ASSETS: {
      fetch: vi.fn(async () => new Response('static-ok', { status: 200 })),
    } as unknown as Fetcher,
    KILL_SWITCH: 'off',
    RATE_LIMIT_MAX_REQUESTS: '20',
    RATE_LIMIT_WINDOW_SECONDS: '60',
    MAX_BODY_BYTES: '20000',
    ...overrides,
  };
}

// `new Request()` in a test file yields Request<unknown, CfProperties<unknown>>,
// while ExportedHandler#fetch expects the stricter, runtime-only
// IncomingRequestCfProperties. The cast below only bridges that type-level gap
// for tests; the Worker never constructs Request objects itself in production.
type IncomingFetch = typeof worker.fetch;
function callFetch(request: Request, env: Env): ReturnType<IncomingFetch> {
  return worker.fetch(request as Parameters<IncomingFetch>[0], env, {} as ExecutionContext);
}

describe('worker: static assets fallback', () => {
  it('serves ASSETS for any non-adapter path', async () => {
    const env = makeEnv();
    const response = await callFetch(new Request('https://example.com/'), env);
    expect(await response.text()).toBe('static-ok');
    expect(env.ASSETS.fetch).toHaveBeenCalledOnce();
  });

  it('reports kill switch state on /health without leaking anything else', async () => {
    const env = makeEnv();
    const response = await callFetch(new Request('https://example.com/health'), env);
    const body = (await response.json()) as { ok: boolean; killSwitch: string };
    expect(body).toEqual({ ok: true, killSwitch: 'off' });
  });
});

describe('worker: optional real-mode adapter (kill switch off by design)', () => {
  it('rejects the runs endpoint with DEPENDENCY_UNAVAILABLE when the kill switch is off', async () => {
    const env = makeEnv({ KILL_SWITCH: 'off' });
    const response = await callFetch(
      new Request('https://example.com/api/ai-function-calling-sandbox/runs', {
        method: 'POST',
        body: '{}',
      }),
      env,
    );
    expect(response.status).toBe(503);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe('DEPENDENCY_UNAVAILABLE');
    // Never falls through to ASSETS for this path.
    expect(env.ASSETS.fetch).not.toHaveBeenCalled();
  });

  it('never calls a real provider even if the kill switch were flipped on (no key exists, adapter is unimplemented)', async () => {
    const env = makeEnv({ KILL_SWITCH: 'on' });
    const response = await callFetch(
      new Request('https://example.com/api/ai-function-calling-sandbox/runs', {
        method: 'POST',
        body: '{}',
        headers: { 'Content-Length': '2' },
      }),
      env,
    );
    expect(response.status).toBe(503);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe('DEPENDENCY_UNAVAILABLE');
  });
});

describe('worker security controls (unit, unreachable via the route while the kill switch is off)', () => {
  it('isKillSwitchOn only returns true for the literal "on"', () => {
    expect(isKillSwitchOn(makeEnv({ KILL_SWITCH: 'off' }))).toBe(false);
    expect(isKillSwitchOn(makeEnv({ KILL_SWITCH: '' }))).toBe(false);
    expect(isKillSwitchOn(makeEnv({ KILL_SWITCH: 'true' }))).toBe(false);
    expect(isKillSwitchOn(makeEnv({ KILL_SWITCH: 'on' }))).toBe(true);
  });

  it('checkDeclaredBodySize rejects a payload over MAX_BODY_BYTES', () => {
    const env = makeEnv({ MAX_BODY_BYTES: '10' });
    const request = new Request('https://example.com/x', { headers: { 'Content-Length': '11' } });
    expect(checkDeclaredBodySize(request, env).ok).toBe(false);
  });

  it('checkDeclaredBodySize accepts a payload within MAX_BODY_BYTES', () => {
    const env = makeEnv({ MAX_BODY_BYTES: '10' });
    const request = new Request('https://example.com/x', { headers: { 'Content-Length': '5' } });
    expect(checkDeclaredBodySize(request, env).ok).toBe(true);
  });

  it('checkRateLimit denies once the window limit is exceeded', () => {
    const env = makeEnv({ RATE_LIMIT_MAX_REQUESTS: '2', RATE_LIMIT_WINDOW_SECONDS: '60' });
    const key = `test-bucket-${Math.random()}`;
    const now = 1_000_000;
    expect(checkRateLimit(key, env, now).allowed).toBe(true);
    expect(checkRateLimit(key, env, now).allowed).toBe(true);
    expect(checkRateLimit(key, env, now).allowed).toBe(false);
  });
});
