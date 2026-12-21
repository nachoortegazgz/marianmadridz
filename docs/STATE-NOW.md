# Estado actual del proyecto — 2026-12-18

**Repositorio:** `nachoortegazgz/marianmadridz` · **main:** `6bf1a51c02f5b1d514218177544d2e7a7584455f` · **Release:** **NO-GO**.  
Este documento sustituye los snapshots históricos inferiores que mencionen otros HEADs, flags RAW globales, árboles QA, listas inexistentes o flujos antiguos.

## Código integrado en main

- Retirados `RAW_SOURCE_CAPTURE_MODE`, `EXTERNAL_INTEGRATION_READ_ONLY` y el módulo temporal `rawCaptureWindow.web.js`.
- Conservados los gates fiscales/laborales/comerciales de seguridad:
  - `FISCAL_EXTERNAL_INTEGRATION_READ_ONLY = true`
  - `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED = false`
  - `AEAT_TPV_FISCAL_WRITES_ENABLED = false`
  - `LEGACY_CAJAS_FISCAL_WRITES_ENABLED = false`
  - `STAFF_CLOCKING_CONFIG.WRITES_ENABLED = false`
  - `BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED = false`
- El transporte RAW conserva `GRAPH_QA_DELIVERY_ENABLED` y `EXPORT_TARGET_MODE = "QA_SINTETICO"`; estos controles no sustituyen los gates fiscales ni convierten el release en GO.
- `sharePointGraph.js::isAllowedRawFolderPath` valida directamente las diez rutas oficiales: ocho dominios bajo 08, Inventario bajo 06 y Laboral bajo 07.
- `src/backend/http-functions.js::get_rawSourceReconcile` está implementado en main. Falta `MM_RAW_RECONCILE_API_TOKEN` y la prueba autenticada en Test Site.

## SharePoint — hitos físicos completados

Sitio `MarianMadridCumplimiento`; biblioteca `MarianMadrid_RegistroFiscal`.

- [x] Listas `MM_IntegrationEvents` — `0a0f40bc-854b-4082-a6e8-e38a6fef50ac`.
- [x] Listas `MM_IntegrationReconciliation` — `50c0034f-31f1-421f-8534-70cc95d729f1`.
- [x] Listas `MM_IntegrationDeadLetter` — `86ce3f70-3fc9-47fd-b21e-74d4a7750550`.
- [x] Listas `MM_IntegrationHealth` — `5a63166d-599a-42a6-9b31-657ee52aa493`.
- [x] Las cuatro listas están alineadas 1:1 con [SCHEMAS.md](power-automate/SCHEMAS.md), con cuatro índices únicos y herencia de permisos rota.
- [x] Las diez rutas terminales `2026/12` existen y están vacías.
- [ ] Provisionar las diez rutas `2027/01` y verificar su read-back.

## Power Automate

- [x] Todos los flujos antiguos fueron eliminados.
- [ ] Crear/revisar PA-01..PA-05 dentro de una Solución, todos OFF, en orden PA-04 → PA-03 → PA-01 → PA-02 → PA-05.
- [ ] Mantener PA-02 en `SHAREPOINT_OBSERVATION_ONLY` en Business Standard + Power Automate Free: la acción HTTP requiere Premium.
- [ ] La conciliación real Wix ↔ SharePoint a 0 € se ejecuta desde Zona Marian mediante `verifyRawSourceParity`.

## Wix Editor / Secrets / Runtime

- [x] Los cinco `#html*.txt` fueron actualizados manualmente en Wix Editor (Draft).
- [x] 24/24 servicios duales verificados en `ServiciosCatalogo`.
- [x] Seis secretos `MM_GRAPH_*` presentes por nombre.
- [ ] Cargar `MM_FISCAL_ISSUER_CONFIG` (12 claves validadas por `secretAccess.js`).
- [ ] Cargar `MM_RAW_RECONCILE_API_TOKEN`.
- [ ] Verificar `/confirmacion-reserva` si se habilita retorno directo de Cart V2.
- [ ] Ejecutar `wix-preview-sandbox-tpv.yml`: primero `read-only`, después `e2e` con autorización QA, efectos externos protegidos y datos sintéticos.

## GitHub y aceptación

- [ ] PR #1475 continúa en curso; no se modifica desde esta PR documental.
- [ ] Ejecutar y revisar Test Site E2E con read-back de Runtime, CMS y efectos externos.
- [ ] Cerrar hardening SharePoint/Entra: rol `Wix_AppendOnly_SinBorrado`, NoCrawl, MFA y Break Glass.
- [ ] Mantener esta release en **NO-GO** hasta aceptación independiente de todos los gates.

## Límites

CI offline no demuestra sincronización Wix Editor, Runtime, entrega Graph, ACL efectiva, conciliación, pagos ni aceptación AEAT. No publicar, no habilitar producción y no alterar módulos `aeat*.js`.


## Baseline funcional histórica y modelo de caja

**Baseline funcional previo a barreras de seguridad verificado:** `b4c6b495c49b4bcf462686b06608d0c91e8d7220`. Esta referencia histórica no sustituye al HEAD actual ni acredita pruebas online.

El modelo de caja mantiene la misma colección física `MovimientosCaja`. No hay dos colecciones físicas ni una caja unificada. Release comercial permanece **NO-GO**.


## Addendum — M365 / Power Automate live read-back (2026-12-18; supersedes earlier PA/list IDs where different)

- GitHub base inspected: `main` = `0f7472d845a9b7b7519a522d86971a82631c0c9f`; this documentation branch changes only the seven requested Markdown files.
- Authenticated Power Automate environment: `Default-f1524d4e-8509-4e25-b280-dc69d338c1f5`. Admin inventory mode returned **0 flows**. PA-01..PA-05 are therefore **not created** and no OFF state/read-back can be claimed. The supplied `{PEGAR_UNIQUE_NAME_DE_LA_SOLUCION}` is a placeholder, not a solution Unique Name; creation is blocked until the actual Unique Name is supplied.
- SharePoint connection: `shared-sharepointonl-98611efe-c305-41ab-87dd-8cc2d9f2dae1`, Connected, authenticated as `admin@marianmadrid.es`. No flow connection references exist to inspect.
- Live SharePoint list IDs resolved by `list_site_lists` in `MarianMadridCumplimiento`: Events `60c686d6-bd3e-4701-b5f7-ffd4c543e060`; Reconciliation `819ecc1a-621a-4af7-bb58-f5f028970eb2`; DeadLetter `818151b5-b90f-4835-9121-fe8e262baddf`; Health `b05eea01-5c64-4a66-9d2a-c31b2ce56b2b`. These differ from the previously documented IDs `0a0f40bc-854b-4082-a6e8-e38a6fef50ac`, `50c0034f-31f1-421f-8534-70cc95d729f1`, `86ce3f70-3fc9-47fd-b21e-74d4a7750550`, `5a63166d-599a-42a6-9b31-657ee52aa493`. Use the live IDs above for future flow definitions; investigate the discrepancy before any deployment.
- Live library list ID: `e5041520-5d71-46fa-9553-cb2c74faaf01`; canonical drive ID: `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`. The library is `MarianMadrid_RegistroFiscal` in `MarianMadridCumplimiento`.
- Preserved baseline records read back: Events=1, Reconciliation=2, DeadLetter=1, Health=1 (five total), all marked `SIM-PA-20261217-01`. Outcomes: PA-01 `OBSERVED/PATH_PERIOD_UNVERIFIED`; PA-02 `SHAREPOINT_OBSERVATION_ONLY`; PA-03 `INCOMPLETE_EVIDENCE/HASH_NOT_VERIFIABLE_NO_BYTES_READ`; PA-04 `OPEN/SIMULATED_503`; PA-05 `WARNING`. Do not delete or reinterpret as production evidence.
- Operator reports `2027/01` provisioning completed or in progress locally. This session did not inspect the local execution or read back those ten partitions; no folder connector was used.
- Permission inheritance was previously documented as broken on the four lists; this session did not retrieve list-level ACL/role assignments, so treat that detail as prior evidence, not a fresh 2026-12-18 read-back.
- `NoCrawl` controls search crawling/indexing behavior. It is not a security boundary or an anti-Copilot ACL. Access protection depends on effective SharePoint permissions/ACLs. The current `NoCrawl` setting was not read back in this session.
- PA-02 remains manual and `SHAREPOINT_OBSERVATION_ONLY`; no HTTP action or Premium connector is to be added. PA-01..PA-05 remain uncreated, not “created OFF”. **RELEASE: NO-GO**.


## Addendum — Power Automate flows created and read back (2026-12-18)

Solution: `MM_RawSource_Integration` (unmanaged), solution ID `303a157e-b9f6-f111-a2d0-7ced8d413d0f`. Environment: `Default-f1524d4e-8509-4e25-b280-dc69d338c1f5`.

- PA-03 — `28f4d409-9c3b-4db6-1ab0-b3db774c2c03`: created in solution; manual child-flow trigger; validates canonical Documents route and reads file properties only; returns `HASH_NOT_VERIFIABLE` (no content download/hash claim); live read-back state **Stopped**.
- PA-02 — `1025e1f2-d07a-ca1e-3a70-88feb0177d1c`: created in solution; manual trigger with ObservationKey; reads the matching Events row, reads canonical library file properties and writes `SHAREPOINT_OBSERVATION_ONLY` with WixEvidenceAvailable=false; live read-back state **Stopped**. No HTTP/Premium.
- PA-05 — `8634131e-c739-ced0-7ef6-632b81772396`: created in solution; manual snapshot reads Events, Reconciliation and OPEN DeadLetter counts and writes one Health row; live read-back state **Stopped**.
- All three reuse SharePoint connection `shared-sharepointonl-98611efe-c305-41ab-87dd-8cc2d9f2dae1` through solution connection reference `new_sharedsharepointonline_71791`. Admin inventory read-back returned exactly these three flows, all Stopped. No flow was triggered; existing SIM baseline rows were not changed.
- PA-01 remains uncreated: the SharePoint trigger output/path format must be observed before implementing routing and deduplication. PA-04 remains uncreated: its controlled ErrorCode allowlist is not specified in the source contract. Do not invent either contract.
- PA-03 currently does not enforce an approved maximum file size or extension allowlist; that policy is absent from the source docs. It must not be treated as certified document validation.
- PA-05 is a manual snapshot over a maximum of 500 rows per query, not a time-windowed or production health monitor. No execution test has been run.
- Flow creation API initially returned Started for new flows; each was immediately set to Stopped and read back as Stopped. All triggers are manual; none was invoked.
- Release remains **NO-GO**. No Wix publication, production writer, fiscal configuration or existing simulation row was changed.

- PA-03 safe negative-path runtime test: temporarily started, invoked with an invalid DriveId/path and synthetic ObservationKey `QA-PA03-INVALID-ROUTE`; returned HTTP 200 with `Result=REJECTED`, `ErrorCode=DOCUMENT_ROUTE_NOT_ALLOWED`, `FileExists=false`. It was immediately stopped again; no SharePoint action/write was executed. Final read-back remains Stopped.

- SharePoint connection test: `shared-sharepointonl-98611efe-c305-41ab-87dd-8cc2d9f2dae1` returned HTTP 200 / `ok=true`; site discovery included the canonical `MarianMadridCumplimiento` URL. Technical-list read-back after flow creation remains Events=1, Reconciliation=2, DeadLetter=1, Health=1; baseline unchanged.

- PA-02 was hardened with explicit MISSING_EVENT and duplicate-key branches, deterministic ReconciliationKey lookup, and a response for EXISTING; its synthetic negative-path test (`QA-PA02-NONEXISTENT-OBSERVATION`) completed Succeeded with `MISSING_EVENT/OBSERVATION_KEY_NOT_FOUND`. It was immediately stopped. Technical-list counts remained Events=1, Reconciliation=2, DeadLetter=1, Health=1.

- PA-02 final action order now checks the unique ReconciliationKey before reading file properties; existing keys return `EXISTING` without file access. The unique SharePoint column remains the final race guard. Flow read-back remains Stopped.


## Addendum — PA-05 QA runtime execution (2026-12-18)

- PA-05 definition was updated while Stopped so its only write uses `Title=QA-PA05 health snapshot` and `HealthKey=QA-PA05:<UTC timestamp>`. No production-style key is emitted by this test path.
- Manual run `08584039966144063934723146740CU15` was invoked and the flow was immediately stopped again in the same execution sequence. The subsequent live SharePoint read-back of `MM_IntegrationHealth` confirmed item ID 2: `QA-PA05 health snapshot`, `HealthKey=QA-PA05:20261218T161112199Z`, `ObservedCount=1`, `ErrorCount=0`, `OpenDeadLetterCount=1`, `HealthStatus=ERROR`. Existing SIM item ID 1 was preserved unchanged.
- The ERROR is explained by the one open simulated DeadLetter; it is not evidence of a production incident. The row is a QA test artifact in the canonical Health list, not a parallel QA list.
- The FlowStudio MCP monthly call allowance was exhausted immediately after this invocation. Therefore the exact Power Automate run terminal status and final flow state could not be read back through FlowStudio. The SharePoint row proves the write completed; the stop operation returned currentState=Stopped before the quota was reached. Recheck run status and Stopped state when FlowStudio access is restored.
- No other baseline row was modified. Release remains **NO-GO**.


## Addendum — Wix TPV closeout verification (2026-12-18)

- Authenticated Site Context confirms Marian Madrid Peluquería y Estética is Draft, classic Editor, Velo enabled; site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`. It does not expose a Preview URL or prove Sandbox selection.
- Read-only Wix REST inventory: 45 collections. `CajaActual`=1 (`PRUEBA`, `OPEN`); `TransaccionesTPV`=1 (`PRUEBA`, `SIMULATED`); `MovimientosCaja`=1 (`ENTRADA_SIMULADA`); `AeatFiscalLedger`=0; `AeatFiscalOutbox`=0.
- `TransaccionesTPV` lacks QA fields `environment`, `fixtureId`, `testRunId`, `commitSha` present in other TPV schemas. QA propagation is not accepted.
- No `ProcessedEvents` collection exists in the inspected inventory. No parallel collection was created; verify the existing unique-key/idempotency implementation before any change.
- Wix Payments is installed. Payments REST returned 8 historical transactions, including one approved Wix Pay credit-card transaction. Current provider connection state is not exposed by this evidence; real gateway disconnection is NOT VERIFIED and blocks writes.
- Official Wix docs distinguish Editor Preview (optional Sandbox collections; Preview role is Admin) from Test Site (`?rc=test-site`, shared CMS database with Published). Some Wix App collections are Live-only. Therefore Test Site is not CMS isolation and Preview Admin does not prove Member/no-Staff authorization.
- No Wix mutation, payment, Preview E2E, CMS write/read-back, concurrency, Ticket Z, bridge handshake, deployment or publication was executed.
- Full evidence: [WIX-TPV-RUNTIME-VERIFICATION-2026-12-18](WIX-TPV-RUNTIME-VERIFICATION-2026-12-18.md). Release remains **NO-GO**.


## Addendum — revisión de PR y limpieza (2026-12-19)

- PR #1487 fusionada: `0a469c2536d4d539370270655ed81c168d6e0b29`. El worker AEAT inicializa PostgreSQL aunque el transporte esté deshabilitado; no reclama jobs, no carga TLS ni hace HTTP mientras el switch sea false. Backend quality, tests AEAT y Gitleaks: SUCCESS.
- PR #1482 y #1484 siguen abiertas. CI offline y Gitleaks pasan, pero ambas requieren Wix Runtime autenticado y aceptación; no se fusionan.
- Revisión estática: no se borró `tpvAdminMigrations.web.js` porque es una vía administrativa explícita, aunque no tenga call site frontend localizado. Las restricciones append-only de ledgers y los hooks CMS independientes siguen vigentes; no son evidencia de un bloqueo obsoleto de agenda.
- Sin cambios adicionales en código Wix, CMS, agenda, permisos, secretos, automatizaciones ni M365. Sin Runtime E2E ni escrituras CMS. Release **NO-GO**.
- Evidencia detallada: [auditoría de PR y limpieza](audits/2026-12-19-pr-review-and-cleanup.md) y [DELETED.md](../DELETED.md).


## Addendum — verificación autónoma Wix y saneamiento de sesiones (2026-12-19, 00:32 UTC)

- HEAD `main`: `4c8114b86027dbf0d6992749ddf36eb54d6dc790`. PR abiertas: 0.
- Eliminados del árbol actual `tpv-staff.json` y `tpv-nonstaff.json` (commits `be739d0cc61427086b09de40eb248ce6ad5641ad` y `4467db565c869921135706696bbb3084e7265ed9`). Ambos paths devuelven 404. Esto NO purga sus blobs de commits/refs históricos.
- Se corrigió `.github/workflows/secret-scan.yml`: el Gitleaks Action en push ejecuta `--log-opts=-1` (solo el commit del push); se añadió `gitleaks git --log-opts="--all"` para escanear todas las refs alcanzables. Run `50418725323`: delta scan SUCCESS; escaneo explícito de historial FAIL, 27 hallazgos. No reutilizar sesiones expuestas; revocar/rotar y coordinar purga de historia en todas las refs.
- Wix Site Context read-back: sitio `188bed94-177c-4bc9-a9f0-35080d874f3e`, Draft, Velo enabled. Inventario CMS: 45 colecciones.
- Wix CMS query read-only (conteo total): `CajaActual` 0; `MovimientosCaja` 0; `TransaccionesTPV` 0; `CitasF2` 0; `ControlOperativo` 0; `HistoricoCierresZ` 0; `RegistrosHorariosStaff` 0; `ServiciosCatalogo` 95; `ComplementosCatalogo` 36; `MapaStaff` 7; `Bookings/Services` 94; `Bookings/Staff` 3; `Bookings/Schedule` 94. `ProcessedEvents` no existe (WDE0025). No se devolvieron registros personales ni se hicieron writes.
- Estos conteos proceden de Wix Data API a nivel de sitio; no demuestran selección de Sandbox ni aislamiento respecto a Published. No crear la caja de 300 EUR ni insertar fixtures mientras el destino de escritura no esté demostrado como aislado: Test Site comparte CMS con Published.
- No se ha ejecutado E2E Wix/Playwright ni escritura CMS. Backend offline quality gates del HEAD actual siguen IN_PROGRESS en run `50418725518`; no reportar PASS hasta terminal.
- Evidencia y límites: el inventario y conteos son read-only; el Gitleaks full-history scan detecta exposición histórica aunque los JSON ya no estén en el árbol actual. Release sigue NO-GO.

## Read-only revalidación externa — 2026-12-21

### Wix CMS
- [Runtime API verificado] Site `188bed94-177c-4bc9-a9f0-35080d874f3e`: `GET /wix-data/v2/collections` respondió HTTP 200 y devolvió 45 colecciones (16 NATIVE y 29 WIX_APP).
- [Runtime API verificado] Permisos de las 16 colecciones NATIVE consultados mediante `GET /wix-data/v1/permissions?data_collection_id=...`.
- `PRIVILEGED` en las 13 colecciones: AeatFiscalLedger, AeatFiscalOutbox, CajaActual, CitasF2, ControlOperativo, HistoricoCierresZ, LibroAsientosContablesDetalle, MapaStaff, MovimientosCaja, RawSourceOutbox, RegistroIntegracion, RegistrosHorariosStaff y TransaccionesTPV.
- `CMS_EDITOR` en ComplementosCatalogo, ConfigRegistroJornada y ServiciosCatalogo.
- No se cambiaron permisos. Estas respuestas describen permisos de colección, no pruebas de identidad USER/MEMBER ni autorización backend efectiva.

### SharePoint
- [Graph delegated read verificado] Sitio `MarianMadridCumplimiento`, biblioteca `MarianMadrid_RegistroFiscal`; lectura de raíz devolvió las ocho carpetas 01–08. Esto corrige los inventarios anteriores que afirmaban que 05 y 07 no existían.
- [Graph delegated read verificado] Existe `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw` y contiene ocho subcarpetas funcionales (Reservas, Pedidos, Pagos_Transacciones, TPV, Caja_Movimientos, Devoluciones_Reembolsos, Facturas y Documentos), además de un archivo QA alternativo.
- [Graph ACL verificado] En la carpeta RAW: grupo Integrantes con rol `read`; Admin Marian Madrid y Marian Madrid con rol `write`; grupo Propietarios con rol `owner`.
- [Graph delegated read verificado] La conexión `marian@` enumeró correctamente el contenido de la carpeta RAW.
- No se realizaron escrituras, borrados ni cambios ACL. No se verificó la identidad de la aplicación Graph usada por Wix ni su permiso app-only/read-back desde el backend.


## Revalidación de implementación — 2026-12-21 (PR #1499)

- [Verificado en código] El scope CMS Draft se sustituyó por un lease durable en `ControlOperativo`, reutilizando claims con clave determinista, expiración, fencing por versión y liberación en `finally`. No depende de memoria local de una instancia Wix.
- [Verificado en código] Los hooks de datos usan autorización asíncrona; los tests offline esperan sus promesas.
- [Verificado contra documentación oficial Wix] `beforeRemove(itemId, context)` recibe el ID como string, no el objeto CMS. Se corrigieron los hooks propios que correlacionan scopes REMOVE y se añadió un test contractual de las firmas.
- [CI GitHub verificado] En HEAD `eda1d09f4b060383e2cc829a8c096bff7ef33b54`: Backend quality gates SUCCESS (run 50902926793) y Markdown local links SUCCESS (run 50902926902). Las capas 1 y 2, suite offline completa, tests P0 modificados y ESLint terminaron SUCCESS.
- [No comprobado] Wix Preview/Runtime autenticado, concurrencia real entre instancias, expiración real del lease y permisos efectivos USER/MEMBER.
- [No resuelto] No se ha acreditado una API server-side Velo soportada para obtener Site ID y estado Published/Draft del runtime. El estado Draft mostrado por GetSiteContext no es por sí solo un gate de publicación. La release sigue NO-GO.

PR #1499 permanece abierta y sin fusionar. Esta revalidación no modifica permisos CMS ni colecciones Wix Apps.
