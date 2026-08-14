/// <reference lib="webworker" />
import { runScenario, resolveConfirmation } from '../domain/engine';
import { SIMULATED_PROCESSING_MS } from '../domain/constants';
import type { EngineWorkerRequest, EngineWorkerResponse } from '../lib/engineProtocol';
import type { ScenarioRunState } from '../domain/types';

/**
 * Dedicated Web Worker running the deterministic engine off the browser's
 * main thread, per 05-arquitectura-tecnica.md ("worker: procesamiento
 * cancelable fuera del hilo principal"). The engine itself is synchronous
 * and fast; the artificial delay below makes "processing" and "cancel"
 * observable and testable in the UI, and — because it's a real setTimeout
 * inside this worker — a genuine `worker.terminate()` from the client stops
 * it immediately, with no partial effect ever applied.
 */

const ctx = self as unknown as DedicatedWorkerGlobalScope;

ctx.onmessage = (event: MessageEvent<EngineWorkerRequest>) => {
  const message = event.data;
  setTimeout(() => {
    const state: ScenarioRunState =
      message.type === 'run'
        ? runScenario(message.scenarioId, message.argumentOverride)
        : resolveConfirmation(message.state, message.decision);
    const response: EngineWorkerResponse = { type: 'result', requestId: message.requestId, state };
    ctx.postMessage(response);
  }, SIMULATED_PROCESSING_MS);
};
