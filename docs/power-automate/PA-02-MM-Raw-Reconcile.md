# PA-02 — MM-Raw-Reconcile

**Tipo:** Instant cloud flow (Manually trigger a flow).  
**Trigger:** Manual, sin recurrence.  
**Estado inicial:** OFF.

## Objetivo y límite actual

Revalidar las observaciones y el estado de los elementos SharePoint. El endpoint Wix GET-only ya está implementado en código (`src/backend/http-functions.js` + `src/backend/exports/rawSourceReconcile.js`). Hasta provisionar el secreto, publicar Wix y validar una llamada autenticada de extremo a extremo, el único resultado operativo permitido sigue siendo `SHAREPOINT_OBSERVATION_ONLY`. No simular conciliación Wix↔SharePoint.

## Acciones

1. Trigger **Manually trigger a flow**. No solicitar payload ni PII.
2. **Get items — MM_IntegrationEvents**:
   - Obtener observaciones no conciliadas; limitar lote (p. ej. 100).
   - Seleccionar solo ObservationKey, DriveId, ItemId, RelativePath, ETag, Domain, RouteStatus.
3. **Apply to each**:
   - SharePoint **Get file properties** en la biblioteca canónica usando el identificador de elemento.
   - Si no existe o devuelve 404: resultado `MISSING_IN_SHAREPOINT`.
   - Si existe, comparar ItemId, ETag y ruta con la observación.
   - Si difiere: `ITEM_MISMATCH` o `PATH_MISMATCH`.
   - Si coincide: `SHAREPOINT_OBSERVATION_ONLY`.
4. **Create item — MM_IntegrationReconciliation**:
   - ReconciliationKey, ObservationKey, ItemId, RelativePath, Result, WixEvidenceAvailable=false, DetailsCode y CheckedAt.
5. Errores de cada elemento: invocar PA-04 con código controlado; continuar con el siguiente elemento si es seguro.

## Endpoint Wix GET-only implementado; activación pendiente

- Archivo: `src/backend/http-functions.js`; exporta únicamente `get_rawSourceReconcile`.
- Ruta versionada: `/_functions/rawSourceReconcile/v1` o `/_functions/rawSourceReconcile?version=1`.
- Autenticación: secreto Wix `MM_RAW_RECONCILE_API_TOKEN`, leído solo en backend mediante `secretAccess.js::getSecretValue`; header `x-mm-reconcile-token` o `Authorization: Bearer ...`.
- Respuesta minimizada: `eventId`, `eventKey`, `sourceDomain`, `deliveryStatus`, `contentChecksum`, `relativePath`, `fileName`, `occurredAt`, `deliveredAt`. No devuelve `serialized`, payload ni PII.
- Filtros: `eventKey`, `domain`, `after`; paginación `limit` (1..100), `offset` o `cursor` numérico. Lectura fuerte de `RawSourceOutbox`; combina reservas de evento con recibos append-only.
- No se exponen handlers POST/PUT/DELETE.

Antes de activar PA-02, provisionar el secreto en Wix Secrets Manager, desplegar/publicar el código y ejecutar pruebas autenticadas de integración. No almacenar tokens en acciones Compose ni en outputs; usar conexión/secret store aprobado. Hasta completar esa validación, no emitir MATCHED ni afirmar cobertura Runtime de Outbox.

## Prohibiciones y pruebas

- No Create/Update/Delete file, no reintentos de Outbox, no writeback Wix.
- Ejecutar manualmente sobre observaciones de prueba existentes.
- Elemento intacto y ETag igual: SHAREPOINT_OBSERVATION_ONLY.
- Elemento ausente: MISSING_IN_SHAREPOINT.
- Cambio de ruta/ETag/ID: estado de discrepancia.
- Confirmar recurrence inexistente y flujo OFF tras guardar.
