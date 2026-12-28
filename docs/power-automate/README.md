# Power Automate — Capa externa PA-01..PA-05

## Revalidación física — 2026-12-28

- Allowlist PA-01: 10/10 rutas con `2026/12` y 10/10 con `2027/01` presentes (ocho dominios RAW, Inventario y Laboral), verificado por enumeración del Drive canónico.
- `08_Documentos/Ejecuciones` también tiene `2026/12` y `2027/01`; no es una ruta PA-01 adicional.
- `03_Cierres_Z_Diarios` es una ruta separada e incompleta: falta `2026/12` y `2027/01`. No se crearon carpetas porque el conector de creación no permite seleccionar el Drive ID exacto.
- No se ejecutó PowerShell local. No se modificaron flujos; su inventario/estado actual no se revalidó en esta intervención. PA-01..PA-05 no se declaran desplegados ni activos por tener las carpetas presentes.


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


## Reconciliación conectada — 2026-12-22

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