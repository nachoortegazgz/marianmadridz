# Power Automate — Capa externa PA-01..PA-05

**Entorno:** `Default-f1524d4e-8509-4e25-b280-dc69d338c1f5` · **Solución no administrada:** `MM_RawSource_Integration` · **Release:** **NO-GO**.
**Licencia objetivo:** 0 € incremental; solo conectores estándar SharePoint y Child Flows. PA-02 no usa HTTP/Premium.

## Estado live — 2026-12-18
- **PA-03** `28f4d409-9c3b-4db6-1ab0-b3db774c2c03` — Stopped; ruta Documents + lectura de metadatos; no descarga ni verifica SHA-256.
- **PA-02** `1025e1f2-d07a-ca1e-3a70-88feb0177d1c` — Stopped; reconciliación manual `SHAREPOINT_OBSERVATION_ONLY`, `WixEvidenceAvailable=false`.
- **PA-05** `8634131e-c739-ced0-7ef6-632b81772396` — Stopped; snapshot manual, hasta 500 filas por consulta.
- Los tres reutilizan la conexión SharePoint `shared-sharepointonl-98611efe-c305-41ab-87dd-8cc2d9f2dae1` mediante referencia `new_sharedsharepointonline_71791`.
- Inventario admin: exactamente 3 flujos, los tres Stopped. No se ejecutaron PA-02 ni PA-05; no se modificaron los cinco registros SIM.
- PA-03 negativo: run `08584039984785859538371635595CU10` Succeeded; respuesta `REJECTED/DOCUMENT_ROUTE_NOT_ALLOWED`; ningún write SharePoint.

## Pendientes
- **PA-01:** no crear hasta observar el payload/path real del trigger SharePoint y verificar clasificación e idempotencia.
- **PA-04:** no crear hasta disponer de la allowlist contractual de `ErrorCode`; no inventar códigos.
- PA-03 carece de política aprobada de tamaño/extensión y de prueba de ruta válida; no certificarlo.
- PA-05 no tiene ventana temporal ni paginación >500; es solo snapshot de listas PA.
- Mantener todos los flujos OFF. No HTTP Premium, escrituras RAW, reintentos Outbox ni activación automática.
- La conexión SharePoint devolvió HTTP 200; recuentos de listas siguen Events=1, Reconciliation=2, DeadLetter=1, Health=1.
- PA-05 QA runtime write/read-back verified: QA-prefixed Health row ID 2, `HealthStatus=ERROR` due to the preserved single SIM OPEN DeadLetter; existing SIM Health row ID 1 preserved. Run terminal status and final flow state still need FlowStudio read-back after quota reset.
