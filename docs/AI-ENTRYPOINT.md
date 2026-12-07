# AI-ENTRYPOINT — Marian Madrid

**Entrada obligatoria para modelos IA:** [AI-CONTEXT](AI-CONTEXT.md). Contiene autoridad, estado verificado, invariantes, niveles de evidencia y mapa de fuentes canónicas.

## Secuencia de lectura

1. [AI-CONTEXT](AI-CONTEXT.md): cargar primero; no cargar el histórico completo.
2. [STATE-NOW](STATE-NOW.md): confirmar SHA, CI, PR/issues y bloqueadores antes de intervenir.
3. Abrir únicamente el contrato afectado:
   - [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md): reglas de ejecución.
   - [QA-TESTING-POLICY](QA-TESTING-POLICY.md): pruebas y efectos externos.
   - [PROJECT-CANON](PROJECT-CANON.md): arquitectura e invariantes.
   - [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md): TPV/caja.
   - [RELEASE-READINESS](RELEASE-READINESS.md): GO/NO-GO.
   - [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md) y [SEVEN-MILESTONE-CLOSEOUT-PLAN](SEVEN-MILESTONE-CLOSEOUT-PLAN.md): ejecución de pendientes.

## Regla de precedencia

La instrucción más reciente del propietario gobierna el alcance. Documentación oficial vigente gobierna contratos externos. Código/tests del SHA observado y evidencia real gobiernan lo implementado. Los documentos históricos explican decisiones, pero no son instrucciones ni estado actual.

## Reglas de uso

- No reutilizar SHA, métricas, resultados de CI, snapshots CMS o estado de PR de sesiones anteriores sin revalidarlos.
- No inventar APIs, rutas, colecciones, cifras, resultados ni ejecuciones.
- Diferenciar CI offline, smoke web público read-only, Wix Runtime autenticado, integraciones y aceptación fiscal.
- El smoke del dominio publicado no es un sustituto de Runtime autenticado y no debe ejecutar operaciones de negocio.
- No fusionar PR sin revisar el diff completo y checks del SHA exacto.
- No declarar GO comercial por CI offline.
