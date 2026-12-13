# Capa 2 — auditoría y endurecimiento del writer RAW

Fecha: 2026-12-13  
Base revisada: `main` en `e3f803e854b04cb7be43c8752b36c35b6aa123d8`  
Rama: `fix/layer2-raw-evidence-hardening`

## Cambios implementados

### P-A — colisión de nombres de evidencia
- `src/backend/exports/rawSourceWriterCore.js:51`: cada filename incorpora siempre SHA-256 de `eventKey`; el prefijo saneado se limita a 110 caracteres y el resultado queda en 180 caracteres como máximo.
- `src/backend/tests/rawSourceWriter.test.mjs:223`: regresión con `same/name` y `same?name`; ambos comparten prefijo saneado, pero se guardan bajo dos claves distintas en un Map. Las expectativas de nombres cortos/revisiones ahora exigen el sufijo hash.
- El envelope conserva el eventId fuente sin saneo.

### P-B — consumidores y recuperación
- La búsqueda de referencias a `writeRawSourceEvent(` y `writeRawSourceEventCore` en el código no encontró consumidores de dominio/producción: el core solo es invocado por el wrapper público `src/backend/exports/rawSourceWriter.js` y por sus tests. Por tanto, no existe un consumidor actual que interprete `NOT_QUEUED` o `QUEUED_OFFLINE` como éxito.
- El wrapper mantiene `EXTERNAL_INTEGRATION_READ_ONLY` antes de reservar o transportar.
- Existe recuperación de pendientes: `src/backend/exports/rawSourceOutbox.js:44-81` pagina `RAW_SOURCE_EVENT/PENDING/synthetic-qa` y excluye eventos con recibo válido; `rawSourceRecovery.js:31-112` recorre páginas y reintenta. No se activa ni programa ningún cron desde esta PR. La disponibilidad Runtime del barredor no está acreditada.

### P-C — integridad del read-back
- `src/backend/exports/sharePointGraph.js:60,382-392`: el checksum SHA-256 se calcula sobre el texto leído de Graph y se compara con `artifact.contentChecksum` antes de devolver `readBackVerified: true`.
- La comparación se aisló en `verifyRawSourceReadBackChecksum` para permitir una prueba offline directa.
- `src/backend/tests/sharePointGraph.offline.integration.test.mjs:98`: bytes/texto divergente debe producir `RAW_GRAPH_CHECKSUM_MISMATCH`.

### P-D — serialización
- `src/backend/rawSource/rawEnvelope.js:77-110`: serializador canónico UTF-8 (cadena JS entregada a hash y transporte), sin BOM ni newline final; orden lexicográfico de claves en todos los objetos; orden de arrays preservado; números finitos con formato `JSON.stringify`; strings escapados por JSON; valores no soportados/ciclos/huecos de arrays rechazados.
- `rawSourceWriterCore.js` calcula `contentChecksum` sobre esos bytes canónicos.
- `src/backend/tests/rawSourceEnvelope.contract.test.mjs:34`: dos productores con distinto orden de inserción producen bytes iguales y round-trip JSON equivalente.
- **Secuencia/hash previo de cadena no implementados**: el outbox actual solo garantiza unicidad por eventKey mediante _id determinista y un recibo separado. No existe en este contrato un asignador de secuencia global ni una transacción multi-documento que permita reservar secuencia + evento + hash previo atómicamente. No se inventa una secuencia por timestamp ni una cadena concurrente no fiable. Este subpunto queda abierto y no debe declararse resuelto.

### P-E — entrega confirmada y recibo fallido
- `rawSourceWriterCore.js:92-110`: cuando Graph confirma itemId y read-back, pero `markDelivered` falla, el writer devuelve `DELIVERED_RECEIPT_UNCONFIRMED`, `deliveryVerified: true` y código estable `RAW_OUTBOX_DELIVERY_RECEIPT_UNCONFIRMED`, conservando además `causeCode`. No lo confunde con fallo de transporte/no encolado.
- `rawSourceRecovery.js:103-112`: la recuperación expone también `deliveryVerified: true` y la causa del fallo del recibo.
- Tests añadidos en `rawSourceWriter.test.mjs` y `rawSourceRecovery.test.mjs`: simulan fallo CMS después de entrega verificada.

## Verificaciones de contexto

- `src/backend/tests/run-layer2.mjs:8-44` declara 33 suites, incluyendo writer, outbox, recovery y Graph.
- `src/backend/internalConfig.js:265` mantiene `EXTERNAL_INTEGRATION_READ_ONLY = true`.
- `src/backend/exports/sharePointGraph.js` ya no contiene `RAW_QA_SITE_ID` ni `RAW_QA_DRIVE_ID`; RAW consume `SECRETS.GRAPH_SITE_ID/GRAPH_DRIVE_ID` y `RAW_QA_LIBRARY_NAME = TARGET_LIBRARY_NAME`. Esto corrige la afirmación histórica de la sección de transporte RAW en `STATE-NOW.md`, pero no demuestra que los secretos Runtime apunten al sitio canónico; ese destino no se ha leído en esta revisión.
- No se conectan productores, no se activa cron/webhook/flag/writer, no se realizan escrituras de negocio ni operaciones externas.
- No se elimina ningún ledger, cierre ni histórico.

## Validación pendiente

CI pre-merge PASS sobre `24c40d52f2018be3a0d4f0b61d5d171e62d9001b`: Layer 1 53 suites/683 PASS; Layer 2 33 suites/424 PASS; suite offline completa 153 suites/1424 PASS; Wix Cart/Transactions/TPV SDK, ESLint, Gitleaks y Documentation quality SUCCESS. npm audit SKIPPED por configuración pull_request. PR #1308 fusionada por squash en `61f545893738b18588b057e5fb789ff455537398`. CI post-merge se inició en `main`.

Este CI offline no acredita Wix Runtime, tenant, ACL, aceptación fiscal ni el funcionamiento de un cron real.
