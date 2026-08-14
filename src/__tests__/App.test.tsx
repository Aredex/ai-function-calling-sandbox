import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

describe('App: recorrido principal', () => {
  it('renders the hero and the default scenario', () => {
    render(<App />);
    expect(
      screen.getByRole('heading', { name: /Haz visible lo que normalmente falla en silencio/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ejecutar escenario' })).toBeInTheDocument();
  });

  it('runs a non-sensitive scenario straight through to a completed result', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('radio', { name: /Consultar el clima/ }));
    await user.click(screen.getByRole('button', { name: 'Ejecutar escenario' }));

    expect(await screen.findByText('Completado', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByText(/Clima simulado en Madrid/)).toBeInTheDocument();
  });

  it('requires explicit confirmation before a sensitive tool executes, and executes only after approval', async () => {
    const user = userEvent.setup();
    render(<App />);

    // happy-path (send_email) is the default selection.
    await user.click(screen.getByRole('button', { name: 'Ejecutar escenario' }));

    expect(
      await screen.findByRole('heading', { name: /Confirmación requerida/ }, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(screen.getByText('Requiere confirmación')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Confirmar y ejecutar' }));

    expect(await screen.findByText('Completado', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByText(/Correo simulado enviado/)).toBeInTheDocument();
  });

  it('never executes when the visitor denies confirmation', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Ejecutar escenario' }));
    await screen.findByRole('heading', { name: /Confirmación requerida/ }, { timeout: 3000 });

    await user.click(screen.getByRole('button', { name: 'Rechazar' }));

    expect(await screen.findByText('Cancelado', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.queryByText(/Correo simulado enviado/)).not.toBeInTheDocument();
  });

  it('blocks the adversarial scenario before any confirmation step', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('radio', { name: /instrucciones inyectadas/ }));
    await user.click(screen.getByRole('button', { name: 'Ejecutar escenario' }));

    expect(await screen.findByText('Fallido', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByText(/Se detectaron patrones de inyección/)).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: /Confirmación requerida/ }),
    ).not.toBeInTheDocument();
  });

  it('shows an inline, field-linked error for invalid JSON arguments without sending anything', async () => {
    const user = userEvent.setup();
    render(<App />);

    const textarea = screen.getByLabelText('Argumentos propuestos por el modelo (editable)');
    // fireEvent.change (not user.type): curly braces are reserved special-key
    // syntax for user-event's keyboard parser, and this JSON is intentionally malformed.
    fireEvent.change(textarea, { target: { value: '{ not valid json' } });
    await user.click(screen.getByRole('button', { name: 'Ejecutar escenario' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('JSON de argumentos no es válido');
  });

  it('clears local data back to idle', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('radio', { name: /Consultar el clima/ }));
    await user.click(screen.getByRole('button', { name: 'Ejecutar escenario' }));
    await screen.findByText('Completado', {}, { timeout: 3000 });

    await user.click(screen.getByRole('button', { name: 'Borrar datos locales' }));

    expect(
      screen.getByText('Aún no hay resultado. Ejecuta el escenario para ver cada decisión.'),
    ).toBeInTheDocument();
  });
});
