interface Props {
  value: string;
  onChange: (value: string) => void;
  error: string | null;
  disabled: boolean;
  onReset: () => void;
}

/**
 * Lets the visitor read and edit the arguments the simulated model proposes
 * for the selected tool, per 03-ux-flujos-y-contenido.md ("cambia un
 * parámetro, vuelve a ejecutar"). Plain textarea + JSON.parse — never
 * innerHTML, never eval.
 */
export function ArgumentsEditor({ value, onChange, error, disabled, onReset }: Props) {
  return (
    <div className={`field${error ? ' field--invalid' : ''}`}>
      <label htmlFor="tool-arguments">Argumentos propuestos por el modelo (editable)</label>
      <textarea
        id="tool-arguments"
        className="mono"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        spellCheck={false}
        rows={8}
        aria-describedby={error ? 'tool-arguments-error' : undefined}
        aria-invalid={error ? true : undefined}
      />
      {error ? (
        <p id="tool-arguments-error" className="field__error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="button-row">
        <button
          type="button"
          className="button button--secondary"
          onClick={onReset}
          disabled={disabled}
        >
          Restablecer argumentos
        </button>
      </div>
    </div>
  );
}
