# Auditoría de avance: reservas Preview + provisión CMS AEAT

**Fecha:** 2026-12-12  
**Base Git:** `main` en `43da1ff40a73b70cd0400630b3c4479d43ab3464`.  
**Sitio Wix:** `188bed94-177c-4bc9-a9f0-35080d874f3e` (Marian Madrid; cuenta vinculada `nach`).  
**Alcance:** Playwright read-only, creación de estructura CMS vacía AEAT, permisos e índices.  
**Resultado global:** avance parcial; **NO-GO** para E2E autenticado, sincronización Velo y certificación global.

## 1. Reservas: recorrido Playwright read-only

- Localizado el workflow manual `.github/workflows/wix-booking-preview-readonly-runtime.yml`.
- El workflow ejecuta `scripts/wix-booking-preview-readonly-e2e.mjs`, descubre hasta 30 páginas internas del Preview y clasifica slots simples/duales mediante `.slot-phase2`.
- El runner solo navega, inspecciona el calendario, selecciona días para cargar disponibilidad y observa peticiones POST a `/bookings-service/v2/bookings`; no pulsa confirmación ni envía formulario.
- Sus guardas exigen HTTPS, host `www.marianmadrid.es`, marcador `rc=test-site`, rutas distintas para simple/dual y cero solicitudes de creación.
- **No ejecutado en esta intervención:** el conector GitHub disponible permite lectura de Actions y repositorio, pero no ofrece acción de `workflow_dispatch`. No se ha fabricado un resultado ni se han inferido slugs/rutas. Por tanto no hay rutas reales observadas ni artefacto Playwright.
- Workflow de escritura `.github/workflows/wix-booking-preview-runtime.yml`: requiere confirmación explícita de escritura sintética y de aislamiento de notificaciones, además del secreto `WIX_BOOKING_MEMBER_STORAGE_STATE_JSON`. No se despachó y no se creó ninguna reserva.
- Próximo paso: despachar el workflow read-only desde GitHub Actions con URL exacta del Preview Editor; descargar el artefacto y trasladar las rutas exactas al plan autenticado. No habilitar el workflow sandbox-write hasta verificar aislamiento de notificaciones y aprobar expresamente los registros sintéticos.

## 2. CMS AEAT: estructura creada

Se crearon las dos colecciones vacías en Wix CMS del sitio indicado:

| Colección | Campos devueltos por Wix | Permisos de colección | Data Permissions |
|---|---:|---|---|
| `AeatFiscalLedger` | 20 | ADMIN en read/insert/update/remove | PRIVILEGED en read/insert/update/remove |
| `AeatFiscalOutbox` | 29 | ADMIN en read/insert/update/remove | PRIVILEGED en read/insert/update/remove |

- No se insertaron items, registros fiscales ni configuración.
- No se creó `MapaStaff.CONFIG_SISTEMA_FISCAL`.
- No se activó `AEAT_TPV_FISCAL_WRITES_ENABLED`; permanece `false`.
- No se ejecutó writer de TPV, writer legacy de reservas, signer, gateway, worker, cron ni remisión AEAT.
- Los permisos se ajustaron a `PRIVILEGED` tras detectar que el endpoint de Data Permissions devolvía inicialmente `CMS_EDITOR`, aunque la definición de colección mostraba ADMIN. La relectura posterior confirmó `PRIVILEGED` en las cuatro acciones para ambas colecciones.
- Los permisos ADMIN en la definición de colección y PRIVILEGED en Data Permissions son observaciones de endpoints distintos; no se extrapola a identidades efectivas no probadas (visitor/member/app principal).

## 3. Índices: límites reales de Wix y estado

El esquema de capacidades devuelto por Wix establece por colección: **3 índices regulares, 1 único, 4 totales**. El índice único admite un solo campo. El intento inicial de crear un segundo índice único en Ledger fue rechazado por `WDE0141: Index quota exceeded`; no se borró ningún índice del sistema ni se debilitó la unicidad.

Índices solicitados:

| Colección | Índice | Tipo | Estado observado |
|---|---|---|---|
| Ledger | `uq_aeat_ledger_transaction` (`transactionId`) | único | ACTIVE |
| Ledger | `ix_aeat_ledger_sequence` (`sequenceNumber`) | regular | ACTIVE |
| Ledger | `ix_aeat_ledger_record_id` (`ledgerRecordId`) | regular | ACTIVE |
| Outbox | `uq_aeat_outbox_ledger_id` (`ledgerRecordId`) | único | ACTIVE |
| Outbox | `ix_aeat_outbox_transaction_series` (`transactionId`, `numSerie`) | regular compuesto | ACTIVE |
| Outbox | `ix_aeat_outbox_delivery_consultation` (`deliveryStatus`, `consultationStatus`) | regular compuesto | ACTIVE |

**Read-back posterior 2026-12-12:** los seis índices personalizados alcanzaron `ACTIVE`. La secuencia de Ledger mantiene además su lock de backend; no se pudo crear un segundo índice único para `sequenceNumber` debido al límite oficial de Wix. El control de unicidad de secuencia queda apoyado en lock + validación de secuencia; debe incluirse en la certificación de concurrencia.

## 4. Pendientes y bloqueos

1. **Completado en Wix:** seis índices `ACTIVE` confirmados por GET posterior.
2. Verificar el esquema físico completo, hooks Velo desplegados, permisos efectivos por identidad y ausencia de acceso desde frontend.
3. Probar en Preview/Sandbox aislado con fixtures sintéticos: append-only, idempotencia, concurrencia, fallo parcial ledger/outbox, retry y read-back. No escribir en LIVE.
4. Formalizar el contrato fiscal con XSD/algoritmos/firma vigentes y completar mapeo de todos los flujos fuente; esta provisión CMS no certifica el esquema AEAT.
5. Ejecutar el workflow de reservas read-only y conservar evidencia real de las rutas simples/duales.
6. Preparar autenticación Playwright de solo lectura con storage state privado; nunca incluir el JSON de sesión en el repo/chat.
7. No ejecutar el workflow de reservas `sandbox-write` ni TPV write hasta autorización separada y verificación real de notificaciones/automatizaciones aisladas.
8. Sincronizar el SHA de GitHub con Wix Velo Draft mediante Wix Git Integration/Local Editor y acreditar SHA de ida/vuelta. No publicar.
9. Certificar cron/jobs, webhooks, Graph/SharePoint, permisos y rutas legacy antes de declarar aislamiento global.

## 5. Seguridad y resultado

- Entorno CMS: las colecciones se han creado a nivel del siteId indicado. No se ha demostrado que la API de estructura haya escrito en una capa CMS Sandbox separada de Live. Confirmar en Wix el alcance Sandbox/Live antes de insertar cualquier dato; no inferir aislamiento solo por `rc=test-site`.
- Cero escrituras de items en CMS; sí se crearon definiciones de colecciones, permisos e índices.
- Cero operaciones de reservas, TPV, caja, pagos, cierres, notificaciones, Graph/SharePoint o AEAT.
- No se cambió ningún secreto ni certificado.
- No se publicó ni sincronizó código Velo.
- **Estado: CMS AEAT estructural parcialmente provisionado; reservas Runtime no ejecutadas; Playwright autenticado pendiente; Velo sync pendiente; certificación global NO-GO.**

## Fuentes

- Wix Data Collections: https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/data-collections/create-data-collection
- Wix Data Permissions: https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/data-permissions/update-permissions
- Wix Indexes: https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/indexes/create-index
- Workflow read-only reservas: `.github/workflows/wix-booking-preview-readonly-runtime.yml`
- Workflow reservas autenticadas sandbox-write: `.github/workflows/wix-booking-preview-runtime.yml`
- Contrato CMS AEAT: `docs/integraciones/AEAT-CMS-COLLECTIONS-PROVISIONING.md`
- Matriz E2E: `docs/E2E-RESERVAS-MATRIZ.md`
