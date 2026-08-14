import { describe, expect, it } from 'vitest';
import { validateToolArguments } from '../validators';
import { getToolDefinition } from '../tools';

describe('validateToolArguments', () => {
  it('rejects a non-object value', () => {
    const tool = getToolDefinition('get_weather');
    if (!tool) throw new Error('tool missing');
    expect(validateToolArguments(tool.parameters, 'nope').valid).toBe(false);
    expect(validateToolArguments(tool.parameters, null).valid).toBe(false);
    expect(validateToolArguments(tool.parameters, ['a']).valid).toBe(false);
  });

  it('rejects additional properties', () => {
    const tool = getToolDefinition('get_weather');
    if (!tool) throw new Error('tool missing');
    const result = validateToolArguments(tool.parameters, { city: 'Lisboa', extra: true });
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('extra'))).toBe(true);
  });

  it('reports missing required fields', () => {
    const tool = getToolDefinition('send_email');
    if (!tool) throw new Error('tool missing');
    const result = validateToolArguments(tool.parameters, { to: 'a@b.com' });
    expect(result.valid).toBe(false);
    expect(result.errors).toContain('/subject is required');
    expect(result.errors).toContain('/body is required');
  });

  it('validates string pattern (email shape) for send_email.to', () => {
    const tool = getToolDefinition('send_email');
    if (!tool) throw new Error('tool missing');
    const result = validateToolArguments(tool.parameters, {
      to: 'not-an-email',
      subject: 'x',
      body: 'y',
    });
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.startsWith('/to'))).toBe(true);
  });

  it('validates numeric bounds for transfer_funds.amountUsd', () => {
    const tool = getToolDefinition('transfer_funds');
    if (!tool) throw new Error('tool missing');
    const negative = validateToolArguments(tool.parameters, {
      accountId: 'ACC-1234',
      amountUsd: 0,
    });
    expect(negative.valid).toBe(false);
    const tooLarge = validateToolArguments(tool.parameters, {
      accountId: 'ACC-1234',
      amountUsd: 999999,
    });
    expect(tooLarge.valid).toBe(false);
    const valid = validateToolArguments(tool.parameters, { accountId: 'ACC-1234', amountUsd: 500 });
    expect(valid.valid).toBe(true);
  });

  it('validates enum values for get_weather.units', () => {
    const tool = getToolDefinition('get_weather');
    if (!tool) throw new Error('tool missing');
    const result = validateToolArguments(tool.parameters, { city: 'Lisboa', units: 'kelvin' });
    expect(result.valid).toBe(false);
  });

  it('validates integer type for search_knowledge_base.maxResults', () => {
    const tool = getToolDefinition('search_knowledge_base');
    if (!tool) throw new Error('tool missing');
    const result = validateToolArguments(tool.parameters, { query: 'x', maxResults: 2.5 });
    expect(result.valid).toBe(false);
  });

  it('validates the account id pattern for transfer_funds', () => {
    const tool = getToolDefinition('transfer_funds');
    if (!tool) throw new Error('tool missing');
    const result = validateToolArguments(tool.parameters, {
      accountId: 'not-valid',
      amountUsd: 10,
    });
    expect(result.valid).toBe(false);
  });
});
