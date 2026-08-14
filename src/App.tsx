import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScenarioSelector } from './components/ScenarioSelector';
import { ArgumentsEditor } from './components/ArgumentsEditor';
import { ConfirmationPanel } from './components/ConfirmationPanel';
import { FindingsList } from './components/FindingsList';
import { ResultSummary } from './components/ResultSummary';
import { ExportButton } from './components/ExportButton';
import { PrivacyNote } from './components/PrivacyNote';
import { HowItWorks } from './components/HowItWorks';
import { createEngineClient } from './lib/engineClient';
import { cancelledDuringProcessing } from './domain/engine';
import { getScenarioDefinition } from './domain/scenarios';
import type { RunOutput, ScenarioRunState } from './domain/types';

type Phase = 'idle' | 'processing' | 'awaiting-confirmation' | 'done';

function argumentsTextFor(scenarioId: string): string {
  const scenario = getScenarioDefinition(scenarioId);
  return JSON.stringify(scenario?.defaultArguments ?? {}, null, 2);
}

export default function App() {
  const [scenarioId, setScenarioId] = useState('happy-path');
  const [argumentsText, setArgumentsText] = useState(() => argumentsTextFor('happy-path'));
  const [argumentsError, setArgumentsError] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [runState, setRunState] = useState<ScenarioRunState | null>(null);
  const [cancelledOutput, setCancelledOutput] = useState<RunOutput | null>(null);
  const clientRef = useRef(createEngineClient());

  useEffect(() => {
    const client = clientRef.current;
    return () => client.dispose();
  }, []);

  const scenario = useMemo(() => getScenarioDefinition(scenarioId), [scenarioId]);
  const hasArguments = scenario?.kind === 'tool-call';

  const selectScenario = useCallback((id: string) => {
    setScenarioId(id);
    setArgumentsText(argumentsTextFor(id));
    setArgumentsError(null);
    setRunState(null);
    setCancelledOutput(null);
    setPhase('idle');
  }, []);

  const resetArguments = useCallback(() => {
    setArgumentsText(argumentsTextFor(scenarioId));
    setArgumentsError(null);
  }, [scenarioId]);

  const execute = useCallback(async () => {
    let override: Record<string, unknown> | undefined;
    if (hasArguments) {
      try {
        const parsed: unknown = JSON.parse(argumentsText);
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
          throw new Error('not an object');
        }
        override = parsed as Record<string, unknown>;
        setArgumentsError(null);
      } catch {
        setArgumentsError(
          'El JSON de argumentos no es válido. Tus datos no se enviaron; corrige los campos señalados.',
        );
        return;
      }
    }
    setPhase('processing');
    setCancelledOutput(null);
    const result = await clientRef.current.run(scenarioId, override);
    if (!result) {
      setRunState(null);
      setCancelledOutput(cancelledDuringProcessing(scenarioId));
      setPhase('done');
      return;
    }
    setRunState(result);
    setPhase(result.phase === 'awaiting-confirmation' ? 'awaiting-confirmation' : 'done');
  }, [scenarioId, argumentsText, hasArguments]);

  const decide = useCallback(
    async (decision: 'approve' | 'deny') => {
      if (!runState) return;
      setPhase('processing');
      const result = await clientRef.current.confirm(runState, decision);
      if (!result) {
        setRunState(null);
        setCancelledOutput(cancelledDuringProcessing(scenarioId));
        setPhase('done');
        return;
      }
      setRunState(result);
      setPhase('done');
    },
    [runState, scenarioId],
  );

  const cancel = useCallback(() => {
    clientRef.current.cancel();
  }, []);

  const clearLocalData = useCallback(() => {
    clientRef.current.cancel();
    setRunState(null);
    setCancelledOutput(null);
    setArgumentsError(null);
    setPhase('idle');
  }, []);

  const displayedOutput = runState?.output ?? cancelledOutput;
  const statusLine =
    phase === 'processing'
      ? `Ejecutando escenario "${scenarioId}"…`
      : phase === 'done'
        ? 'Ejecución terminada. Abre cada decisión para revisar su evidencia.'
        : phase === 'awaiting-confirmation'
          ? 'Esperando tu confirmación antes de aplicar ningún efecto.'
          : '';

  return (
    <>
      <a className="skip-link" href="#main-content">
        Saltar al contenido principal
      </a>
      <div className="app-shell">
        <header className="hero">
          <p className="hero__eyebrow">Modo determinista · sin modelo real</p>
          <h1>Haz visible lo que normalmente falla en silencio.</h1>
          <p>
            Ejecuta escenarios deterministas de function calling y observa cómo un modelo simulado
            selecciona una tool, valida sus argumentos, pide confirmación antes de cualquier efecto
            sensible, y evalúa el resultado.
          </p>
        </header>

        <PrivacyNote onClearLocalData={clearLocalData} />

        <main id="main-content" className="workbench">
          <div className="panel">
            <h2>Entrada y escenario</h2>
            <ScenarioSelector
              value={scenarioId}
              onChange={selectScenario}
              disabled={phase === 'processing'}
            />
            {hasArguments ? (
              <ArgumentsEditor
                value={argumentsText}
                onChange={setArgumentsText}
                error={argumentsError}
                disabled={phase === 'processing'}
                onReset={resetArguments}
              />
            ) : (
              <p className="status-line">
                Este escenario no propone argumentos: simula pedir el adaptador real.
              </p>
            )}
            <div className="button-row">
              <button
                type="button"
                className="button button--primary"
                onClick={() => void execute()}
                disabled={phase === 'processing' || phase === 'awaiting-confirmation'}
              >
                Ejecutar escenario
              </button>
              {phase === 'processing' ? (
                <button type="button" className="button button--secondary" onClick={cancel}>
                  Cancelar
                </button>
              ) : null}
            </div>
            <p className="status-line" role="status" aria-live="polite">
              {statusLine}
            </p>
          </div>

          <div className="panel">
            <h2>Resultado y explicación</h2>
            {phase === 'awaiting-confirmation' && runState ? (
              <ConfirmationPanel
                state={runState}
                disabled={false}
                onApprove={() => void decide('approve')}
                onDeny={() => void decide('deny')}
              />
            ) : null}
            <ResultSummary
              status={displayedOutput?.status ?? null}
              summary={displayedOutput?.summary ?? null}
            />
            <FindingsList findings={displayedOutput?.findings ?? []} />
            <div className="button-row">
              <ExportButton state={runState && runState.phase === 'finished' ? runState : null} />
            </div>
          </div>
        </main>

        <HowItWorks />

        <footer className="site-footer">
          <p>
            AI Function-Calling Sandbox · Cloudflare Worker (assets estáticos) + Web Worker · sin
            modelo real, sin datos reales, sesión solo en memoria.
          </p>
        </footer>
      </div>
    </>
  );
}
