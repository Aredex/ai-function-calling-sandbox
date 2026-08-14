import { describe, expect, it } from 'vitest';
import {
  buildExportPayload,
  exportFileName,
  redactSensitiveFields,
  serializeExport,
} from '../export';
import { resolveConfirmation, runScenario } from '../../domain/engine';

describe('redactSensitiveFields', () => {
  it('redacts keys that look like secrets', () => {
    const redacted = redactSensitiveFields({
      city: 'Madrid',
      apiKey: 'sk-live-123',
      password: 'hunter2',
      accessToken: 'abc',
      note: 'kept',
    });
    expect(redacted.city).toBe('Madrid');
    expect(redacted.note).toBe('kept');
    expect(redacted.apiKey).toBe('[REDACTED]');
    expect(redacted.password).toBe('[REDACTED]');
    expect(redacted.accessToken).toBe('[REDACTED]');
  });
});

describe('buildExportPayload / serializeExport / exportFileName', () => {
  it('builds a self-contained, JSON-serializable export for a finished run', () => {
    const state = resolveConfirmation(runScenario('happy-path'), 'approve');
    const payload = buildExportPayload(state);
    expect(payload.runId).toBe(state.runId);
    expect(payload.output.status).toBe('completed');
    const json = serializeExport(payload);
    expect(() => JSON.parse(json) as unknown).not.toThrow();
  });

  it('names the export file after the scenario, with a timestamp', () => {
    const name = exportFileName('happy-path');
    expect(name).toMatch(/^ai-function-calling-sandbox-happy-path-.*\.json$/);
  });
});
