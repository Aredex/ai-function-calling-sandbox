import { useEffect, useRef } from 'react';
import type { ScenarioRunState } from '../domain/types';

interface Props {
  state: ScenarioRunState;
  disabled: boolean;
  onApprove: () => void;
  onDeny: () => void;
}

/**
 * The core differentiator (P21-R3): a sensitive-effect tool call never runs
 * on its own. This panel is the explicit confirmation step — arguments are
 * shown verbatim (as text, never innerHTML) so the visitor can review
 * exactly what would execute before deciding.
 */
export function ConfirmationPanel({ state, disabled, onApprove, onDeny }: Props) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, [state.runId]);

  return (
    <div className="confirmation-panel" role="alertdialog" aria-labelledby="confirmation-heading">
      <h3 id="confirmation-heading" tabIndex={-1} ref={headingRef}>
        Confirmación requerida: {state.tool.title}
      </h3>
      <p>
        Esta tool tiene un efecto sensible ({state.tool.category}) y no se ejecutará sin tu
        confirmación explícita. Revisa los argumentos antes de decidir.
      </p>
      <pre
        className="confirmation-panel__args mono"
        tabIndex={0}
        aria-label="Argumentos de la tool para revisar"
      >
        {JSON.stringify(state.toolCall.arguments, null, 2)}
      </pre>
      <div className="button-row">
        <button
          type="button"
          className="button button--primary"
          onClick={onApprove}
          disabled={disabled}
        >
          Confirmar y ejecutar
        </button>
        <button
          type="button"
          className="button button--danger"
          onClick={onDeny}
          disabled={disabled}
        >
          Rechazar
        </button>
      </div>
    </div>
  );
}
