# Política de pruebas y persistencia QA — Marian Madrid

**Vigencia:** 2026-12-11 · **Autoridad:** instrucciones vigentes del propietario.  
**Estado único:** [STATE-NOW](STATE-NOW.md) · **Runbook Preview:** [PREVIEW-SANDBOX-AUTHENTICATED-TPV](PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md).

## 1. Clasificación y lógica única

- Todo dato operativo del proyecto es QA/sintético conforme a la designación del propietario.
- La fecha nunca clasifica datos. No usar año, fecha de operación, timestamp, dominio, Published, entorno ni flags del cliente para decidir si un registro es QA o real.
- Los registros sintéticos usan marcadores explícitos `PRUEBA-` o `QA-`. La fecha incluida en el marcador aporta unicidad/trazabilidad; no es una frontera temporal.
- Pruebas y operativa comparten la misma lógica de dominio. No crear ramas que alteren validaciones, permisos, estados, persistencia, idempotencia o auditoría.
- Fixtures/adaptadores sustituyen dependencias externas no disponibles o efectos irreversibles, nunca el resultado de la lógica que se prueba.
- No usar datos de clientas reales ni identidades alternativas para suplir la identidad QA autorizada.

## 2. Capas de prueba

### CI/offline
Unitarias, contratos, integración simulada, lint y análisis estático. Cubrir errores, reintentos, concurrencia, idempotencia, recuperación y ausencia de escrituras indebidas. La falta de PSP, hardware, SharePoint write o credenciales AEAT no debe bloquear la lógica offline; sustituir solo la dependencia externa.

### Smoke público LIVE
Solo navegación HTTPS anónima/read-only. No login, cookies, storage state, formularios, reservas, pagos, ventas, cancelaciones, escrituras CMS, notificaciones ni acciones destructivas. Verifica disponibilidad pública, no identidad, backend autenticado, persistencia ni conciliación.

### Wix Editor Preview — TPV autenticado read-only
- Workflow: `.github/workflows/wix-preview-sandbox-tpv.yml`, manual mediante `workflow_dispatch`.
- Destino: `WIX_TPV_TARGET=preview`.
- URL permitida: `https://www.marianmadrid.es/tpv?rc=test-site`; el validador rechaza rutas, hosts o parámetros distintos.
- Datos: Wix Preview Sandbox, según configuración confirmada por el propietario.
- Autenticación: secreto privado `WIX_TPV_STORAGE_STATE_JSON`; nunca versionar ni imprimir el storage state.
- Modo del workflow: `WIX_TPV_E2E_MODE=read-only`. No abre caja, registra ventas, cobra, reembolsa ni genera Ticket X/Z. El workflow elimina el archivo temporal de sesión y conserva un informe anonimizado de retención limitada.
- El workflow no se ejecuta en eventos `pull_request`; requiere lanzamiento manual.

### Escrituras E2E
El workflow anterior no habilita escrituras. Los modos de escritura del runner local deben limitarse a Preview y solo tras autorización expresa, confirmación de datos sintéticos, guardas reales de automatizaciones/notificaciones/AEAT y aislamiento del PSP. Los flags no prueban por sí mismos que esas condiciones se hayan cumplido. No ejecutar escrituras contra LIVE.

## 3. Persistencia y seguridad

- Toda escritura pasa por DAL, hooks y writers canónicos; no saltarse contratos mediante REST/CMS directo.
- No asumir transacciones multi-documento de Wix Data. Usar idempotencia, locks con liberación en error, outbox/compensación y read-back.
- Los ledgers, movimientos contabilizados y cierres finalizados son append-only. Rectificar mediante nuevos eventos; no borrar ni reescribir históricos.
- No imprimir secretos, tokens, PII ni payloads sensibles en logs, fixtures, documentación, capturas o artefactos.
- No reutilizar sesiones, singleton o fixtures de otro `testRunId` sin reconciliación.

## 4. Evidencia y etiquetado

- `[Verificado en código]`: SHA y archivos inspeccionados.
- `[Ejecutado en CI/offline]`: run, SHA, pruebas y salida.
- `[Ejecutado en web pública]`: navegación HTTPS read-only.
- `[Ejecutado en Wix Runtime]`: ejecución real autenticada, request/response y read-back.
- `[No comprobado]`: evidencia insuficiente.

Un test offline no acredita Runtime. El smoke público no acredita persistencia. El workflow configurado no se considera ejecutado por existir. Ninguna de estas capas acredita conformidad fiscal ni GO comercial.


## Rectificación del plan E2E de capa externa — 2026-12-13

- **No usar Wix Editor Preview como E2E de la capa externa.** Los harnesses Playwright Preview legacy fueron retirados en PR #1023 (merge `807ec6e1c03300aac3a8919714cb1e5879224d12`). Cualquier runbook Preview/TPV que permanezca es una prueba auxiliar read-only, no un E2E.
- El runtime de referencia para la capa externa es el sitio publicado `https://www.marianmadrid.es`. El workflow `.github/workflows/wix-published-site-runtime.yml` es actualmente un smoke anónimo read-only: no autentica, no escribe Wix, no obtiene token Graph y no prueba SharePoint.
- Un E2E completo publicado requiere un harness separado, autenticado, sintético, con guardas de efectos externos, Graph app-only en el sitio canónico, read-back y SHA-256. No existe evidencia de ejecución de ese E2E; mantener NO-GO.
- Los registros de desarrollo existentes pueden seguir siendo sintéticos y marcados en sus colecciones sandbox según configuración del propietario, pero esto no convierte Preview en el runtime de aceptación externa.
