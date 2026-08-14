import { runScenario, resolveConfirmation } from '../domain/engine';
import { SIMULATED_PROCESSING_MS } from '../domain/constants';
import type { ScenarioRunState } from '../domain/types';
import type { EngineWorkerRequest, EngineWorkerResponse } from './engineProtocol';

/**
 * Main-thread client for the deterministic engine. Runs the pipeline off
 * the main thread via a dedicated Web Worker (src/workers/engineWorker.ts)
 * when available; falls back to an inline (main-thread, still delayed and
 * cancellable) implementation otherwise — used automatically under Vitest/
 * jsdom, and as a safety net if Worker construction ever fails in a real
 * browser. `null` from run()/confirm() means the visitor cancelled before a
 * result arrived; it is never silently swallowed.
 */
export interface EngineClient {
  run(
    scenarioId: string,
    argumentOverride?: Record<string, unknown>,
  ): Promise<ScenarioRunState | null>;
  confirm(state: ScenarioRunState, decision: 'approve' | 'deny'): Promise<ScenarioRunState | null>;
  cancel(): void;
  dispose(): void;
}

function newRequestId(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);
}

class InlineEngineClient implements EngineClient {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pendingResolve: ((state: ScenarioRunState | null) => void) | null = null;

  private schedule(compute: () => ScenarioRunState): Promise<ScenarioRunState | null> {
    this.cancel();
    return new Promise((resolve) => {
      this.pendingResolve = resolve;
      this.timer = setTimeout(() => {
        const state = compute();
        this.timer = null;
        this.pendingResolve = null;
        resolve(state);
      }, SIMULATED_PROCESSING_MS);
    });
  }

  run(
    scenarioId: string,
    argumentOverride?: Record<string, unknown>,
  ): Promise<ScenarioRunState | null> {
    return this.schedule(() => runScenario(scenarioId, argumentOverride));
  }

  confirm(state: ScenarioRunState, decision: 'approve' | 'deny'): Promise<ScenarioRunState | null> {
    return this.schedule(() => resolveConfirmation(state, decision));
  }

  cancel(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.pendingResolve) {
      const resolve = this.pendingResolve;
      this.pendingResolve = null;
      resolve(null);
    }
  }

  dispose(): void {
    this.cancel();
  }
}

class RealEngineClient implements EngineClient {
  private worker: Worker | null = null;
  private pendingResolve: ((state: ScenarioRunState | null) => void) | null = null;
  private readonly fallback = new InlineEngineClient();

  private send(message: EngineWorkerRequest): Promise<ScenarioRunState | null> {
    this.cancel();
    let worker: Worker;
    try {
      worker = new Worker(new URL('../workers/engineWorker.ts', import.meta.url), {
        type: 'module',
      });
    } catch {
      // Worker construction unsupported in this environment: degrade gracefully.
      return message.type === 'run'
        ? this.fallback.run(message.scenarioId, message.argumentOverride)
        : this.fallback.confirm(message.state, message.decision);
    }
    this.worker = worker;
    return new Promise((resolve) => {
      this.pendingResolve = resolve;
      worker.onmessage = (event: MessageEvent<EngineWorkerResponse>) => {
        if (event.data.requestId !== message.requestId) return;
        this.pendingResolve = null;
        this.worker = null;
        resolve(event.data.state);
        worker.terminate();
      };
      worker.onerror = () => {
        this.pendingResolve = null;
        this.worker = null;
        resolve(null);
      };
      worker.postMessage(message);
    });
  }

  run(
    scenarioId: string,
    argumentOverride?: Record<string, unknown>,
  ): Promise<ScenarioRunState | null> {
    return this.send({ type: 'run', requestId: newRequestId(), scenarioId, argumentOverride });
  }

  confirm(state: ScenarioRunState, decision: 'approve' | 'deny'): Promise<ScenarioRunState | null> {
    return this.send({ type: 'confirm', requestId: newRequestId(), state, decision });
  }

  cancel(): void {
    this.fallback.cancel();
    if (this.worker) {
      const resolve = this.pendingResolve;
      this.pendingResolve = null;
      const worker = this.worker;
      this.worker = null;
      worker.terminate();
      resolve?.(null);
    }
  }

  dispose(): void {
    this.cancel();
    this.fallback.dispose();
  }
}

export function createEngineClient(): EngineClient {
  if (typeof Worker === 'undefined') {
    return new InlineEngineClient();
  }
  return new RealEngineClient();
}
