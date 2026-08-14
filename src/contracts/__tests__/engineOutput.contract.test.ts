import { describe, expect, it } from 'vitest';
import { validateOutputEnvelope } from '../validate';
import { runScenario, resolveConfirmation } from '../../domain/engine';
import { listScenarios } from '../../domain/scenarios';

/**
 * Every RunOutput the domain engine produces — for every scenario, and both
 * before and after a confirmation decision — must validate against
 * contracts/output.schema.json. This is what keeps the domain and the
 * public contract from drifting apart.
 */
describe('contract: every engine output matches output.schema.json', () => {
  for (const scenario of listScenarios()) {
    it(`scenario "${scenario.id}" produces a schema-valid output`, () => {
      const state = runScenario(scenario.id);
      const result = validateOutputEnvelope(state.output);
      expect(result.errors).toEqual([]);
      expect(result.valid).toBe(true);

      if (state.phase === 'awaiting-confirmation') {
        const approved = resolveConfirmation(state, 'approve');
        expect(validateOutputEnvelope(approved.output).valid).toBe(true);
        const denied = resolveConfirmation(state, 'deny');
        expect(validateOutputEnvelope(denied.output).valid).toBe(true);
      }
    });
  }
});
