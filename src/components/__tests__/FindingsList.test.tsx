import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { FindingsList } from '../FindingsList';

describe('FindingsList', () => {
  it('shows the empty state when there are no findings', () => {
    render(<FindingsList findings={[]} />);
    expect(screen.getByText(/Aún no hay resultado/)).toBeInTheDocument();
  });

  it('renders severity, message and suggestion for each finding', () => {
    render(
      <FindingsList
        findings={[
          {
            ruleId: 'issue.input-invalid',
            severity: 'critical',
            message: 'Los argumentos no cumplen el contrato.',
            suggestion: 'Corrige los campos señalados.',
            evidencePath: 'tool:delete_file',
          },
        ]}
      />,
    );
    expect(screen.getByText('Crítico')).toBeInTheDocument();
    expect(screen.getByText('issue.input-invalid')).toBeInTheDocument();
    expect(screen.getByText('Los argumentos no cumplen el contrato.')).toBeInTheDocument();
    expect(screen.getByText('Corrige los campos señalados.')).toBeInTheDocument();
    expect(screen.getByText('tool:delete_file')).toBeInTheDocument();
  });
});
