# FAILURES

## Corte verificado — 2026-12-24

- **Base de esta actualización:** `main` @ `54862e268a6d77b3d8de28468ca62fea9b0b895a`; PRs #1746/#1747 documentales. Base funcional: `d63053884cbd16fb2a843727118cdead751c2a9f`.
- **CI:** Documentation quality PASS (run `51538683172`); Backend offline quality gates PASS (run `51538683196`); Wix platform guards PASS sobre la última base funcional (run `51536324955`).
- **Código:** globals ES2021 declarados localmente en cuatro módulos; hooks huérfanos de catálogo retirados y cubiertos por test contractual.
- **Wix:** GetSiteContext actualizado 2026-12-24 07:25 devuelve Draft, Editor clásico y Velo activo; no confirma sincronización del SHA al Editor ni la ejecución de los módulos.
- **Deployment:** último log comunicado indica Status Success pero conserva diagnósticos. No se verificó un deployment posterior limpio.
- **Runtime:** E2E autenticado no ejecutado. Test Site usa CMS LIVE compartido y el workflow TPV es read-only. No se leyeron storage states ni se hicieron escrituras de negocio.
- **SharePoint:** QA_Annotations 2026/12 y 2027/01 y la ruta 05_Paquetes_Gestoria_Trimestral/2026/T4 verificadas por read-back de carpetas en MarianMadrid_RegistroFiscal; T4 está vacía y 2026-T4 permanece intacta. Roles visibles owner/read/write no acreditan el principal app-only ni Sites.Selected. Sync deshabilitado; sin upload/checksum/read-back de artefacto ni avance de cursor.
- **Límites:** AEAT TEST_EXTERNAL; escrituras fiscales/comunicaciones externas y fichaje desactivados.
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
