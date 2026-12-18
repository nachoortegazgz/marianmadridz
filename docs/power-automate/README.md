# Power Automate — Capa Externa PA-01..PA-05

**Corte:** 2026-12-18 · **Entorno:** `marianmadrid (default)` · **Solución:** crear y mantener en estado **OFF**.  
**Licencia objetivo:** 0 € incremental con conectores estándar SharePoint + Child Flows.  
**Release:** **NO-GO**.

## Estado físico confirmado

- Las listas `MM_IntegrationEvents`, `MM_IntegrationReconciliation`, `MM_IntegrationDeadLetter` y `MM_IntegrationHealth` están creadas en `MarianMadridCumplimiento`, alineadas 1:1 con [SCHEMAS.md](SCHEMAS.md), con cuatro índices únicos y herencia de permisos rota.
- Todos los flujos antiguos fueron eliminados. No restaurarlos.
- Los flujos nuevos PA-01..PA-05 se deben construir dentro de una Solución y guardar OFF. La existencia de las listas no autoriza activar flujos.

## Orden de construcción

| Orden | Flujo | Papel | Estado de salida |
|---:|---|---|---|
| 1 | PA-04 — MM-Raw-DeadLetter | Child Flow | OFF |
| 2 | PA-03 — MM-Raw-Document-Verify | Child Flow | OFF |
| 3 | PA-01 — MM-Raw-Ingest-Monitor | Observación de archivos | OFF |
| 4 | PA-02 — MM-Raw-Reconcile | Observación SharePoint / conciliación | OFF |
| 5 | PA-05 — MM-Raw-Health | Salud agregada | OFF |

Construir con conectores estándar gratuitos **SharePoint** y **Child Flows**. Mantener permisos mínimos y no copiar payloads RAW, PII ni secretos a listas o run history.

## Licenciamiento PA-02 — decisión 0 €

La acción/conector **HTTP requiere Power Automate Premium**. Por tanto, en **Business Standard + Power Automate Free**:

- PA-02 opera exclusivamente en `SHAREPOINT_OBSERVATION_ONLY`.
- No configurar HTTP, no llamar al endpoint Wix desde el flujo y no declarar `MATCHED` con evidencia no disponible.
- La conciliación real Wix ↔ SharePoint a **0 €** se ejecuta con `verifyRawSourceParity` desde **Zona Marian**, mediante el WebMethod de lectura/paridad.

No adquirir Premium para este MVP ni sustituir HTTP por conectores no aprobados.

## PA-02 — endpoint Wix

`src/backend/http-functions.js::get_rawSourceReconcile` está **IMPLEMENTADO EN main** (`6bf1a51c02f5b1d514218177544d2e7a7584455f`). La única preparación pendiente para probarlo es cargar `MM_RAW_RECONCILE_API_TOKEN` en Wix Secrets Manager y ejecutar las pruebas autenticadas en Test Site. El endpoint es GET-only, versionado, paginado y minimiza la respuesta; no expone payload ni PII.

La implementación en main no acredita sincronización del editor ni aceptación Runtime. Hasta el test autenticado, PA-02 conserva `SHAREPOINT_OBSERVATION_ONLY`.

## Gates antes de activar

- [x] Cuatro listas creadas, alineadas 1:1 con SCHEMAS.
- [x] Cuatro índices únicos configurados.
- [x] Herencia de permisos rota en las cuatro listas.
- [x] Flujos antiguos eliminados.
- [ ] Crear/revisar PA-04 → PA-03 → PA-01 → PA-02 → PA-05 dentro de Solución; mantener OFF.
- [ ] Validar conexiones, propietarios, triggers, rutas allowlisted, concurrencia, retries y permisos mínimos.
- [ ] Cargar `MM_RAW_RECONCILE_API_TOKEN` y probar `get_rawSourceReconcile` en Test Site.
- [ ] Verificar la conciliación real desde Zona Marian con `verifyRawSourceParity`.
- [ ] Activar solo tras aprobación expresa y evidencia por flujo.

## Invariantes

SharePoint observa y registra metadatos técnicos. No modifica ni elimina documentos RAW. Wix/Graph es el transporte de archivos. Sin Premium, PA-02 no hace HTTP. **RELEASE: NO-GO**.
\n\n## Live read-back — 2026-12-18\n\n**Estado de despliegue:** no hay flujos PA-01..PA-05 creados en el entorno Default (inventario admin: 0). El identificador de solución facilitado es un marcador de posición, no un Unique Name válido. La conexión SharePoint sí está Connected como `admin@marianmadrid.es`, ID `shared-sharepointonl-98611efe-c305-41ab-87dd-8cc2d9f2dae1`. No declarar OFF ni referencias vinculadas hasta crear y leer cada flujo.\n\n**IDs físicos actuales (Graph read-back):** Events `60c686d6-bd3e-4701-b5f7-ffd4c543e060`; Reconciliation `819ecc1a-621a-4af7-bb58-f5f028970eb2`; DeadLetter `818151b5-b90f-4835-9121-fe8e262baddf`; Health `b05eea01-5c64-4a66-9d2a-c31b2ce56b2b`; library list ID `e5041520-5d71-46fa-9553-cb2c74faaf01`; canonical drive ID `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`. Previously documented list GUIDs differ; do not build against the old IDs.\n\n**Baseline preserved:** Events=1, Reconciliation=2, DeadLetter=1, Health=1, all `SIM-PA-20261217-01`. PA-02 is `SHAREPOINT_OBSERVATION_ONLY` and must contain no HTTP action. `NoCrawl` is a search crawling/indexing preference, not an ACL or Copilot security control; effective SharePoint permissions provide access control. Its current setting and list ACL inheritance were not re-read in this session.\n\nNo 2027/01 folders were created via connector. Operator local provisioning remains unverified by this session. **RELEASE: NO-GO**.\n