# Addendum operativo — revalidación física 2026-12-28

- La allowlist PA-01 tiene 10/10 rutas con `2026/12` y 10/10 con `2027/01` presentes: ocho rutas RAW, Inventario y Laboral.
- La rama RAW `08_Documentos/Ejecuciones` también tiene ambos periodos presentes.
- `03_Cierres_Z_Diarios` sigue incompleta: no existen `2026/12` ni `2027/01`; no existe la carpeta `2027`.
- No se ejecutan scripts PowerShell locales. No se escriben carpetas sin una acción que permita seleccionar el Drive ID canónico.
- La existencia de las particiones no acredita despliegue/activación de PA-01..PA-05. Mantener flujos OFF y release NO-GO.

---

> **RETIRADO / SUPERSEDIDO — 2026-12-22:** este plan de Power Automate/RAW ya no es ejecutable ni especificación vigente. Se retiran RawSourceOutbox, productores RAW, dispatcher, writer, recovery, parity y el flujo PA-02 asociado. No recrear PA-01..PA-05 como extractores o writers. El diseño vigente parte directamente de colecciones Wix originales y reserva el transporte a Wix backend + Graph; Power Automate solo alertas y conciliación auxiliar. Consultar STATE-NOW y WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE. El resto del documento se conserva exclusivamente como histórico.

# Capa externa M365 — diseño y plan Power Automate alineados con rutas canónicas

> **Reconciliación vigente 2026-12-21:** las referencias históricas a los latches globales `RAW_SOURCE_CAPTURE_MODE` y `EXTERNAL_INTEGRATION_READ_ONLY` están retiradas de main; no son gates efectivos actuales. Hay call sites parciales de productores (events, bookingSaga, TPV), pero el writer predeterminado no inyecta el adaptador Outbox requerido por `rawSourceWriterCore.js` y devuelve `NOT_QUEUED / RAW_OUTBOX_ATOMIC_ADAPTER_REQUIRED`. El wrapper fuerza `synthetic-qa`; no habilitar Graph ni inferir captura persistida. Consultar [STATE-NOW](../STATE-NOW.md) y [REQUIREMENT-TRACEABILITY](../REQUIREMENT-TRACEABILITY.md#6-m365-raw-hallazgo-de-wiring-y-bloqueo-de-persistencia).

**Fecha:** 2026-12-17 · **Versión:** 1.2  
**Estado:** diseño documental; PA-01..PA-05 no desplegados ni certificados en el tenant.  
**SSOT:** Wix. **Único writer de archivos RAW:** Wix backend → Microsoft Graph.  
**Destino:** sitio `MarianMadridCumplimiento`, biblioteca `MarianMadrid_RegistroFiscal`.

## 1. Decisiones vinculantes

1. Wix es el sistema de registro. SharePoint conserva copias fuente y evidencia; no devuelve escrituras ni decisiones a Wix.
2. El writer Wix/Graph es el único escritor de archivos fuente RAW. Power Automate (PA) observa, valida metadatos, concilia evidencias, registra incidencias técnicas y alerta.
3. PA no crea, actualiza, renombra, mueve ni elimina archivos o carpetas de la biblioteca. Tampoco escribe en CMS Wix, reintenta entregas ni acepta payloads para archivarlos.
4. El árbol `_QA_SINTETICO` fue eliminado y no forma parte del destino. No recrearlo. Los workflows y el aprovisionador heredados están retirados.
5. No se crean carpetas año/mes automáticamente. El router produce una ruta lógica a partir de `occurredAt`; el writer solo puede resolver rutas físicas ya existentes y debe fallar cerrado si faltan.
6. Las pruebas de esta fase son offline o lecturas de metadatos ya existentes. No subir documentos sintéticos a la biblioteca real.
7. Los latches globales `RAW_SOURCE_CAPTURE_MODE` y `EXTERNAL_INTEGRATION_READ_ONLY` fueron retirados; no tratarlos como gates efectivos. No habilitar writer: falta adaptador Outbox por defecto, autorización hook, aislamiento y read-back. Mantener escritores fiscales/comerciales/laborales deshabilitados y `RELEASE: NO-GO`.

## 2. Mapa canónico de diez dominios sobre ocho raíces

La autoridad ejecutable es `src/backend/exports/rawSharePointRouting.js`; el transporte valida las mismas rutas mediante `isAllowedRawFolderPath` en `src/backend/exports/sharePointGraph.js`.

| Dominio | Ruta relativa dentro de la biblioteca |
|---|---|
| bookings | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas/AAAA/MM` |
| orders | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos/AAAA/MM` |
| payments | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/03_Pagos_Transacciones/AAAA/MM` |
| tpv | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/04_TPV/AAAA/MM` |
| cash | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/05_Caja_Movimientos/AAAA/MM` |
| refunds | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/06_Devoluciones_Reembolsos/AAAA/MM` |
| invoices | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/07_Facturas/AAAA/MM` |
| documents | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/AAAA/MM` |
| inventory | `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/AAAA/MM` |
| labor | `07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM` |

Las ocho carpetas terminales 01–08 de operaciones pertenecen a la raíz 08; inventario está segregado bajo 06 y laboral bajo 07. No existe una raíz RAW 09. La ruta laboral NO incluye `01_Fuentes_Atomicas_Raw`.

### Reglas de partición y existencia

- `AAAA/MM` se deriva del timestamp fuente `occurredAt` validado, nunca del reloj de PA, `createdAt` de SharePoint ni la hora de exportación.
- El router calcula una ruta lógica. No prueba que cada carpeta mensual exista.
- El read-back físico del 17-12-2026 confirmó que las diez particiones `2026/12` (ocho dominios RAW, Inventario y Laboral) existen y están vacías. `2027/01` no aparece en las raíces consultadas. Esto no certifica periodos futuros; no extrapolar ni crear carpetas automáticamente.
- PA no crea ni provisiona carpetas. Un evento cuya ruta mensual no exista es una incidencia `MISSING_CANONICAL_FOLDER`; no se corrige automáticamente.
- La validación PA puede verificar sintaxis/allowlist de ruta con metadatos. No puede demostrar que el año/mes coincide con `occurredAt` sin una evidencia confiable del writer o un endpoint Wix GET-only.

## 3. Conciliación Wix → PA → SharePoint: contrato y límites

Flujo de autoridad:

`Wix CMS/APIs (SSOT) → productores aprobados → RawSourceOutbox → Wix backend/Graph → MarianMadrid_RegistroFiscal`

Flujo auxiliar:

`SharePoint file-created event → PA-01 → MM_IntegrationEvents → PA-02 → MM_IntegrationReconciliation`

PA-03 valida documentos; PA-04 recibe fallos técnicos; PA-05 calcula salud agregada. Ningún flujo escribe en el archivo fuente ni en Wix.

### Identificadores y evidencias

- Wix Outbox conserva `eventKey`, `eventId`, `sourceDomain`, `occurredAt`, `relativePath`, `fileName`, `contentChecksum`, `status`, `deliveryAttempts` y, en recibos, `transportItemId` y `webUrl`. El envelope incluye correlación y versión de esquema.
- El archivo SharePoint aporta `driveId`, `itemId/UniqueId`, `name`, `parentReference`, `size`, `eTag`, `createdDateTime` y ruta relativa. Estos campos son metadatos Graph; no equivalen a los campos del Outbox.
- No asumir que `eventKey`, `contentChecksum` o `occurredAt` son columnas SharePoint disponibles. No se han certificado columnas personalizadas ni una API Wix GET-only para PA.
- Sin endpoint Wix GET-only aprobado, PA solo puede conciliar sus observaciones con el estado actual del elemento SharePoint. **No puede certificar entrega contra RawSourceOutbox ni cobertura de eventos Wix.**
- Para conciliación completa se necesita un endpoint Wix autenticado, estrictamente GET, que exponga proyecciones minimizadas de recibos/Outbox (no payload RAW ni PII), paginación, filtro por fecha/estado y esquema versionado. Su despliegue no está acreditado.
- No recalcular ni afirmar SHA-256 desde PA. Usar el checksum y la evidencia read-back emitidos por el writer, cuando estén disponibles y autenticados.

## 4. Catálogo normativo PA-01..PA-05

Los nombres son IDs de diseño, no prueba de que existan flows reales en el tenant.

| ID | Flujo | Trigger / inicio | Lecturas | Escrituras permitidas |
|---|---|---|---|---|
| PA-01 | `MM-Raw-Ingest-Monitor` | SharePoint — When a file is created (properties only), biblioteca canónica | Propiedades del elemento y ruta relativa | Solo `MM_IntegrationEvents`, si la lista se aprueba y crea |
| PA-02 | `MM-Raw-Reconcile` | Manual durante certificación; recurrence apagada | PA observations, SharePoint metadata y, solo si existe, endpoint Wix GET-only | Solo `MM_IntegrationReconciliation` |
| PA-03 | `MM-Raw-Document-Verify` | Child flow desde PA-01 para ruta `08_Documentos` | Metadatos y evidencia de hash/read-back del writer | Resultado técnico en lista aprobada; no cambia archivo |
| PA-04 | `MM-Raw-DeadLetter` | Scope de error PA-01/02/03 | Código, etapa, correlación y referencias técnicas | Solo `MM_IntegrationDeadLetter` |
| PA-05 | `MM-Raw-Health` | Manual durante certificación; recurrence apagada | Contadores y estados agregados de listas técnicas | Solo `MM_IntegrationHealth` y alerta minimizada |

### PA-01 — observación y clasificación

1. Disparador en la biblioteca `MarianMadrid_RegistroFiscal`, no en una carpeta QA ni en `Documents`.
2. Comprobar que el elemento es archivo, no carpeta. Obtener driveId, itemId, nombre, ruta, tamaño, eTag y fecha de creación.
3. Clasificar ruta por allowlist exacta:
   - ocho patrones `08/.../01_Reservas|...|08_Documentos/AAAA/MM`;
   - inventario `06/.../Movimientos_Fuente/AAAA/MM`;
   - laboral `07/AAAA/Registros_Horarios_Mensuales/MM`.
4. Rechazar cualquier prefijo `_QA_SINTETICO`, biblioteca distinta, ruta no allowlisted, segmentos adicionales o año/mes inválidos. No aceptar nombres parecidos ni hacer normalización que cambie el destino.
5. La fecha de creación SharePoint no valida el calendario del hecho. Sin `occurredAt` firmado/proporcionado por Wix, marcar `PATH_PERIOD_UNVERIFIED`, no `VALIDATED` completo.
6. Registrar metadatos mínimos en `MM_IntegrationEvents` solo cuando lista, esquema, permisos y clave idempotente estén aprobados. Lista propuesta; no afirmar que existe.
7. Ante repetición del mismo item/clave, leer la observación existente y resolver idempotentemente. Ante colisión con distinto item/ruta/hash, enviar a PA-04.

### PA-02 — conciliación

1. Manual y sin recurrencia durante certificación.
2. Leer observaciones PA y revalidar que driveId/itemId siguen apuntando al mismo archivo y ruta.
3. Si endpoint Wix GET-only está disponible y certificado, comparar `eventKey`, `sourceDomain`, `relativePath`, `fileName`, `contentChecksum`, estado de Outbox y `transportItemId` con metadatos SharePoint.
4. Clasificar: `MATCHED`, `MISSING_IN_SHAREPOINT`, `MISSING_IN_WIX_OUTBOX`, `PATH_MISMATCH`, `ITEM_MISMATCH`, `CHECKSUM_UNVERIFIED`, `CHECKSUM_MISMATCH`, `DUPLICATE` o `INCOMPLETE_EVIDENCE`.
5. Sin endpoint, el resultado debe decir `SHAREPOINT_OBSERVATION_ONLY`; no declarar reconciliación Wix↔SharePoint correcta.
6. Registrar solo referencias/estados en `MM_IntegrationReconciliation`. No reintentar, reenviar, crear, reparar ni cambiar archivos. Reintentos de entrega pertenecen a Wix Outbox.

### PA-03 — verificación documental

Aplicar solo al dominio `documents`. Validar extensión/MIME/tamaño/ruta y presencia de evidencia de read-back. No descargar ni copiar bytes a listas/logs. Si no hay hash confiable del writer, resultado `HASH_NOT_VERIFIABLE`; no afirmar que PA calculó SHA-256.

### PA-04 — dead-letter

Registrar `DeliveryEventId`, `EventKey` si está disponible, `CorrelationId`, `SourceDomain`, `SharePointItemId`, `FailureStage`, `ErrorCode`, intentos y estado. No payload, NIF, nombres, correos, teléfonos, tokens ni secretos. Deduplicar por identificador técnico estable.

### PA-05 — health

Métricas agregadas: antigüedad de pendientes, observaciones incompletas, dead-letter abiertos, diferencias de conciliación y última ejecución. No inferir disponibilidad de Wix ni salud de producción desde un flujo manual.

## 5. Listas técnicas — existencia y columnas verificadas; integridad/ACL pendiente

Read-back conectado 17-12-2026: existen las cuatro listas en MarianMadridCumplimiento y cada una devuelve 0 elementos. No crear duplicados ni insertar filas de prueba.

El conector SharePoint resolvió el esquema dinámico de PatchItem.item para cada lista. Se verificaron nombres, tipos, required y opciones Choice; el total dinámico incluye propiedades anidadas Choice y ContentType, por lo que se indican también las columnas físicas principales:

| Lista | Columnas físicas principales | Choice / opciones |
|---|---|---|
| MM_IntegrationEvents | Title (required), ObservationKey, DriveId, ItemId, FileName, RelativePath, FileSize (number), ETag, SharePointCreatedAt (date-time), Domain, RouteStatus, ObservationStatus, ErrorCode, FlowRunId, ObservedAt (date-time) | Domain: bookings, orders, payments, tpv, cash, refunds, invoices, documents, inventory, labor, rejected. RouteStatus: ALLOWED, REJECTED, PATH_PERIOD_UNVERIFIED. ObservationStatus: OBSERVED, DUPLICATE, ERROR. |
| MM_IntegrationReconciliation | Title (required), ReconciliationKey, ObservationKey, ItemId, RelativePath, Result, WixEvidenceAvailable (boolean), DetailsCode, CheckedAt (date-time) | Result: SHAREPOINT_OBSERVATION_ONLY, MATCHED, MISSING_IN_SHAREPOINT, PATH_MISMATCH, ITEM_MISMATCH, INCOMPLETE_EVIDENCE. |
| MM_IntegrationDeadLetter | Title (required), DeadLetterKey, FlowName, FlowRunId, ObservationKey, ItemId, FailureStage, ErrorCode, RetryCount (number), Status, CreatedAt (date-time) | FlowName: PA-01..PA-05. Status: OPEN, TRIAGED, RESOLVED. |
| MM_IntegrationHealth | Title (required), HealthKey, FlowName, WindowStart/WindowEnd (date-time), ObservedCount/ErrorCount/OpenDeadLetterCount (number), HealthStatus, CheckedAt (date-time) | HealthStatus: OK, WARNING, ERROR, INCOMPLETE. |

### Discrepancias y controles aún no acreditados

- El plan de conciliación enumera también MISSING_IN_WIX_OUTBOX, CHECKSUM_UNVERIFIED, CHECKSUM_MISMATCH y DUPLICATE. Esos cuatro valores no están presentes en la Choice Result de MM_IntegrationReconciliation. Resolver mediante cambio de schema aprobado o ajustar el catálogo; no emitir esos estados hasta entonces.
- Domain en MM_IntegrationEvents incluye además rejected, que no es uno de los diez dominios del router. Confirmar si es una categoría de rechazo intencional o un valor obsoleto; no mapearlo como sourceDomain sin decisión.
- Title es la única columna que el conector marca required en las cuatro listas. ObservationKey, ReconciliationKey, DeadLetterKey y HealthKey aparecen opcionales. La lectura dinámica no acredita Indexed ni EnforceUniqueValues; verificar índices y unicidad antes de diseñar idempotencia física.
- No se ha podido leer la ACL efectiva por lista ni permisos de aplicación. La lectura de permisos de carpetas de biblioteca no demuestra ACL de listas.
- El conector de filas devuelve cero elementos y no columnas cuando la lista está vacía; la lectura dinámica de PatchItem sí expone columnas y Choices. No se insertaron elementos para probar.

### Delta de esquema recomendado (requiere aprobación)

- Mantener `Title` obligatorio y escribirlo en cada Create item.
- Hacer `ObservationKey`, `ReconciliationKey`, `DeadLetterKey` y `HealthKey` obligatorios. Verificar primero si ya tienen índice único; si no, crear un índice único por clave después de confirmar que la lista sigue vacía.
- Añadir a `MM_IntegrationReconciliation.Result` los valores `MISSING_IN_WIX_OUTBOX`, `CHECKSUM_UNVERIFIED`, `CHECKSUM_MISMATCH` y `DUPLICATE`, o aprobar una revisión explícita del catálogo del plan.
- Decidir si `Domain=rejected` se elimina como valor obsoleto o se mantiene como categoría de auditoría separada; no confundirlo con `sourceDomain`.
- Validar como enteros `FileSize`, `RetryCount`, `ObservedCount`, `ErrorCount` y `OpenDeadLetterCount` en los flows; el conector los expone como Number/double.

**Gate de despliegue:** no crear ni activar PA-01..PA-05 hasta resolver la discrepancia de Result, decidir el valor Domain=rejected, certificar Indexed/EnforceUniqueValues y leer ACL por lista y principal. Los cuatro lists siguen vacíos. El delta de esquema anterior está propuesto, no aplicado.

## 6. Backfill histórico — diseño requerido, implementación bloqueada

El replay de RawSourceOutbox y el backfill histórico son procesos distintos. `rawSourceRecovery` solo reintenta reservas Outbox existentes; no reconstruye eventos Wix ausentes. No llamar a handlers de negocio para backfill: podrían volver a ejecutar proyecciones, reservas, pagos, notificaciones o efectos fiscales.

### Contrato propuesto

- Enumerar fuentes Wix existentes por dominio/colección con paginación y watermark; no recorrer colecciones ajenas al mapa canónico.
- Construir una instantánea histórica por registro fuente, no fingir que se recibió un webhook antiguo. Usar `eventType=HISTORICAL_BACKFILL` y un `eventId` determinista con prefijo `BACKFILL:` basado en sourceSystem, sourceCollection, sourceRecordId y revisión/fecha fuente.
- Conservar `sourceRecordId` y `sourceCollection` originales. No copiar ni inventar un eventId nativo; dejarlo explícito en el payload de auditoría como ausente/no disponible.
- Resolver `occurredAt` únicamente desde fecha de evento nativa si la fuente la conserva; en caso contrario usar `createdDate`/`updatedDate` del registro y asignar `occurredAtSource=source_record_created_at` o `source_record_updated_at`. Sin timestamp fuente válido, excluir y reportar el registro.
- Aplicar los mismos mappers minimizadores por dominio que usan los productores online. No incluir nombre, email, teléfono, dirección, datos de pago ni texto libre con PII. Nunca modificar el registro fuente.
- Ejecutar primero un planner read-only que produzca manifest con source IDs, keys, timestamps/provenance, hashes, elegibles, duplicados y motivos de exclusión. No crear registros durante el plan.
- Outbox Wix: reservar con `_id=raw_<SHA256(eventKey)>` y `insert-or-read`; el `_id` es el punto de colisión previsto, pero el comportamiento real de insert duplicado/read-back debe probarse en Wix Runtime antes de permitir concurrencia. No crear índice unique sobre `eventKey`: el evento y su receipt comparten intencionadamente ese valor. Mantener el conflicto de checksum fail-closed. Para listas M365 sí se requieren claves/indexes únicos según su modelo.
- Separar los lotes por dominio y watermark; limitar tamaño, concurrencia, rate-limit y reintentos. Persistir manifest append-only y checkpoint por lote para reanudación.
- Mantener el primer ciclo en `synthetic-qa`. El wrapper actual fuerza esa etiqueta, pero el writer predeterminado no persiste porque no inyecta adaptador Outbox. No habilitar producción ni reutilizar `qa_synthetic_local` como autorización de backfill productivo.
- No proyectar reservas, pedidos, pagos, facturas, caja, fichajes ni libros fiscales durante el backfill. Solo Outbox y entrega/observación externa aprobada.

### Gates antes de implementar o ejecutar

1. Aprobar catálogo fuente→dominio y campos minimizados para las diez rutas.
2. Acreditar idempotencia física (índices/unique) en RawSourceOutbox y las listas M365 correspondientes.
3. Implementar planner dry-run y pruebas de estabilidad de eventId/hash, repetición, timestamps ausentes y PII.
4. Aprobar explícitamente el modo de escritura y el lote; no inferir autorización a partir de que el planner encuentre registros.
5. Ejecutar un lote sintético, leer de vuelta CMS y SharePoint y reconciliar claves/checksums antes de cualquier lote real.

**Estado:** diseño documentado; backfill no implementado ni ejecutado. El booking demo af76060d-c8d4-4a7c-b7f6-c115692a0155 no se debe convertir en evento de negocio real; solo podría usarse como fixture QA claramente sintético.

## 7. Seguridad y ALM

- PA: lectura de la biblioteca y escritura únicamente en listas técnicas aprobadas. Sin permisos para crear/modificar/eliminar archivos o carpetas.
- Wix Graph: único writer de archivos RAW, con grant/ACL efectivos verificados y gates independientes. El código actual permanece cerrado por configuración; CI verde no habilita runtime.
- No usar HTTP Anyone, conexiones personales de producción ni conectores premium sin licencia verificada.
- Mantener owners/co-owners, connection references, DLP, retry policy, concurrencia, trigger conditions y run history documentados.
- Todos los flujos apagados hasta pruebas y aprobación. PA-02/05 manuales inicialmente.
- Exportar solución Power Platform real a GitHub solo después de obtenerla del tenant; no crear placeholders que parezcan exports reales.

## 8. Aceptación y pruebas

| Caso | Esperado |
|---|---|
| Archivo bajo ruta canónica permitida | PA-01 observa metadatos mínimos |
| Archivo en raíz ajena o carpeta derivada | SKIPPED / REJECTED, sin escritura en biblioteca |
| Ruta con `_QA_SINTETICO` | REJECTED |
| Laboral bajo `07/AAAA/Registros_Horarios_Mensuales/MM` | Coincide con router |
| Laboral bajo `07/01_Fuentes_Atomicas_Raw` | REJECTED |
| Partición año/mes ausente | MISSING_CANONICAL_FOLDER; PA no la crea |
| Mismo driveId+itemId repetido | Idempotente |
| Mismo EventKey con item/path/hash distinto | DEAD_LETTER |
| Sin endpoint Wix GET-only | SHAREPOINT_OBSERVATION_ONLY; no declarar conciliación end-to-end |
| PA intenta Create/Update/Move/Delete file o writeback Wix | No existe acción ni permiso; prueba negativa |
| PA sin permiso sobre biblioteca | Cualquier mutación devuelve 403 |
| PA escribe en lista técnica aprobada | Solo operación explícitamente permitida |

## 9. Estado y siguientes gates

**Comprobado en código/documentación:** router de diez dominios; transporte RAW con allowlist canónica; ocho raíces físicas observadas y QA eliminado; rutas de inventario y laboral diferenciadas; outbox Wix con claves, hashes y recibos.

**No comprobado:** definiciones reales de Power Automate, flows activos, owners/connections, listas técnicas, endpoint Wix GET-only, permisos efectivos del principal Graph/PA, trigger run history, y conciliación real de eventos. Las conexiones de PA del tenant no son accesibles desde las herramientas de esta sesión.

**Secuencia pendiente:**
1. Obtener export/inventario real de flows/solutions del entorno `Default-f1524d4e-8509-4e25-b280-dc69d338c1f5`.
2. Inspeccionar triggers, rutas/condiciones, acciones, connection references, owners, retries, concurrencia y run history.
3. Comparar definiciones reales con esta matriz; documentar cada delta por Flow ID.
4. Diseñar y aprobar endpoint Wix GET-only para recibos/outbox si se requiere conciliación real.
5. Aprobar y provisionar listas técnicas mínimas; desplegar flows deshabilitados; probar solo lecturas y mocks.
6. Certificar permisos efectivos y casos negativos antes de cualquier activación.

**Gates vigentes de este corte:** no habilitar el writer RAW ni Graph mientras falten adapter Outbox, autorización de hook, aislamiento y read-back; AEAT/TPV/caja/laboral writes disabled; `RELEASE: NO-GO`. Los latches `RAW_SOURCE_CAPTURE_MODE` y `EXTERNAL_INTEGRATION_READ_ONLY` están retirados. No publicar Wix, activar Power Automate ni habilitar entregas como consecuencia de esta actualización documental.


## Addendum de read-back real — 2026-12-17

La auditoría autenticada posterior está en [POWER-AUTOMATE-TENANT-AND-PHYSICAL-READBACK.md](../audits/2026-12-17-POWER-AUTOMATE-TENANT-AND-PHYSICAL-READBACK.md). Precisa el estado real de los prerequisitos:

- Las ocho raíces y las ocho carpetas terminales de operaciones bajo 08 existen, pero ninguna contiene particiones AAAA/MM.
- La ruta de inventario hasta Movimientos_Fuente existe y está vacía; la partición mensual no existe.
- La ruta laboral 07/2026/Registros_Horarios_Mensuales existe y está vacía; no existe MM. La carpeta legacy 07/01_Fuentes_Atomicas_Raw está vacía y no se usa.
- Read-back posterior de este corte: las cuatro listas MM_IntegrationEvents, MM_IntegrationReconciliation, MM_IntegrationDeadLetter y MM_IntegrationHealth sí existen; el GET de cada una devuelve 0 elementos. La inspección de columnas y ACL efectivas permanece pendiente.
- El conteo Wix consistente de RawSourceOutbox es 0 en la lectura histórica de 2026-12-17; no revalidado en este corte. El wrapper fuerza `synthetic-qa`, pero no inyecta el adaptador Outbox por defecto. No existe endpoint GET-only de servicio para PA-02.
- Las herramientas disponibles en esta sesión no exponen Power Automate Management ni Power Platform Admin para inventariar o desplegar flows. Las conexiones del tenant confirmadas por el propietario no equivalen a acciones invocables aquí.

Por tanto, el diseño está alineado, pero PA-01..PA-05 siguen sin despliegue. PA-02 permanece en SHAREPOINT_OBSERVATION_ONLY hasta que se apruebe e implemente un canal Wix de lectura de servicio a servicio. No crear carpetas, listas ni flujos por aproximación; mantener todos los gates cerrados.


## Addendum de read-back de esta sesión — 2026-12-17 16:08 CET

- Sitio resuelto por Graph: `MarianMadridCumplimiento` (`Marian Madrid - Archivo de Cumplimiento`).
- Biblioteca `MarianMadrid_RegistroFiscal` presente.
- Listas del sitio presentes: `MM_IntegrationEvents`, `MM_IntegrationReconciliation`, `MM_IntegrationDeadLetter` y `MM_IntegrationHealth`.
- Lectura de elementos: 0 filas en cada lista; no se efectuaron escrituras.
- Columnas/esquemas físicos, índices, unicidad, ACL efectivas y retención: no comprobados.
- No se ejecutó ni modificó Power Automate; las herramientas conectadas no exponen Power Platform/Power Automate Management.
- El CI offline de `main` en `c504064fa05ac4438553a2f06f46f790765720e8` ejecutó las suites Graph simuladas, round-trip RAW simulado, reservas simple/dual y mantenimiento CMS Draft. No es ejecución tenant E2E.
- No se subieron archivos ni se crearon elementos SharePoint. Se mantuvieron las notificaciones externas desactivadas y el transporte Graph RAW en read-only.
## Snapshot histórico de implementación y pruebas tenant — 2026-12-17 18:55 CET (superseded for current flow status)

Este bloque conserva literalmente la evidencia histórica del 17-12-2026. Sus afirmaciones de flows creados/Started y de synthetic E2E no representan estado actual del tenant y quedan superseded por la reconciliación conectada del 22-12-2026 que sigue. El inventario y pruebas sintéticas históricas están documentados en [POWER-AUTOMATE-PA01-PA05-SYNTHETIC-E2E.md](../audits/2026-12-17-POWER-AUTOMATE-PA01-PA05-SYNTHETIC-E2E.md). Este addendum prevalece sobre las líneas anteriores que decían que no se había creado ningún flow.

- PA-01..PA-05 están creados y editables en Default, cada uno con trigger manual Request/Button. Todos figuran Started, pero no tienen recurrencia ni trigger automático de SharePoint.
- La conexión SharePoint delegada está conectada y ha permitido GET/POST a las listas técnicas. No es el principal app-only Wix Graph.
- Las pruebas sintéticas han producido filas etiquetadas en las cuatro listas. PA-01: 1 fila; PA-02: 1; PA-03: 1; PA-04: 1; PA-05: 1. PA-02/PA-03 comparten MM_IntegrationReconciliation, por eso contiene 2 filas.
- Los cinco flows han completado una ejecución inicial Succeeded. PA-01..PA-05 han completado además una reejecución idempotente: la lectura previa encontró la clave existente, la acción Create/Post quedó Skipped y Compose devolvió DUPLICATE.
- El primer guardado de PA-05 falló por el nombre del parámetro Choice FlowName/Value; el esquema dinámico mostró que FlowName es texto plano. Se corrigió a item/FlowName y el flow se creó y probó con éxito.
- PA-01 sigue como harness manual. No cambiarlo al trigger GetOnNewFileItems todavía: no implementa validación independiente de allowlist/ruta/periodo ni clasificación segura de carpetas. El routeStatus es un input de prueba, no una prueba de ruta.
- PA-02 es SHAREPOINT_OBSERVATION_ONLY; PA-03 registra INCOMPLETE_EVIDENCE/HASH_NOT_VERIFIABLE_NO_BYTES_READ; PA-04 no reintenta; PA-05 registra contadores suministrados por trigger y aún no calcula health de listas reales.
- Las claves son consultadas antes de insertar, pero sus columnas continúan opcionales y no hay evidencia de índice único. No ejecutar en paralelo hasta certificar unicidad física.
- Las filas de prueba quedan en las listas como evidencia y no se eliminan automáticamente.

**Estado histórico al 17-12-2026 (no vigente):** flows base creados y probados con synthetic E2E limitado. La implementación automática completa y la reconciliación Wix↔Graph siguen bloqueadas por los gates anteriores: ACL/índices, endpoint Wix GET-only, app-only grant, secreto, schema y trigger real. RELEASE NO-GO; Wix RAW_CAPTURE disabled y Graph read-only.


## Reconciliación conectada — 2026-12-22

**Precedencia:** este apartado es la referencia vigente del repositorio para el estado documental conocido al 22-12-2026. El bloque del 17-12 se conserva solo como evidencia histórica. No hay lectura tenant posterior que permita afirmar que los flows continúan en el estado descrito en aquel snapshot.

Esta sección supersede cualquier estado/identificador anterior que discrepe. La evidencia distingue inventario documental, lectura efectiva y elementos no verificables:

- Power Automate: el inventario actual no pudo ejecutarse porque FlowStudio devolvió el límite MCP Starter 100/100, 0 llamadas restantes. No se afirma un estado live actual de PA-01..PA-05. Último read-back admin disponible (2026-12-18): PA-02 1025e1f2-d07a-ca1e-3a70-88feb0177d1c, PA-03 28f4d409-9c3b-4db6-1ab0-b3db774c2c03 y PA-05 8634131e-c739-ced0-7ef6-632b81772396 estaban Stopped; PA-01 y PA-04 no estaban creados. La documentación anterior que dice 0 flows o tres flows es un snapshot fechado, no estado live de hoy. PA-01/PA-04 se especifican en el repositorio, pero no se declaran desplegados.
- GUID actuales: MM_IntegrationEvents 60c686d6-bd3e-4701-b5f7-ffd4c543e060; MM_IntegrationReconciliation 819ecc1a-621a-4af7-bb58-f5f028970eb2; MM_IntegrationDeadLetter 818151b5-b90f-4835-9121-fe8e262baddf; MM_IntegrationHealth b05eea01-5c64-4a66-9d2a-c31b2ce56b2b; lista MarianMadrid_RegistroFiscal e5041520-5d71-46fa-9553-cb2c74faaf01; Drive ID b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B.
- Particiones: 2026/12 read-back 10/10; 2027/01 read-back 0/10. El script de provisión usa -Periods, no -Months.
- Permisos Integrantes: write en raíces 01–04 y 06, read en 08. No afirmar hardening aplicado. Define-SharePointRoles.ps1 recibe -ClientId, no -PnPClientId; su Apply no crea el rol append-only Wix.
- Identidad QA Wix: contacto único por email+tlf, display Nacho Ortega, Contact ID 8ab85259-018b-4efe-a988-97dfa2cf6a87, email nachoortegazgz@gmail.com, teléfono +34666724634; Member APPROVED. Reservas: 0 activas; 23 canceladas históricas, de las cuales 2 conservan paymentStatus=PAID. No se modificó contacto ni reservas.
- Límite operativo: FlowStudio MCP Starter 100/100 agotado; no se pudieron consultar ni modificar flows. No confundir contratos versionados con despliegue tenant.
- Gates: PA-01..PA-05 deben permanecer OFF/Stopped al crearse. Sin conectores HTTP/Premium. No se autoriza ni infiere activación, notificaciones, escritura RAW, writer externo ni efecto fiscal. RELEASE: NO-GO.

### Parámetros operativos canónicos
- Provision-SharePointMonthlyPartitions.ps1: -Mode Audit|Apply -TenantId <GUID> -Periods @('2027/01').
- Define-SharePointRoles.ps1: -SiteUrl <canonical> -ClientId <APP-REGISTRATION-GUID> -Tenant marianmadrid.onmicrosoft.com -LibraryName MarianMadrid_RegistroFiscal; -Apply solo tras revisar preflight. El script configura Integrantes Read y versionado/NoCrawl, pero no crea el rol Wix append-only.

### Contratos PA-01 / PA-04
Los contratos cerrados y el manifiesto están en PA-01-PA-04-APPLY-MANIFEST.json, PA-01-MM-Raw-Ingest-Monitor.md y PA-04-MM-Raw-DeadLetter.md. PA-01 admite diez rutas canónicas y periodos explícitos 2026/12 o 2027/01; valida ruta relativa y segmentos exactos. PA-04 valida allowlist cerrada, minimiza datos y deduplica. Son artefactos preparados para aplicación, no prueba de que los flows estén importados o guardados en el tenant.

## Addendum de decisión del propietario — QA sobre destinos canónicos (2026-12-22)

Esta decisión posterior del propietario supersede las restricciones históricas de las secciones 1.6 y 1.7 que limitaban QA a pruebas offline/lecturas y prohibían cargar muestras sintéticas en la biblioteca real:

- Las pruebas controladas de la capa externa pueden utilizar la biblioteca canónica `MarianMadrid_RegistroFiscal` y las colecciones Wix reales, sin crear bibliotecas, sitios, carpetas ni colecciones QA paralelas.
- Cada dato de prueba debe estar identificado inequívocamente como `PRUEBA` y usar fixtures sintéticos; no se deben copiar payloads de clientes ni generar efectos comerciales.
- El propietario prevé resetear los datos de prueba al preparar el despliegue real. El reset debe ser selectivo, inventariado y no debe borrar documentos fuente, histórico operativo ni evidencias necesarias.
- Esta autorización no habilita escritores de negocio por defecto, pagos, notificaciones, automatizaciones, jobs, producción fiscal ni remisiones AEAT. El writer Wix → Graph solo podrá probarse con una vía aislada de QA que impida capturar eventos reales como sintéticos.
- SharePoint sigue siendo custodio documental; Wix sigue siendo SSOT transaccional. Wix backend/Graph conserva la responsabilidad exclusiva de escribir archivos RAW; Power Automate se limita a observación, validación, conciliación y alertas.
- La escritura delegada de `marian@` en una carpeta existente de la biblioteca canónica fue comprobada el 2026-12-22. No acredita todavía el principal app-only de Wix ni el read-back desde Wix Runtime.

Evidencia de autenticación, ACL, rutas y round-trip delegado: [auditoría 2026-12-22](../audits/2026-12-22-CAPA-EXTERNA-AUTH-ACL-ROUTING.md). La release permanece **NO-GO**.
