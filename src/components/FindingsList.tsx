import type { Finding } from '../domain/types';

interface Props {
  findings: Finding[];
}

const SEVERITY_LABEL: Record<Finding['severity'], string> = {
  info: 'Información',
  warning: 'Advertencia',
  error: 'Error',
  critical: 'Crítico',
};

function FindingCard({ finding }: { finding: Finding }) {
  return (
    <li className={`finding finding--${finding.severity}`}>
      <div className="finding__header">
        <span className="finding__severity">{SEVERITY_LABEL[finding.severity]}</span>
        <span className="mono">{finding.ruleId}</span>
      </div>
      <p className="finding__message">{finding.message}</p>
      {finding.suggestion ? <p className="finding__suggestion">{finding.suggestion}</p> : null}
      {finding.evidencePath ? (
        <p className="finding__evidence mono">{finding.evidencePath}</p>
      ) : null}
    </li>
  );
}

export function FindingsList({ findings }: Props) {
  if (findings.length === 0) {
    return (
      <p className="empty-state">
        Aún no hay resultado. Ejecuta el escenario para ver cada decisión.
      </p>
    );
  }
  return (
    <ul className="findings" aria-label="Decisiones de la ejecución">
      {findings.map((finding, index) => (
        <FindingCard key={`${finding.ruleId}-${index}`} finding={finding} />
      ))}
    </ul>
  );
}
