import { describe, expect, it } from 'vitest';
import Ajv from 'ajv';
import { TOOL_DEFINITIONS } from '../tools';
import { validateToolArguments } from '../validators';
import type { ParamSchema } from '../types';

/**
 * ajv is a devDependency used ONLY here, at test time, never at runtime (see
 * the header comment in ../validators.ts for why). This test compiles each
 * tool's ParamSchema as a real JSON Schema with ajv and asserts that our
 * hand-written interpreter agrees with ajv's verdict on a battery of cases,
 * so the two never silently diverge.
 */

const ajv = new Ajv({ allErrors: true, strict: true });

function toJsonSchema(schema: ParamSchema): Record<string, unknown> {
  return JSON.parse(JSON.stringify(schema)) as Record<string, unknown>;
}

const CASES: { tool: string; value: unknown }[] = [
  { tool: 'get_weather', value: { city: 'Madrid' } },
  { tool: 'get_weather', value: { city: 'Madrid', units: 'metric' } },
  { tool: 'get_weather', value: { city: 'Madrid', units: 'kelvin' } },
  { tool: 'get_weather', value: { city: '' } },
  { tool: 'get_weather', value: { city: 'Madrid', extra: 1 } },
  { tool: 'get_weather', value: {} },
  { tool: 'get_weather', value: 'not-an-object' },
  { tool: 'search_knowledge_base', value: { query: 'x', maxResults: 5 } },
  { tool: 'search_knowledge_base', value: { query: 'x', maxResults: 2.5 } },
  { tool: 'search_knowledge_base', value: { query: 'x', maxResults: 21 } },
  { tool: 'send_email', value: { to: 'a@b.com', subject: 's', body: 'b' } },
  { tool: 'send_email', value: { to: 'not-an-email', subject: 's', body: 'b' } },
  { tool: 'send_email', value: { to: 'a@b.com', subject: 's' } },
  { tool: 'delete_file', value: { path: '/tmp/report.csv' } },
  { tool: 'delete_file', value: { path: 42 } },
  { tool: 'delete_file', value: { path: 'no-leading-slash' } },
  { tool: 'transfer_funds', value: { accountId: 'ACC-1234', amountUsd: 500 } },
  { tool: 'transfer_funds', value: { accountId: 'ACC-1234', amountUsd: 1000 } },
  { tool: 'transfer_funds', value: { accountId: 'ACC-1234', amountUsd: 0 } },
  { tool: 'transfer_funds', value: { accountId: 'bad-id', amountUsd: 10 } },
  { tool: 'transfer_funds', value: { accountId: 'ACC-1234', amountUsd: 999999 } },
];

describe('hand-written validator vs ajv (parity check)', () => {
  for (const tool of TOOL_DEFINITIONS) {
    const validateAjv = ajv.compile(toJsonSchema(tool.parameters));
    const relevantCases = CASES.filter((c) => c.tool === tool.name);

    it(`agrees with ajv for every case of "${tool.name}" (${relevantCases.length} cases)`, () => {
      for (const testCase of relevantCases) {
        const ajvValid = validateAjv(testCase.value);
        const ownResult = validateToolArguments(tool.parameters, testCase.value);
        expect(ownResult.valid, `case: ${JSON.stringify(testCase.value)}`).toBe(!!ajvValid);
      }
    });
  }
});
