export function HowItWorks() {
  return (
    <section className="info panel" aria-labelledby="how-it-works-heading">
      <h2 id="how-it-works-heading">Cómo funciona</h2>
      <p>
        Cada ejecución pasa por el mismo motor determinista, sin llamar a ningún proveedor de IA:
        selección de tool por un modelo simulado, validación estricta de los argumentos contra el
        contrato de la tool, confirmación explícita antes de ejecutar cualquier efecto sensible, y
        evaluación del resultado. Cada decisión queda registrada como un hallazgo con severidad,
        mensaje y sugerencia. El procesamiento corre en un Web Worker dedicado, para poder
        cancelarlo sin bloquear la interfaz.
      </p>
      <div>
        <h3>Modo real (desactivado)</h3>
        <p>
          Existe un adaptador serverless opcional para un proveedor real, pero su kill switch está
          apagado por diseño en este despliegue: no hay ninguna clave de proveedor configurada y el
          adaptador siempre responde <code>DEPENDENCY_UNAVAILABLE</code>. El modo determinista es el
          único que se demuestra en producción.
        </p>
      </div>
      <div>
        <h3>Límites documentados</h3>
        <ul className="limits-list">
          <li>Payload de entrada limitado a 200 propiedades (contrato de entrada).</li>
          <li>Transferencias del sandbox limitadas a 1000 USD por operación.</li>
          <li>Hasta 1000 hallazgos por ejecución; exportación máxima de 5 MB.</li>
          <li>
            Heurísticas de inyección de instrucciones bloquean la ejecución antes de pedir
            confirmación.
          </li>
          <li>Sin cuentas, sin datos reales de terceros, sin persistencia fuera de memoria.</li>
        </ul>
      </div>
      <div>
        <h3>Arquitectura</h3>
        <p>
          Cloudflare Worker sirviendo assets estáticos (React + TypeScript) y, opcionalmente, el
          endpoint del adaptador real desactivado. El motor de reglas es un módulo TypeScript puro,
          compartido entre la interfaz, el Web Worker y las pruebas.
        </p>
      </div>
      <div>
        <h3>Repositorio</h3>
        <p>
          Código, contratos JSON Schema, pruebas y decisiones en{' '}
          <a href="https://github.com/Aredex/ai-function-calling-sandbox">
            github.com/Aredex/ai-function-calling-sandbox
          </a>
          .
        </p>
      </div>
    </section>
  );
}
