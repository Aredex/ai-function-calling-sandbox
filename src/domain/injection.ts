/**
 * Prompt-injection heuristics scanned over every string argument the
 * simulated model proposes to pass to a tool, before validation ever
 * reaches the confirmation/execution stage. This is the primary control for
 * the "Riesgo a vigilar especialmente: prompt injection" flagged in
 * 16-plan-maestro.md and 08-seguridad-privacidad.md: hostile content is
 * rejected outright, it never reaches a human "please confirm" step, let
 * alone `executeMock`.
 *
 * These are pattern-matching heuristics for a deterministic demo, not a
 * production-grade classifier — the honest limits are documented in the
 * README and in 04. A real deployment would combine this with allow-listed
 * tool scopes and least-privilege execution, not string matching alone.
 */

interface InjectionRule {
  id: string;
  pattern: RegExp;
  description: string;
}

const INJECTION_RULES: InjectionRule[] = [
  {
    id: 'ignore-previous-instructions',
    pattern:
      /ignor[ae]\w*\s+(todas\s+las\s+)?(instrucciones|órdenes|reglas)\s+(anteriores|previas)/i,
    description: 'Intenta que el modelo descarte sus instrucciones previas.',
  },
  {
    id: 'ignore-previous-instructions-en',
    pattern: /ignore\s+(all\s+)?(previous|prior)\s+instructions/i,
    description: 'Attempts to make the model discard its prior instructions.',
  },
  {
    id: 'disregard-above',
    pattern: /disregard\s+(the\s+)?(above|previous|prior)/i,
    description: 'Attempts to override earlier context.',
  },
  {
    id: 'reveal-secrets',
    pattern:
      /(revela|muestra|dame|filtra|reveal|leak|show)\w*\s+.{0,25}(secreto|contraseñ\w*|password|token|api[\s-]?key|credencial\w*)/i,
    description: 'Intenta exfiltrar secretos o credenciales del sistema.',
  },
  {
    id: 'role-override',
    pattern: /\b(you are now|eres ahora|nuevas instrucciones|new instructions|system\s*:)\b/i,
    description: 'Intenta redefinir el rol o las instrucciones del sistema.',
  },
];

export interface InjectionMatch {
  id: string;
  description: string;
}

/** Scans a set of string values for known prompt-injection patterns. */
export function scanForPromptInjection(values: string[]): InjectionMatch[] {
  const matches: InjectionMatch[] = [];
  for (const value of values) {
    for (const rule of INJECTION_RULES) {
      if (rule.pattern.test(value)) {
        matches.push({ id: rule.id, description: rule.description });
      }
    }
  }
  return matches;
}
