# PA-02 — MM-Raw-Reconcile

**Tipo:** Instant cloud flow (Manually trigger a flow).  
**Trigger:** Manual, sin recurrence.  
**Estado inicial:** OFF.

## Objetivo y límite actual

Revalidar las observaciones y el estado de los elementos SharePoint. Hasta que exista endpoint Wix autenticado GET-only, **el único resultado permitido es `SHAREPOINT_OBSERVATION_ONLY`**. No simular conciliación Wix↔SharePoint.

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

## Futuro endpoint Wix (NO configurar todavía)

Solo tras despliegue y aprobación de un endpoint Wix autenticado GET-only, versionado, paginado y minimizado podrá añadirse una llamada de lectura para comparar eventKey, sourceDomain, occurredAt, relativePath, fileName, contentChecksum y transportItemId. No incluir payload RAW ni PII. No almacenar tokens en acciones Compose ni en outputs; usar conexión/secret store aprobado.

Hasta entonces no emitir MATCHED ni afirmar cobertura de Outbox.

## Prohibiciones y pruebas

- No Create/Update/Delete file, no reintentos de Outbox, no writeback Wix.
- Ejecutar manualmente sobre observaciones de prueba existentes.
- Elemento intacto y ETag igual: SHAREPOINT_OBSERVATION_ONLY.
- Elemento ausente: MISSING_IN_SHAREPOINT.
- Cambio de ruta/ETag/ID: estado de discrepancia.
- Confirmar recurrence inexistente y flujo OFF tras guardar.
