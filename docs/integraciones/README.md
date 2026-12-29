# Integraciones — alcance y vigencia

**Revisión:** 2026-12-29.  
**Estado de aceptación:** NO VERIFICADO EN WIX RUNTIME / SHAREPOINT.

> **Advertencia operativa — PR #2223:** por instrucción expresa del propietario se eliminó el gate global `SHAREPOINT_SYNC_CONFIG.ENABLED` y el guard `SHAREPOINT_SYNC_DISABLED`. El cron `syncSharePointRegistryJob` está programado en el minuto 9 de cada hora y llama a `runSharePointSync()` sin argumentos; el runner usa `dryRun=false` y los dominios por defecto `bookings`, `orders`, `payments`, `refunds`, `tpv`, `cash`, `closures`, `invoices` e `inventory`. **No está deshabilitado ni es no-op. Si este código se publica, puede intentar escrituras Graph.** No hay evidencia de ejecución Runtime, identidad app-only, grant `Sites.Selected`, ACL efectiva, upload/read-back SHA-256 ni conciliación E2E. No afirmar que está apagado; tampoco afirmar que está validado o desplegado.

## Fuentes de autoridad

1. [STATE-NOW](../STATE-NOW.md): estado, cron y riesgo operativo observado en código.
2. [PROJECT-DIRECTIVES](../PROJECT-DIRECTIVES.md): alcance, decisiones y autorizaciones.
3. [Auditoría de retirada del gate global — PR #2223](../audits/2026-12-29-sharepoint-global-gate-removal.md): cambio vigente en main.
4. [Auditoría writer default-off](../audits/2026-12-29-sharepoint-writer-default-off.md): decisión histórica, explícitamente supersedida por PR #2223.
5. [Verificación de capa externa](../audits/2026-12-29-sharepoint-external-layer-verification.md): snapshot anterior, supersedido en el punto del gate.

## Hechos de código comprobados

- `src/backend/jobs.config`: `syncSharePointRegistryJob` tiene `cronExpression: "9 * * * *"`.
- `src/backend/crons.js`: `syncSharePointRegistryJob()` ejecuta `return runSharePointSync()`.
- `src/backend/exports/sharePointSync.js`: `dryRun=false` y `DEFAULT_DOMAINS` incluye bookings, orders, payments, refunds, tpv, cash, closures, invoices e inventory.
- `SHAREPOINT_SYNC_CONFIG` conserva límites operativos (tiempo, lote, lock, overlap y safety lag), pero no tiene propiedad `ENABLED`.
- `EXECUTION_TRACES_SYNC_ENABLED=false` conserva un gate específico para el dominio `executionTraces`; no bloquea los demás dominios por defecto.
- PR #2223 está integrada en main. No se ejecutó el cron ni el runner en Wix Runtime en esa intervención; la capacidad en código no demuestra publicación, permisos Graph ni transferencia efectiva.

## Documentos conservados como referencia

| Documento | Estado / uso |
|---|---|
| [Dossier de ejecución M365 Default](DOSSIER-EJECUCION-M365-DEFAULT-2026-12-13.md) | Snapshot histórico; no ejecutar comandos ni usar identidades/ACL como autorización actual. |
| [Runbook operativo Wix + M365](../OPERATOR-RUNBOOK-PHASE1-WIX-M365.md) | Referencia histórica; no ejecutar provisión ni pasos PowerShell. |
| [Arquitectura Wix → M365](../architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md) | Diseño histórico; su estado de gate está supersedido por PR #2223. |
| [Dossier Capa Externa](../architecture/CAPA-EXTERNA-DOSSIER-CONSOLIDADO-2026-12-28.md) | Diseño histórico; runner/cron deben leerse según el código actual, no su snapshot. |
| [Mapa de ocho raíces RAW](../architecture/RAW-SOURCE-EIGHT-ROOT-MAP.md) | Mapa de referencia; no autoriza crear carpetas ni particiones. |
| [Backlog External Registry](../architecture/EXTERNAL-REGISTRY-PENDING-TASKS-2026-12-22.md) | Backlog histórico; no ejecutar tareas Fase 2/3 por inferencia. |
| [Diseño de flujos Power Automate](../architecture/POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md) | Diseño de referencia; no autoriza crear/activar flujos. |
| [Arquitectura SharePoint](../architecture/SHAREPOINT-REAL-ARCHITECTURE.md) | Referencia técnica; no autoriza provisión ni cambios ACL. |
| [M365 RAW backlog](../workstreams/M365-RAW-BACKLOG.md) | Backlog histórico; requiere nueva decisión de alcance. |
| [SharePoint RAW QA provisioning](../operations/SHAREPOINT-RAW-QA-PROVISIONING.md) | Retirado; no reconstruir Outbox ni circuito RAW. |

## Restricciones de ejecución

- No ejecutar manualmente `runSharePointSync`, el cron ni WebMethods de provisión/preflight sin autorización específica para esa ejecución.
- No publicar/desplegar el código con el cron activo hasta resolver aceptación de finalidad, identidad app-only, `Sites.Selected`, ACL efectiva, canary, upload/read-back y conciliación.
- No modificar ACL, Entra ID, secretos, permisos app-only, conexiones ni bibliotecas sin autorización específica.
- No crear ni activar flujos Power Automate por inferencia.
- No hacer uploads, read-back ni reset de datos compartidos como pruebas no aisladas.
- No reconstruir `RawSourceOutbox`, dispatch, recovery, parity ni un segundo writer.
- No reintroducir el gate global retirado por PR #2223 sin instrucción expresa del propietario.
- Las auditorías históricas no autorizan acciones; prevalecen STATE-NOW y PROJECT-DIRECTIVES.

La presencia del runner y del cron en código no equivale a Runtime, permisos, despliegue, aceptación comercial ni conciliación. RELEASE permanece NO-GO hasta completar las evidencias y la decisión de despliegue.
