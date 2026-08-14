import type { ScenarioRunState } from '../domain/types';

/**
 * Evidence export: a self-contained JSON summary of one run, downloaded via
 * a client-side Blob + `<a download>` (the browser-side equivalent of
 * `Content-Disposition: attachment` — there is no server involved). Any
 * argument value under a key that looks like a secret is redacted before
 * export, per 08-seguridad-privacidad.md ("la exportación redacta campos
 * configurados"); none of this sandbox's synthetic tool arguments are
 * secrets today, but the control is real and exercised in tests, not just
 * documented.
 */

const REDACTED_KEY_PATTERN = /(password|secret|token|api[_-]?key|credential)/i;
const REDACTED_VALUE = '[REDACTED]';

export function redactSensitiveFields(args: Record<string, unknown>): Record<string, unknown> {
  const redacted: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(args)) {
    redacted[key] = REDACTED_KEY_PATTERN.test(key) ? REDACTED_VALUE : value;
  }
  return redacted;
}

export interface ExportPayload {
  exportedAt: string;
  runId: string;
  scenarioId: string;
  userRequest: string;
  selectedTool: string;
  rationale: string;
  arguments: Record<string, unknown>;
  output: ScenarioRunState['output'];
}

export function buildExportPayload(state: ScenarioRunState): ExportPayload {
  return {
    exportedAt: new Date().toISOString(),
    runId: state.runId,
    scenarioId: state.scenarioId,
    userRequest: state.modelTurn.userRequest,
    selectedTool: state.modelTurn.selectedTool,
    rationale: state.modelTurn.rationale,
    arguments: redactSensitiveFields(state.toolCall.arguments),
    output: state.output,
  };
}

export function serializeExport(payload: ExportPayload): string {
  return JSON.stringify(payload, null, 2);
}

export function exportFileName(scenarioId: string): string {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  return `ai-function-calling-sandbox-${scenarioId}-${stamp}.json`;
}
