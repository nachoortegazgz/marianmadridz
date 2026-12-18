# PA-02 — MM-Raw-Reconcile

**Tipo:** Instant cloud flow · **Solución:** sí · **Estado:** OFF.  
**Licencia 0 €:** `SHAREPOINT_OBSERVATION_ONLY` en Business Standard + Power Automate Free.

## Estado de implementación Wix

`src/backend/http-functions.js::get_rawSourceReconcile` está **IMPLEMENTADO EN main** (`6bf1a51c02f5b1d514218177544d2e7a7584455f`). Pendiente únicamente cargar `MM_RAW_RECONCILE_API_TOKEN` en Wix Secrets Manager y probar el endpoint autenticado en Test Site. La existencia del código no acredita que el secreto esté cargado ni que el Runtime esté sincronizado.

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
\n\n## Live read-back — 2026-12-18 (superseding identifiers)\n\nPA-02 is a design/specification only; the live admin inventory contains zero flows. It has not been created or saved OFF. The solution Unique Name remains missing (the supplied value is a placeholder). The SharePoint connection available for future flow creation is Connected as `admin@marianmadrid.es`; do not add HTTP/Premium. Keep manual `SHAREPOINT_OBSERVATION_ONLY`.\n\nUse the live IDs, not the stale GUIDs printed in earlier versions of this file: Events `60c686d6-bd3e-4701-b5f7-ffd4c543e060`; Reconciliation `819ecc1a-621a-4af7-bb58-f5f028970eb2`; DeadLetter `818151b5-b90f-4835-9121-fe8e262baddf`; Health `b05eea01-5c64-4a66-9d2a-c31b2ce56b2b`; canonical library list ID `e5041520-5d71-46fa-9553-cb2c74faaf01`, drive ID `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.\n\nRead-back of records: one Events observation, two Reconciliation observations, one DeadLetter record and one Health record. All five belong to `SIM-PA-20261217-01` and remain intact. NoCrawl affects search crawling/indexing only; SharePoint ACLs/effective permissions enforce access, including for Copilot. NoCrawl and ACLs were not re-read in this session.\n