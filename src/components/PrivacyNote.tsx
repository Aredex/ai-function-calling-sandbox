interface Props {
  onClearLocalData: () => void;
}

export function PrivacyNote({ onClearLocalData }: Props) {
  return (
    <div className="privacy-note">
      <p style={{ margin: 0 }}>
        Usa el ejemplo incluido o edita los argumentos. Todo corre en tu navegador con un modelo
        simulado: no se envía ningún dato a un proveedor de IA real, ni a ningún servidor. La sesión
        vive en memoria y desaparece al recargar o al pulsar «Borrar datos locales».
      </p>
      <button type="button" className="button button--secondary" onClick={onClearLocalData}>
        Borrar datos locales
      </button>
    </div>
  );
}
