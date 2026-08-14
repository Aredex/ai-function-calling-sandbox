import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ScenarioSelector } from '../ScenarioSelector';
import { SCENARIOS } from '../../domain/scenarios';

describe('ScenarioSelector', () => {
  it('lists every scenario as a radio option', () => {
    render(<ScenarioSelector value="happy-path" onChange={() => {}} disabled={false} />);
    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(SCENARIOS.length);
  });

  it('calls onChange with the selected scenario id', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ScenarioSelector value="happy-path" onChange={onChange} disabled={false} />);
    await user.click(screen.getByRole('radio', { name: /Consultar el clima/ }));
    expect(onChange).toHaveBeenCalledWith('weather-check');
  });

  it('disables the whole group while disabled is true', () => {
    render(<ScenarioSelector value="happy-path" onChange={() => {}} disabled />);
    for (const radio of screen.getAllByRole('radio')) {
      expect(radio).toBeDisabled();
    }
  });
});
