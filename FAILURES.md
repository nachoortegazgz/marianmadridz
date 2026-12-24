# FAILURES

## Corte verificado — 2026-12-24 · main @ 17f28ce7552b3d28a79da04b409a4d646fb3d798

- PR #1725, #1731, #1734 y #1735 integradas; #1732 duplicada cerrada.
- **CI main:** Wix platform guards SUCCESS (51536324955), Documentation quality SUCCESS (51536324904), Backend offline quality gates SUCCESS (51536325004). La baseline funcional b88f468 tuvo además AEAT validator/gateway SUCCESS (4/4).
- **Wix deployment:** 6c367723-6d4e-4300-9a68-667f64f3b781, Status Success, Error count 5; el fragmento recibido incluye no-undef BigInt. El fix por fichero de BigInt/globalThis y los fixes de FIELD_TRACE_ID/scope de fiscalRecipient están en main. No hay evidencia de sincronización al Editor ni de deployment posterior con cero errores.
- **CMS / Runtime:** Test Site usa CMS LIVE compartido. E2E autenticado NOT RUN; no se leyó storage state ni se ejecutaron writers de negocio.
- **SharePoint:** biblioteca canónica verificada; QA_Annotations 2026/12 y 2027/01 verificadas. Ruta 05_Paquetes_Gestoria_Trimestral/2026/T4 creada con carpetas vacías y read-back confirmado; ningún artefacto subido ni cursor avanzado. SHAREPOINT_SYNC_CONFIG.ENABLED=false.
- **AEAT:** TEST_EXTERNAL; sin aprobación de producción, escrituras fiscales ni comunicaciones externas. Fichaje write desactivado.
- **Conclusión:** no hay fallo Runtime nuevo reproducido; aceptación funcional Runtime pendiente. RELEASE NO-GO.
## Reproduced Runtime failures
None evidenced in this iteration. No Test Site execution was performed; static findings are not relabelled as Runtime failures.

## Static findings requiring disposition
- `tpvAdminMigrations.web.js`: two explicitly administrative webMethods; repository search finds no frontend/automation call site. Classified as manual administrative invocation, not orphaned. Runtime use remains unverified.
- `events.js`: Wix-managed Bookings/eCommerce handlers remain exported. `RAW_SOURCE_CAPTURE_MODE="disabled"` disables RAW capture only; it is not an event-handler kill switch.

## Runtime acceptance still outstanding
- Authenticated Wix Test Site read-only E2E and SHA read-back.
- Wix Test Site write E2E with QA-prefixed synthetic records, only after CMS isolation and side-effect controls are confirmed.
- Runtime authorization, persistence/read-back, idempotency and event delivery evidence.


## Wix TPV closeout — verified environment and blockers (2026-12-18)

- Site Context confirms Draft/classic Editor/Velo, but not Preview URL or Sandbox selection.
- Editor Preview can use optional Sandbox collections and runs as Admin; it cannot prove Member/no-Staff authorization.
- Test Site (`?rc=test-site`) shares CMS collections with Published; writes affect both. Some Wix App collections are Live-only.
- Wix Payments is installed and historical approved card payment exists; current provider disconnection is not verified. Do not execute writes until Dashboard confirms provider state and external effects are guarded.
- `TransaccionesTPV` lacks QA marker metadata fields; QA propagation remains unverified. No `ProcessedEvents` collection was found; do not create a parallel collection.
- This is a configuration/evidence blocker, not a reproduced Runtime failure. No Runtime E2E was executed.
- Evidence: [docs/WIX-TPV-RUNTIME-VERIFICATION-2026-12-18.md](docs/WIX-TPV-RUNTIME-VERIFICATION-2026-12-18.md).


## Revisión 2026-12-19

- PR #1487 integrada con tres controles CI en SUCCESS. El worker permanece inactivo mientras `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false`; no hay Runtime AEAT ni Wix probado por este cambio.
- PR #1482 y #1484: CI offline/Gitleaks SUCCESS; Runtime Wix autenticado pendiente. Se mantienen abiertas.
- La referencia histórica a `RAW_SOURCE_CAPTURE_MODE` como gate runtime no debe usarse: los latches globales y `rawCaptureWindow.web.js` ya fueron retirados de main. Ver [STATE-NOW](docs/STATE-NOW.md).
- `tpvAdminMigrations.web.js` no se clasifica como código muerto: endpoints administrativos explícitos, sin call site frontend localizado; uso manual no descartado.
- Las políticas append-only y hooks CMS no se han modificado; no hay test Runtime que acredite que el bloqueo observado afecta a las colecciones editables de agenda.

- `CitasF2_beforeRemove` unconditionally throws `FISCAL_VIOLATION` via `_blockCitasF2Remove`; unlike the other Draft-maintenance hooks, it does not call `authorizeCmsDraftHook`. `CitasF2` is included in `CMS_DRAFT_OWN_COLLECTIONS`, and `removeDraftCmsItem` reaches `adminDraftRemoveItem` → elevated Wix Data remove, so the intended Draft maintenance route is statically blocked by this hook. `CitasF2` currently has 0 items in the Wix read-only count; this is not yet a reproduced Runtime failure. Do not remove the guard until a safe isolated reproduction/test exists.
