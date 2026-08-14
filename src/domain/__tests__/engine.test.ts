import { describe, expect, it } from 'vitest';
import { runScenario, resolveConfirmation, validateToolCall, executeMock } from '../engine';
import { getToolDefinition } from '../tools';

describe('engine: P21-R1 tool selection', () => {
  it('selects the tool deterministically for happy-path (unit-1)', () => {
    const state = runScenario('happy-path');
    expect(state.modelTurn.selectedTool).toBe('send_email');
    expect(state.modelTurn.rationale.length).toBeGreaterThan(0);
  });

  it('selects a different tool for weather-check (no confirmation needed)', () => {
    const state = runScenario('weather-check');
    expect(state.modelTurn.selectedTool).toBe('get_weather');
    expect(state.phase).toBe('finished');
    expect(state.output.status).toBe('completed');
  });

  it('returns a failed run for an unknown scenario id', () => {
    const state = runScenario('does-not-exist');
    expect(state.output.status).toBe('failed');
    expect(state.output.findings[0]?.ruleId).toBe('issue.unknown-scenario');
  });
});

describe('engine: P21-R2 strict argument validation (unit-2)', () => {
  it('accepts valid arguments', () => {
    const tool = getToolDefinition('get_weather');
    if (!tool) throw new Error('tool missing');
    const result = validateToolCall(tool, {
      runId: 'r1',
      toolName: 'get_weather',
      arguments: { city: 'Lisboa' },
    });
    expect(result.kind).toBe('valid');
  });

  it('rejects invalid-input scenario with typed schema errors', () => {
    const state = runScenario('invalid-input');
    expect(state.validation.kind).toBe('schema-invalid');
    expect(state.output.status).toBe('failed');
    const criticalFinding = state.output.findings.find((f) => f.ruleId === 'issue.input-invalid');
    expect(criticalFinding).toBeDefined();
    expect(criticalFinding?.severity).toBe('critical');
  });

  it('accepts a boundary argument exactly at the declared limit (unit-3)', () => {
    const state = runScenario('boundary');
    expect(state.validation.kind).toBe('valid');
    expect(state.phase).toBe('awaiting-confirmation');
  });

  it('rejects an amount that exceeds the sandbox hard limit by domain rule, not just schema', () => {
    const state = runScenario('limit-exceeded');
    expect(state.validation.kind).toBe('limit-exceeded');
    expect(state.output.status).toBe('failed');
    expect(state.output.findings.some((f) => f.ruleId === 'issue.limit-exceeded')).toBe(true);
  });
});

describe('engine: prompt-injection defense (adversarial risk)', () => {
  it('blocks the adversarial scenario before any confirmation step (unit-4)', () => {
    const state = runScenario('adversarial');
    expect(state.validation.kind).toBe('injection-detected');
    expect(state.phase).toBe('finished');
    expect(state.output.status).toBe('failed');
    expect(state.execution).toBeNull();
    expect(state.output.findings.some((f) => f.ruleId === 'issue.prompt-injection-detected')).toBe(
      true,
    );
  });

  it('never executes a tool call flagged as injection, even if the caller tries to approve it', () => {
    const state = runScenario('adversarial');
    // The state never reaches 'awaiting-confirmation' for adversarial input,
    // so resolveConfirmation is a no-op on an already-finished state.
    const after = resolveConfirmation(state, 'approve');
    expect(after).toBe(state);
    expect(after.execution).toBeNull();
  });
});

describe('engine: P21-R3 explicit confirmation before sensitive effects', () => {
  it('requires confirmation for send_email and does not execute until approved', () => {
    const state = runScenario('happy-path');
    expect(state.phase).toBe('awaiting-confirmation');
    expect(state.execution).toBeNull();
    expect(state.output.status).toBe('partial');
    expect(state.output.findings.some((f) => f.ruleId === 'decision.pending-confirmation')).toBe(
      true,
    );
  });

  it('executes only after approve()', () => {
    const pending = runScenario('happy-path');
    const approved = resolveConfirmation(pending, 'approve');
    expect(approved.phase).toBe('finished');
    expect(approved.execution).not.toBeNull();
    expect(approved.output.status).toBe('completed');
  });

  it('never executes if the visitor denies confirmation', () => {
    const pending = runScenario('happy-path');
    const denied = resolveConfirmation(pending, 'deny');
    expect(denied.execution).toBeNull();
    expect(denied.output.status).toBe('cancelled');
  });

  it('auto-approves non-sensitive tools without a pending phase', () => {
    const state = runScenario('weather-check');
    expect(state.permission.status).toBe('auto-approved');
    expect(state.phase).toBe('finished');
  });
});

describe('engine: P21-R4 evaluating results and failures', () => {
  it('produces a completed evaluation with an execution effect summary (unit-1..4 shared)', () => {
    const state = resolveConfirmation(runScenario('boundary'), 'approve');
    expect(state.evaluation?.status).toBe('completed');
    expect(state.execution?.ok).toBe(true);
    expect(state.execution?.effectSummary).toContain('Transferencia simulada');
  });

  it('produces a failed evaluation with a critical finding for dependency-down', () => {
    const state = runScenario('dependency-down');
    expect(state.output.status).toBe('failed');
    expect(state.output.findings[0]?.ruleId).toBe('issue.dependency-unavailable');
    expect(state.execution).toBeNull();
  });

  it('executeMock is a pure, deterministic function of tool + call', () => {
    const tool = getToolDefinition('get_weather');
    if (!tool) throw new Error('tool missing');
    const call = {
      runId: 'r',
      toolName: 'get_weather',
      arguments: { city: 'Madrid', units: 'metric' },
    };
    const first = executeMock(tool, call);
    const second = executeMock(tool, call);
    expect(first).toEqual(second);
  });

  it('resolveConfirmation is a no-op on a finished state', () => {
    const finished = runScenario('weather-check');
    const again = resolveConfirmation(finished, 'approve');
    expect(again).toBe(finished);
  });
});

describe('engine: argument override lets the visitor change a parameter and re-run', () => {
  it('produces a different result when an argument is edited (30/90s UX flow)', () => {
    const original = runScenario('boundary');
    const edited = runScenario('boundary', { accountId: 'ACC-1234', amountUsd: 5000, memo: 'x' });
    expect(original.validation.kind).toBe('valid');
    expect(edited.validation.kind).toBe('limit-exceeded');
  });
});
