# PA-02 — MM-Raw-Reconcile (RETIRADO)

**Estado:** RETIRADO del diseño y del código el 2026-12-22. No crear, activar, importar ni volver a configurar este flujo.

- Se elimina el endpoint HTTP rawSourceReconcile y el WebMethod verifyRawSourceParity junto con RawSourceOutbox, sus recibos y recovery.
- La lectura previa confirmó NATIVE, revisión 19, 35 campos y 0 filas; DELETE devolvió HTTP 200 y el GET posterior HTTP 404 WDE0025. La colección está eliminada y su ausencia verificada.
- Este documento ya no describe un flujo activo ni autoriza acciones sobre el tenant. La existencia/eliminación de un flujo cloud en Power Automate debe comprobarse en el tenant; no se afirma una lectura live de flows en este cambio.
- Power Automate queda limitado a alertas y conciliación auxiliar de manifiestos ya exportados; no consulta Wix Outbox, no extrae colecciones ni escribe archivos fuente.
- El exportador general Wix→SharePoint desde colecciones originales sigue pendiente de implementación y read-back.

Referencia vigente: docs/architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md. Release NO-GO.


## Diseño histórico (no implementado; no activar)

**Estado:** RETIRADO / NOT IMPLEMENTED en el repositorio verificado el 2026-12-24. No hay `src/backend/http-functions.js`, export `get_rawSourceReconcile` ni clave de secreto con consumidor backend. Este contenido conserva únicamente la propuesta de contrato; no describe un endpoint operativo ni autoriza crear/provisionar el token.

## Estado de implementación Wix

No se ha encontrado implementación de `get_rawSourceReconcile` en la rama verificada. El endpoint, ruta y autenticación que siguen se conservan como especificación histórica pendiente de implementación y pruebas.

- Ruta versionada: `/_functions/rawSourceReconcile/v1` o `/_functions/rawSourceReconcile?version=1`.
- Autenticación: secreto Wix `MM_RAW_RECONCILE_API_TOKEN`, header `x-mm-reconcile-token` o `Authorization: Bearer ...`.
- Respuesta minimizada: metadatos técnicos de eventos/recibos; no devuelve `serialized`, payload ni PII.
- Métodos: GET-only. No expone POST/PUT/DELETE.

## Licenciamiento — advertencia obligatoria

La acción/conector **HTTP de Power Automate requiere Power Automate Premium**. No está incluida en el objetivo de coste cero.

En **Business Standard + Power Automate Free**:
1. Mantener PA-02 en `SHAREPOINT_OBSERVATION_ONLY`.
2. No añadir la acción HTTP ni almacenar el token en el flujo.
3. Ejecutar la conciliación real Wix ↔ SharePoint a **0 €** desde **Zona Marian**, usando `verifyRawSourceParity` (WebMethod de lectura/paridad).
4. No registrar `MATCHED` en la lista de reconciliación por observación SharePoint-only.

## Flujo SharePoint-only

1. Trigger manual; no recurrence.
2. Leer un lote acotado de `MM_IntegrationEvents`, seleccionando solo ObservationKey, DriveId, ItemId, RelativePath, ETag, Domain y RouteStatus.
3. Leer propiedades del elemento en la biblioteca canónica.
4. Registrar `MISSING_IN_SHAREPOINT`, `ITEM_MISMATCH`, `PATH_MISMATCH` o `SHAREPOINT_OBSERVATION_ONLY`, según evidencia disponible.
5. Registrar la observación en `MM_IntegrationReconciliation`; enviar errores controlados a PA-04.

## Prueba pendiente en Test Site

- [ ] Cargar `MM_RAW_RECONCILE_API_TOKEN` en Wix Secrets Manager sin exponer el valor.
- [ ] Probar autenticación válida e inválida (401/403 según contrato), filtros, paginación y minimización.
- [ ] Verificar read-back del endpoint y que no devuelve payload/PII.
- [ ] Ejecutar `verifyRawSourceParity` desde Zona Marian y guardar evidencia sanitizada.
- [ ] Mantener PA-02 OFF hasta completar la revisión de solución, conexiones y permisos.

## Estado SharePoint

Las cuatro listas técnicas están creadas, alineadas 1:1 con [SCHEMAS.md](SCHEMAS.md), con índices únicos y herencia rota. Los flujos antiguos fueron eliminados. No crear listas duplicadas ni restaurar flujos antiguos.

**Prohibido:** escrituras sobre archivos/carpetas RAW, write-back Wix, reintentos de Outbox o activación automática. **RELEASE: NO-GO**.


## Live read-back — 2026-12-18 (superseding identifiers)

PA-02 is a design/specification only; the live admin inventory contains zero flows. It has not been created or saved OFF. The solution Unique Name remains missing (the supplied value is a placeholder). The SharePoint connection available for future flow creation is Connected as `admin@marianmadrid.es`; do not add HTTP/Premium. Keep manual `SHAREPOINT_OBSERVATION_ONLY`.

Use the live IDs, not the stale GUIDs printed in earlier versions of this file: Events `60c686d6-bd3e-4701-b5f7-ffd4c543e060`; Reconciliation `819ecc1a-621a-4af7-bb58-f5f028970eb2`; DeadLetter `818151b5-b90f-4835-9121-fe8e262baddf`; Health `b05eea01-5c64-4a66-9d2a-c31b2ce56b2b`; canonical library list ID `e5041520-5d71-46fa-9553-cb2c74faaf01`, drive ID `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.

Read-back of records: one Events observation, two Reconciliation observations, one DeadLetter record and one Health record. All five belong to `SIM-PA-20261217-01` and remain intact. NoCrawl affects search crawling/indexing only; SharePoint ACLs/effective permissions enforce access, including for Copilot. NoCrawl and ACLs were not re-read in this session.


## Live implementation — 2026-12-18

Created in solution `MM_RawSource_Integration`; flow ID `1025e1f2-d07a-ca1e-3a70-88feb0177d1c`; read-back state **Stopped**.

- Manual trigger requires `ObservationKey`.
- Reads one matching Events row, then reads file properties from the canonical `MarianMadrid_RegistroFiscal` library using the live library ID.
- Creates one Reconciliation item with `Result=SHAREPOINT_OBSERVATION_ONLY`, `WixEvidenceAvailable=false`, and a deterministic `ObservationKey:ETag` key.
- Uses the standard SharePoint connection reference `new_sharedsharepointonline_71791`; no HTTP/Premium action.
- No run has been triggered. Unique ReconciliationKey enforcement is relied upon to reject duplicate writes; missing-file/connector-error classification is not yet implemented. Do not claim runtime validation.


## Negative-path runtime test — 2026-12-18

The flow now returns `MISSING_EVENT` without attempting a file read or list write when ObservationKey is absent. Synthetic input `QA-PA02-NONEXISTENT-OBSERVATION` returned HTTP 200 / `MISSING_EVENT` / `OBSERVATION_KEY_NOT_FOUND`; run `08584039982100514839922149234CU25` completed **Succeeded**. Flow was immediately stopped. List counts remained Events=1, Reconciliation=2, DeadLetter=1, Health=1. Valid-path and duplicate-path tests remain pending because they require controlled reconciliation writes.

Final action order: find Events row → compose `ObservationKey:ETag` → query ReconciliationKey → return `EXISTING` without file access if found → otherwise read canonical file properties and create `SHAREPOINT_OBSERVATION_ONLY`. The SharePoint unique ReconciliationKey is the final concurrency guard. This definition update was saved while the flow was Stopped; no run or list write followed it.
