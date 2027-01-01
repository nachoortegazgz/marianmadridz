# AI-CONTEXT — entrada operativa

**Proyecto:** Marian Madrid · Wix Editor clásico · Velo · JavaScript SDK V2.  
**Repositorio:** `nachoortegazgz/marianmadridz` · **estado vivo:** [STATE-NOW](STATE-NOW.md).

## Carga mínima obligatoria

Leer en este orden y solo ampliar contexto cuando la tarea lo requiera:

1. [REALITY](../REALITY.md) — observación técnica fechada; revalidar datos volátiles.
2. [FAILURES](../FAILURES.md) — fallos y bloqueos conocidos; reproducir antes de corregir.
3. [DELETED](../DELETED.md) — retiradas ya realizadas; no restaurar código obsoleto.
4. [STATE-NOW](STATE-NOW.md) — único estado operativo vigente.
5. [Backend](../src/backend/README.md) y módulos consumidores del cambio.
6. [SETUP](../SETUP.md) — comandos reproducibles y entorno local.

[CHAT-HANDOFF](CHAT-HANDOFF.md) sirve solo para reentrada. Abrir el contrato de dominio y los tests relacionados únicamente para el trabajo activo. No cargar por defecto dossiers, auditorías, archivos históricos, planes, checklists ni documentos de gobernanza; no leer `AGENTE.md` salvo petición explícita del propietario.

## Fuentes y evidencia

- Los chats son fuentes candidatas para recuperar decisiones y autorizaciones, no estado técnico por sí solos. Extraer la instrucción explícita más reciente del propietario; fechar y contrastar decisiones anteriores.
- GitHub acredita código versionado solo para el SHA inspeccionado. Consultar rama, PR, issues y checks en vivo antes de actuar.
- Documentación oficial Wix/Microsoft gobierna contratos de plataforma. Lecturas de tenant acreditan únicamente los campos consultados.
- Separar código, tests offline, CI, Runtime, E2E, read-back, conciliación y despliegue. No elevar un PASS de una capa a otra.
- Antes de modificar comportamiento, reproducir u observar el caso en el entorno autorizado. Si no puede reproducirse, no inventar un fix.

## Límites operativos

- No publicar ni desplegar Wix desde el agente; los cambios del Editor requieren intervención en Wix Editor.
- No usar Wix Test Site `?rc=test-site` como sandbox CMS: comparte colecciones con LIVE/Published. No hacer writes o deletes de datos compartidos.
- No usar el secreto `WIX_TPV_STORAGE_STATE_JSON` fuera del workflow autorizado; no registrar secretos, tokens ni PII.
- AEAT permanece aislada: no modificar `src/backend/aeat*.js`, `services/aeat_validator/`, remisiones ni comunicaciones; `AEAT_TPV_FISCAL_WRITES_ENABLED=false` en MVP, `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false` y `PRODUCTION_APPROVED=false`.
- SharePoint: destino canónico `MarianMadrid_RegistroFiscal`. El propietario autoriza la sincronización general. PR #2374 está integrada en `main`; el latch global fue eliminado. No reintroducir `SHAREPOINT_SYNC_CONFIG.ENABLED` ni `SHAREPOINT_SYNC_DISABLED`. La ejecución en Runtime depende de los secretos Graph y permisos efectivos; los fallos de configuración deben quedar acotados al dominio y no filtrar secretos/PII. `dryRun` es solo lectura. `EXECUTION_TRACES_SYNC_ENABLED=false` mantiene cerrado el dominio `executionTraces`. El canario sintético app-only es un flujo separado y no sustituye la sincronización general.
- No crear colecciones, carpetas, esquemas, writers o fuentes de verdad de QA paralelos. Usar mecanismos existentes y marcador explícito `PRUEBA-AAAAMMDD-XXXXXXX` para nuevos registros sintéticos.
- No modificar permisos, secretos, automatizaciones, jobs, cron, pagos, notificaciones ni datos operativos compartidos sin autorización específica y evidencia de seguridad.
- Revalidación Wix 2027-01-01: `CajaActual` figura `environment=OPERATIVO`, 300 EUR, OPEN y sin `PRUEBA`; no resetear ni usar para E2E. `TransaccionesTPV`/`CitasF2` existentes carecen de marcador PRUEBA reconocible. Editor Preview comparte el CMS LIVE.

## Resultado de cada intervención

Informar estado actual, cambio concreto (archivos/diff), test ejecutado y salida literal, siguiente paso y criterio de éxito. Distinguir avance de implementación y aceptación Runtime. No llamar completado a un cambio sin prueba. Si una dependencia externa no es accesible, cerrar las tareas independientes y registrar el bloqueo exacto.

## Mapa de dominio

- Reservas: [matriz E2E](E2E-RESERVAS-MATRIZ.md) y backend `booking/`.
- TPV/caja: [flujo TPV](TPV-UNIFIED-FLOW.md) y `src/backend/tpv/`.
- Wix/Velo: [contrato de desarrollo](WIX-DEVELOPMENT-CONTRACT.md).
- QA/CMS: [política QA](QA-TESTING-POLICY.md).
- Integraciones: [estado M365/SharePoint](integraciones/README.md).
- Release: [RELEASE-READINESS](RELEASE-READINESS.md); el valor vigente está en [STATE-NOW](STATE-NOW.md).
