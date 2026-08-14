export type ErrorCode =
  | 'INPUT_INVALID'
  | 'LIMIT_EXCEEDED'
  | 'RUN_CANCELLED'
  | 'DEPENDENCY_UNAVAILABLE'
  | 'INTERNAL_ERROR';

/** Never includes the request body, headers, or any visitor-supplied content — see 08-seguridad-privacidad.md. */
export function errorResponse(code: ErrorCode, message: string, status: number): Response {
  return new Response(JSON.stringify({ error: { code, message } }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
