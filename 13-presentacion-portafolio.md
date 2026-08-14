<!-- generated-by: $proyecto-portafolio; date: 2026-08-14 -->

# 13 · Presentación de portafolio

**Proyecto:** AI Function-Calling Sandbox  
**Decisión:** GO  
**Versión del paquete:** 0.1 · 2026-08-14

## Titular

**AI Function-Calling Sandbox: Demuestra function calling seguro sin depender de tokens ni de un modelo disponible.**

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
