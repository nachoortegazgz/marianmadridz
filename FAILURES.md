# FAILURES

## Corte verificado — 2026-12-24

- **`main` actual en este corte:** `816c9af662a43fdc395c8bb08446ea08a049cf3c` (PR #1740 y #1742 documentales integradas). Base de código funcional: `17f28ce7552b3d28a79da04b409a4d646fb3d798`; PR #1725 y #1731 integradas; PR #1732 duplicada cerrada.
- **Cambios de código recientes:** globals ES2021 declarados localmente en los cuatro módulos afectados; hooks huérfanos de catálogo retirados y cubiertos por test contractual.
- **CI de `main` @ `816c9af`:** Documentation quality y Backend offline quality gates PASS (runs `51537702299`, `51537702221`); Wix platform guards PASS sobre la base de código `17f28ce` (run `51536324955`).
- **Runtime Wix:** no ejecutado. GetSiteContext actualizado el 2026-12-24 07:25 devuelve el sitio en estado Draft, Editor clásico y Velo activo; no confirma la sincronización del SHA al Editor ni la ejecución de los módulos.
- **Seguridad de pruebas:** Test Site usa CMS LIVE compartido. El workflow TPV es read-only. No se ejecutaron escrituras de negocio, pagos, reservas ni notificaciones.
- **Límites:** AEAT TEST_EXTERNAL; escrituras fiscales y comunicaciones externas desactivadas. Fichaje write desactivado. SharePoint sync deshabilitado.
- **Conclusión:** no hay fallo Runtime nuevo reproducido; la aceptación Runtime sigue pendiente. RELEASE NO-GO.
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
