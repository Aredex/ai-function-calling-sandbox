<!-- generated-by: $proyecto-portafolio; date: 2026-08-14 -->

# 13 · Presentación de portafolio

**Proyecto:** AI Function-Calling Sandbox  
**Decisión:** GO  
**Versión del paquete:** 0.1 · 2026-08-14

## Titular

**AI Function-Calling Sandbox: Demuestra function calling seguro sin depender de tokens ni de un modelo disponible.**

## Estado de producción (post-implementación)

- **Demo real:** https://ai-function-calling-sandbox.alexcuesta-dev.workers.dev — Cloudflare Worker
  con assets estáticos (no Cloudflare Pages: la cuenta del portafolio alcanzó su cupo de proyectos
  Pages en este momento del rollout). `https://ai-function-calling-sandbox.alexcuesta.dev` quedará
  activo cuando el orquestador central adjunte el dominio a este Worker.
- **Repositorio:** https://github.com/Aredex/ai-function-calling-sandbox, tag `v1.0.0`.
- **CI:** GitHub Actions (`quality` + `e2e`) en verde antes de cada despliegue manual — build,
  lint, typecheck, 83 tests unitarios/contrato/componente y 3 escenarios Playwright.
- **Sustituto de las "5 pruebas observadas":** no hay usuarios humanos disponibles en este entorno
  de ejecución. En su lugar, `e2e/happy-path.spec.ts` recorre, en un Chromium real y contra el motor
  determinista real (sin mocks de red), tres casos:
  1. Camino feliz de 30/90 s: seleccionar el escenario precargado, ejecutar, ver el panel de
     **confirmación explícita** para una tool con efecto sensible, confirmar, ver el resultado
     completado con sus hallazgos, y exportar la evidencia como JSON descargable.
  2. Caso adversarial: un intento de inyección de instrucciones (`adversarial`) se bloquea **antes**
     de llegar al paso de confirmación — nunca se ejecuta, nunca se pide permiso para ejecutarlo.
  3. Caso límite: editar el argumento `amountUsd` de una transferencia que estaba exactamente en el
     límite del sandbox para llevarla por encima de él, y comprobar que el resultado cambia de
     "requiere confirmación" a "fallido por límite excedido" sin pedir nunca confirmación.
     Resultado real medido: **3/3 escenarios pasan** en CI (`gh run watch`, run verde) y en ejecución
     local. Esto es evidencia automática y reproducible, no una sustitución honesta de observar
     usuarios reales — eso queda pendiente y no se afirma en ningún otro documento de este paquete.
- **Desviaciones del plan original documentadas:**
  - Se desplegó como Cloudflare Worker + `[assets]` en vez de Cloudflare Pages, por cupo de cuenta
    (instrucción explícita del orquestador del portafolio, no una decisión de producto).
  - El adaptador serverless opcional se implementó como parte del mismo Worker (enrutamiento
    interno) en vez de un Worker independiente, ya que ambos comparten despliegue de todos modos
    bajo el nuevo método; su lógica (kill switch, rate limit, límite de cuerpo) es la misma que
    describe `08-seguridad-privacidad.md`.
  - No se usa D1: este proyecto no persiste ninguna ejecución server-side (el adaptador real nunca
    llega a ejecutarse), así que no había datos que requirieran una base de datos.

## Caso de estudio

1. Problema: una tool puede recibir argumentos inválidos, solicitar permisos excesivos o ejecutar efectos sin confirmación.
2. Restricción: demostrarlo sin VPS, datos privados ni dependencia permanente.
3. Decisión: La experiencia principal funciona en el navegador. Una función serverless opcional habilita la integración real, protegida por límites de gasto, mientras fixtures grabados mantienen la demo disponible.
4. Prueba: acción pública, fixtures adversariales, contratos y suite reproducible.
5. Resultado: publicar solo métricas obtenidas después de pruebas reales.

## Guion de demo (60–90 s)

- **0–10 s:** “Este proyecto hace visible un fallo que normalmente aparece tarde.”
- **10–30 s:** ejecutar fixture: ejecutar escenarios deterministas y observar selección, validación, autorización y resultado.
- **30–55 s:** abrir una decisión, su evidencia y corrección.
- **55–75 s:** cambiar un parámetro y demostrar resultado distinto.
- **75–90 s:** mostrar contratos, pruebas y arquitectura sin VPS.

## Capturas

1. Workbench antes de ejecutar.
2. Resultado con evidencia abierta.
3. Caso adversarial o comparación.
4. Diagrama de arquitectura.
5. Test/contrato que prueba la promesa central.

## README público

Problema, demo, inicio local, arquitectura, fixtures, comandos, seguridad, accesibilidad, límites honestos y decisiones. Evitar badges sin valor y listas de tecnologías sin explicar decisiones.

## Textos reutilizables

### Malt

“Diseñé AI Function-Calling Sandbox, una demo interactiva para una tool puede recibir argumentos inválidos, solicitar permisos excesivos o ejecutar efectos sin confirmación. Incluye React, TypeScript, JSON Schema, escenarios reproducibles y despliegue sin servidor dedicado.”

### Upwork

“Tengo una muestra pública relacionada: AI Function-Calling Sandbox. Permite ejecutar escenarios deterministas y observar selección, validación, autorización y resultado e incluye contratos, casos adversariales y pruebas. Puedo compartir el enlace y explicar qué parte se adapta a su alcance.”

### LinkedIn

“Convertí un problema difícil de enseñar —una tool puede recibir argumentos inválidos, solicitar permisos excesivos o ejecutar efectos sin confirmación— en una demo que se puede probar en menos de 90 segundos. Próximamente publicaré decisiones, fallos encontrados y evidencia reproducible; no métricas inventadas.”
