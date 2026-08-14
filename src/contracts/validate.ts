/**
 * Hand-written validators for contracts/input.schema.json and
 * contracts/output.schema.json.
 *
 * This project deliberately does NOT use a runtime JSON Schema compiler
 * (e.g. ajv) here: those compile validators via runtime code generation, which
 * both this app's CSP (`script-src 'self'`, no `unsafe-eval`) and the
 * Cloudflare Workers runtime (`EvalError: Code generation from strings
 * disallowed`) reject outright. Every rule below is a direct, literal
 * translation of the two schema files, kept in lockstep with them; the
 * contract tests (src/contracts/__tests__/contract.test.ts) assert this
 * validator's behavior against both files' documented limits.
 */

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function fail(errors: string[], path: string, message: string): void {
  errors.push(`${path} ${message}`);
}

const SCENARIO_ID_PATTERN = /^[a-z0-9-]+$/;
const STATUS_VALUES = new Set(['completed', 'partial', 'failed', 'cancelled']);
const SEVERITY_VALUES = new Set(['info', 'warning', 'error', 'critical']);
const INPUT_TOP_LEVEL_KEYS = new Set(['schemaVersion', 'scenarioId', 'payload', 'options']);
const OPTIONS_KEYS = new Set(['deterministic']);
const OUTPUT_TOP_LEVEL_KEYS = new Set([
  'schemaVersion',
  'runId',
  'status',
  'summary',
  'findings',
  'evidence',
]);
const FINDING_KEYS = new Set(['ruleId', 'severity', 'message', 'evidencePath', 'suggestion']);
const EVIDENCE_KEYS = new Set(['rulesVersion', 'scenarioId']);

/** Validates the envelope against contracts/input.schema.json. */
export function validateInputEnvelope(data: unknown): ValidationResult {
  const errors: string[] = [];

  if (!isPlainObject(data)) {
    return { valid: false, errors: ['/ must be an object'] };
  }

  for (const key of Object.keys(data)) {
    if (!INPUT_TOP_LEVEL_KEYS.has(key))
      fail(errors, '/', `must not have additional property "${key}"`);
  }
  for (const required of INPUT_TOP_LEVEL_KEYS) {
    if (!(required in data)) fail(errors, `/${required}`, 'is required');
  }

  if ('schemaVersion' in data && data.schemaVersion !== '1.0.0') {
    fail(errors, '/schemaVersion', 'must be "1.0.0"');
  }

  if ('scenarioId' in data) {
    const scenarioId = data.scenarioId;
    if (typeof scenarioId !== 'string') {
      fail(errors, '/scenarioId', 'must be a string');
    } else {
      if (scenarioId.length < 1 || scenarioId.length > 80) {
        fail(errors, '/scenarioId', 'must be between 1 and 80 characters');
      }
      if (!SCENARIO_ID_PATTERN.test(scenarioId)) {
        fail(errors, '/scenarioId', 'must match pattern ^[a-z0-9-]+$');
      }
    }
  }

  if ('payload' in data) {
    const payload = data.payload;
    if (!isPlainObject(payload)) {
      fail(errors, '/payload', 'must be an object');
    } else if (Object.keys(payload).length > 200) {
      fail(errors, '/payload', 'must not have more than 200 properties');
    }
  }

  if ('options' in data) {
    const options = data.options;
    if (!isPlainObject(options)) {
      fail(errors, '/options', 'must be an object');
    } else {
      for (const key of Object.keys(options)) {
        if (!OPTIONS_KEYS.has(key))
          fail(errors, '/options', `must not have additional property "${key}"`);
      }
      if (!('deterministic' in options)) {
        fail(errors, '/options/deterministic', 'is required');
      } else if (typeof options.deterministic !== 'boolean') {
        fail(errors, '/options/deterministic', 'must be a boolean');
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/** Validates the envelope against contracts/output.schema.json. */
export function validateOutputEnvelope(data: unknown): ValidationResult {
  const errors: string[] = [];

  if (!isPlainObject(data)) {
    return { valid: false, errors: ['/ must be an object'] };
  }

  for (const key of Object.keys(data)) {
    if (!OUTPUT_TOP_LEVEL_KEYS.has(key))
      fail(errors, '/', `must not have additional property "${key}"`);
  }
  for (const required of OUTPUT_TOP_LEVEL_KEYS) {
    if (!(required in data)) fail(errors, `/${required}`, 'is required');
  }

  if ('schemaVersion' in data && data.schemaVersion !== '1.0.0') {
    fail(errors, '/schemaVersion', 'must be "1.0.0"');
  }

  if ('runId' in data) {
    const runId = data.runId;
    if (typeof runId !== 'string' || runId.length < 1 || runId.length > 100) {
      fail(errors, '/runId', 'must be a string between 1 and 100 characters');
    }
  }

  if ('status' in data && !STATUS_VALUES.has(data.status as string)) {
    fail(errors, '/status', 'must be one of completed, partial, failed, cancelled');
  }

  if ('summary' in data) {
    const summary = data.summary;
    if (typeof summary !== 'string' || summary.length < 1 || summary.length > 500) {
      fail(errors, '/summary', 'must be a string between 1 and 500 characters');
    }
  }

  if ('findings' in data) {
    const findings = data.findings;
    if (!Array.isArray(findings)) {
      fail(errors, '/findings', 'must be an array');
    } else {
      if (findings.length > 1000) fail(errors, '/findings', 'must not have more than 1000 items');
      findings.forEach((finding, index) => validateFinding(finding, index, errors));
    }
  }

  if ('evidence' in data) {
    const evidence = data.evidence;
    if (!isPlainObject(evidence)) {
      fail(errors, '/evidence', 'must be an object');
    } else {
      for (const key of Object.keys(evidence)) {
        if (!EVIDENCE_KEYS.has(key))
          fail(errors, '/evidence', `must not have additional property "${key}"`);
      }
      if (typeof evidence.rulesVersion !== 'string')
        fail(errors, '/evidence/rulesVersion', 'is required');
      if (typeof evidence.scenarioId !== 'string')
        fail(errors, '/evidence/scenarioId', 'is required');
    }
  }

  return { valid: errors.length === 0, errors };
}

function validateFinding(finding: unknown, index: number, errors: string[]): void {
  const path = `/findings/${index}`;
  if (!isPlainObject(finding)) {
    fail(errors, path, 'must be an object');
    return;
  }
  for (const key of Object.keys(finding)) {
    if (!FINDING_KEYS.has(key)) fail(errors, path, `must not have additional property "${key}"`);
  }
  if (typeof finding.ruleId !== 'string')
    fail(errors, `${path}/ruleId`, 'is required and must be a string');
  if (!SEVERITY_VALUES.has(finding.severity as string)) {
    fail(errors, `${path}/severity`, 'must be one of info, warning, error, critical');
  }
  if (typeof finding.message !== 'string' || finding.message.length > 1000) {
    fail(errors, `${path}/message`, 'is required and must be a string up to 1000 characters');
  }
  if (finding.evidencePath !== undefined) {
    if (typeof finding.evidencePath !== 'string' || finding.evidencePath.length > 500) {
      fail(errors, `${path}/evidencePath`, 'must be a string up to 500 characters');
    }
  }
  if (finding.suggestion !== undefined) {
    if (typeof finding.suggestion !== 'string' || finding.suggestion.length > 2000) {
      fail(errors, `${path}/suggestion`, 'must be a string up to 2000 characters');
    }
  }
}
