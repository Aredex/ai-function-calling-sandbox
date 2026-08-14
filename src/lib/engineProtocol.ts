import type { ScenarioRunState } from '../domain/types';

/**
 * Message protocol shared between the main-thread client (src/lib/engineClient.ts)
 * and the dedicated Web Worker (src/workers/engineWorker.ts). Kept in its own
 * module — with no WebWorker-only globals — so the main app's tsconfig
 * (DOM lib) can type-check it without pulling in worker-scope types.
 */
export type EngineWorkerRequest =
  | {
      type: 'run';
      requestId: string;
      scenarioId: string;
      argumentOverride?: Record<string, unknown>;
    }
  | { type: 'confirm'; requestId: string; state: ScenarioRunState; decision: 'approve' | 'deny' };

export type EngineWorkerResponse = { type: 'result'; requestId: string; state: ScenarioRunState };
