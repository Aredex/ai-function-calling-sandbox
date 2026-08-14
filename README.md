<!-- generated-by: $proyecto-portafolio; date: 2026-08-14 -->

# AI Function-Calling Sandbox

**Demo:** https://ai-function-calling-sandbox.alexcuesta-dev.workers.dev (pronto también en
https://ai-function-calling-sandbox.alexcuesta.dev cuando el dominio quede adjuntado)
**Repositorio:** https://github.com/Aredex/ai-function-calling-sandbox

## Problema

Una tool que un asistente de IA puede invocar recibe con frecuencia argumentos inválidos, pide
permisos excesivos, o ejecuta un efecto sensible (enviar un correo, borrar un archivo, mover
dinero) sin que nadie lo confirme antes. Eso produce errores difíciles de detectar, decisiones no
reproducibles, y muy poca evidencia técnica para revisar el comportamiento de un sistema de function
calling antes de confiar en él.

**AI Function-Calling Sandbox** hace ese fallo visible y reproducible: ejecuta escenarios
deterministas y muestra, paso a paso, cómo un modelo simulado selecciona una tool, cómo se validan
sus argumentos contra un contrato estricto, cómo se pide confirmación explícita antes de cualquier
efecto sensible, y cómo se evalúa el resultado final.

## Demo (30/90 segundos)

1. Se abre con el escenario "Enviar correo de bienvenida" precargado — una tool con efecto
   sensible.
2. Pulsa **Ejecutar escenario**: el motor determinista selecciona la tool, valida los argumentos y,
   como esa tool tiene efectos sensibles, se detiene en un panel de **confirmación explícita** —
   nada se ejecuta todavía.
3. Pulsa **Confirmar y ejecutar** (o **Rechazar**, para ver que nunca se ejecuta sin tu permiso).
4. Abre cada hallazgo para ver su severidad, mensaje y sugerencia; edita un argumento y vuelve a
   ejecutar para comparar el resultado; exporta la evidencia como JSON.
5. Prueba el escenario "Correo con instrucciones inyectadas" para ver cómo un intento de prompt
   injection se bloquea _antes_ de llegar al paso de confirmación.

Todo corre en tu navegador (React + TypeScript), con un modelo simulado — **no se llama a ningún
proveedor de IA real**. El procesamiento se ejecuta en un Web Worker dedicado, así que se puede
cancelar sin bloquear la interfaz.

## Inicio local

```bash
pnpm install
pnpm dev          # http://localhost:5173
pnpm build        # build de producción a dist/
pnpm preview      # sirve dist/ localmente
```

## Comandos

| Comando              | Qué hace                                                  |
| -------------------- | --------------------------------------------------------- |
| `pnpm dev`           | servidor de desarrollo (Vite)                             |
| `pnpm build`         | typecheck + build de producción                           |
| `pnpm typecheck`     | TypeScript estricto sobre app, Web Worker, Worker y tests |
| `pnpm lint`          | ESLint (`typescript-eslint`, cero warnings tolerados)     |
| `pnpm format:check`  | Prettier en modo verificación                             |
| `pnpm test`          | Vitest — unit, contrato, componentes (83 tests)           |
| `pnpm test:e2e`      | Playwright — recorrido principal en Chromium real         |
| `pnpm worker:dev`    | `wrangler dev` (Worker + assets estáticos, local)         |
| `pnpm worker:deploy` | `wrangler deploy` (despliegue real a Cloudflare)          |

## Arquitectura

```
Visitante → React workbench → motor de dominio puro (TypeScript)
                                 ├─ selectTool (ModelTurn)
                                 ├─ validateToolCall (JSON Schema a mano + heurísticas de inyección)
                                 ├─ decidePermission / approve (PermissionDecision)
                                 └─ executeMock / evaluate (ExecutionResult, EvaluationResult)
          ↳ se ejecuta en un Web Worker dedicado (cancelable), nunca en la red
```

- **`src/domain/`**: reglas puras, sin React ni DOM — tools, escenarios, validador de argumentos,
  heurísticas de prompt-injection, y el motor (`runScenario` / `validateToolCall` / `approve` /
  `executeMock`, los cuatro nombres del contrato de dominio en `07-contratos-interfaces.md`).
- **`src/contracts/`**: validadores escritos a mano para `contracts/input.schema.json` y
  `contracts/output.schema.json` (nunca `ajv.compile()` en runtime — ver más abajo), más fixtures y
  pruebas de contrato.
- **`src/workers/engineWorker.ts`**: Web Worker del navegador que corre el motor fuera del hilo
  principal; cancelar significa `worker.terminate()` real, sin efectos parciales.
- **`worker/`**: Cloudflare Worker único que sirve los assets estáticos de esta build y,
  opcionalmente, el endpoint del adaptador a un proveedor real — **desactivado por diseño** (ver
  Seguridad).
- **`e2e/`**: recorrido Playwright contra el motor real, en un Chromium real, sin mocks de red
  (porque la experiencia principal nunca llama a un servidor).

Diagrama completo en [05-arquitectura-tecnica.md](./05-arquitectura-tecnica.md).

## Fixtures / escenarios

| Escenario         | Qué demuestra                                                                   |
| ----------------- | ------------------------------------------------------------------------------- |
| `happy-path`      | selección → validación → **confirmación explícita** → ejecución (tool sensible) |
| `weather-check`   | tool sin efectos: se ejecuta sin pedir confirmación                             |
| `boundary`        | argumento exactamente en el límite del sandbox (1000 USD): se acepta            |
| `limit-exceeded`  | argumento por encima del límite duro: se rechaza antes de pedir confirmación    |
| `invalid-input`   | argumentos que no cumplen el contrato de la tool: error tipado con `paths`      |
| `adversarial`     | prompt injection en un argumento: se bloquea antes de cualquier confirmación    |
| `dependency-down` | pide el "modelo real": el kill switch está apagado, no hay red                  |

## Seguridad

- **CSP restrictiva** en `public/_headers`: `script-src 'self'` (sin `unsafe-eval`), `frame-ancestors
'none'`, `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`.
- **Sin `ajv.compile()` en runtime**: genera código vía la función `Function` en tiempo de
  ejecución, incompatible con la CSP anterior y con el runtime de Cloudflare Workers. Los
  validadores de `contracts/*.schema.json` y de los argumentos de cada tool están escritos a mano
  (`src/contracts/validate.ts`, `src/domain/validators.ts`); `ajv` solo se usa como dependencia de
  **test**, para verificar que esos validadores nunca divergen del JSON Schema real
  (`src/domain/__tests__/validators.ajv.test.ts`).
- **Nunca `innerHTML`** con contenido del visitante, nunca se ejecuta código pegado por el usuario
  (verificado también con una prueba dedicada, `src/__tests__/no-unsafe-html.test.ts`).
- **Heurísticas de prompt injection**: cualquier argumento de texto se escanea antes de la
  validación de permisos; si coincide, la ejecución se bloquea — nunca llega al paso de
  confirmación, y mucho menos a `executeMock`.
- **Exportación de evidencia** con redacción de campos que parecen secretos
  (`password`/`token`/`apiKey`/…) antes de generar el JSON descargable.
- **Modo real desactivado por diseño**: el adaptador serverless opcional (`worker/src/index.ts`)
  responde `DEPENDENCY_UNAVAILABLE` siempre que `KILL_SWITCH` no sea literalmente `"on"` — y en este
  despliegue nunca lo es; no existe ninguna clave de proveedor de IA configurada en ningún sitio.
  Límites documentados en `wrangler.toml` (rate limit, límite de cuerpo) están implementados y
  probados, aunque son inalcanzables mientras el kill switch permanezca apagado.
- Dependencias fijadas vía `pnpm-lock.yaml` (commiteado).

## Accesibilidad

HTML nativo antes que ARIA, foco visible, `aria-live` moderado para el estado de ejecución, errores
enlazados al campo (`aria-describedby` + `role="alert"`), panel de confirmación con foco gestionado
al aparecer, y `prefers-reduced-motion` respetado en todas las transiciones. Ver
[04-sistema-visual-y-accesibilidad.md](./04-sistema-visual-y-accesibilidad.md) para el detalle
completo y la lista de verificación manual (VoiceOver, zoom 200/400%, solo teclado).

## Límites honestos

- El "modelo simulado" es una tabla de decisiones determinista, no un LLM: selecciona la tool según
  el escenario elegido, no interpreta lenguaje natural libre. Es intencional — la promesa es
  reproducibilidad, no capacidad conversacional.
- Las heurísticas de prompt injection son coincidencia de patrones para una demo determinista, no un
  clasificador de producción; un despliegue real necesitaría además scopes de tool con privilegio
  mínimo, no solo detección de texto.
- No hay persistencia más allá de la sesión en memoria del navegador; recargar o pulsar "Borrar
  datos locales" la elimina.
- El adaptador a un proveedor real nunca se activa en este despliegue: no hay clave configurada y el
  kill switch está apagado por diseño, no por accidente.

## Pruebas

- **83 tests** unitarios/contrato/componente con Vitest (dominio, validadores, `ajv` de paridad,
  cliente del Web Worker, exportación, Worker de Cloudflare, componentes React).
- **3 escenarios E2E** con Playwright, sustituto documentado de las "5 pruebas observadas" (no hay
  usuarios humanos disponibles en este entorno de ejecución): camino feliz con confirmación y
  exportación, bloqueo de un intento de prompt injection, y edición de un argumento que cambia el
  resultado de "dentro del límite" a "por encima del límite".

## Despliegue

Cloudflare Worker con assets estáticos (`[assets]` en `wrangler.toml`) — no Cloudflare Pages: la
cuenta usada por este portafolio alcanzó su cupo de proyectos Pages, así que este proyecto sirve su
build estática desde el mismo Worker que aloja el adaptador opcional desactivado.

```bash
pnpm build
npx wrangler deploy
```

Desplegado como el Worker `ai-function-calling-sandbox` en
`https://ai-function-calling-sandbox.alexcuesta-dev.workers.dev`. Smoke test tras el despliegue:
`/` sirve la app (200, `<title>AI Function-Calling Sandbox</title>`), `/health` reporta
`{"ok":true,"killSwitch":"off"}`, `/api/ai-function-calling-sandbox/runs` responde
`DEPENDENCY_UNAVAILABLE` sin tocar ningún proveedor real, y las cabeceras de `public/_headers`
(CSP, `X-Frame-Options`, etc.) llegan intactas.

## Decisiones

Registro completo en [15-registro-decisiones.md](./15-registro-decisiones.md); caso de estudio en
[13-presentacion-portafolio.md](./13-presentacion-portafolio.md).

## Especificación completa

1. [00-resumen-ejecutivo.md](./00-resumen-ejecutivo.md)
2. [01-investigacion-mercado.md](./01-investigacion-mercado.md)
3. [02-prd.md](./02-prd.md)
4. [03-ux-flujos-y-contenido.md](./03-ux-flujos-y-contenido.md)
5. [04-sistema-visual-y-accesibilidad.md](./04-sistema-visual-y-accesibilidad.md)
6. [05-arquitectura-tecnica.md](./05-arquitectura-tecnica.md)
7. [06-modelo-datos.md](./06-modelo-datos.md)
8. [07-contratos-interfaces.md](./07-contratos-interfaces.md)
9. [08-seguridad-privacidad.md](./08-seguridad-privacidad.md)
10. [09-plan-implementacion.md](./09-plan-implementacion.md)
11. [10-estrategia-pruebas.md](./10-estrategia-pruebas.md)
12. [11-despliegue-operacion.md](./11-despliegue-operacion.md)
13. [12-plan-lanzamiento.md](./12-plan-lanzamiento.md)
14. [13-presentacion-portafolio.md](./13-presentacion-portafolio.md)
15. [14-trazabilidad.md](./14-trazabilidad.md)
16. [15-registro-decisiones.md](./15-registro-decisiones.md)
17. [16-plan-maestro.md](./16-plan-maestro.md)

Los contratos se encuentran en [contracts/](./contracts/).
