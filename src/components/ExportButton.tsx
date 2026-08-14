import { useCallback } from 'react';
import { buildExportPayload, exportFileName, serializeExport } from '../lib/export';
import type { ScenarioRunState } from '../domain/types';

interface Props {
  state: ScenarioRunState | null;
}

export function ExportButton({ state }: Props) {
  const handleExport = useCallback(() => {
    if (!state) return;
    const payload = buildExportPayload(state);
    const blob = new Blob([serializeExport(payload)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = exportFileName(state.scenarioId);
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }, [state]);

  return (
    <button
      type="button"
      className="button button--secondary"
      onClick={handleExport}
      disabled={!state || state.phase !== 'finished'}
    >
      Exportar evidencia
    </button>
  );
}
