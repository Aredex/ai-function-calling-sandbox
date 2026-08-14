import type { Env } from './env';
import {
  checkDeclaredBodySize,
  checkRateLimit,
  clientKeyFromRequest,
  isKillSwitchOn,
} from './security';
import { errorResponse } from './response';

/**
 * Single Cloudflare Worker serving both this project's static assets (the
 * deterministic browser demo, via the [assets] binding — see wrangler.toml)
 * and, optionally, the real-mode adapter's HTTP endpoint documented in
 * contracts/openapi.yaml. Everything that isn't the adapter path falls
 * through to `env.ASSETS.fetch(request)`.
 *
 * The adapter is disabled by design in this deployment: KILL_SWITCH is
 * "off" and no LLM provider key is configured anywhere. The UI never calls
 * this endpoint — the deterministic engine runs entirely in the browser.
 */

const RUNS_PATH = '/api/ai-function-calling-sandbox/runs';

function handleRuns(request: Request, env: Env): Response {
  // Fail closed, checked first: deny by default before touching the body.
  if (!isKillSwitchOn(env)) {
    return errorResponse(
      'DEPENDENCY_UNAVAILABLE',
      'El adaptador real está desactivado (kill switch apagado). Usa el modo determinista del navegador.',
      503,
    );
  }

  const bodyCheck = checkDeclaredBodySize(request, env);
  if (!bodyCheck.ok) {
    return errorResponse(
      'LIMIT_EXCEEDED',
      'El cuerpo de la solicitud excede el límite configurado.',
      413,
    );
  }

  const rate = checkRateLimit(clientKeyFromRequest(request), env, Math.floor(Date.now() / 1000));
  if (!rate.allowed) {
    return errorResponse('LIMIT_EXCEEDED', 'Límite de solicitudes alcanzado.', 429);
  }

  // Unreachable while KILL_SWITCH is "off" (always, in this deployment): a
  // real adapter would call the configured provider here. Kept only to
  // document the shape; no provider key exists to call anything.
  return errorResponse(
    'DEPENDENCY_UNAVAILABLE',
    'Adaptador real no implementado en esta demo.',
    503,
  );
}

async function route(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);

  if (url.pathname === RUNS_PATH && request.method === 'POST') {
    return handleRuns(request, env);
  }

  if (url.pathname === '/health' && request.method === 'GET') {
    return new Response(
      JSON.stringify({ ok: true, killSwitch: isKillSwitchOn(env) ? 'on' : 'off' }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      },
    );
  }

  return env.ASSETS.fetch(request);
}

export default {
  async fetch(request, env, _ctx) {
    return route(request, env);
  },
} satisfies ExportedHandler<Env>;
