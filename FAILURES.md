# FAILURES

## Corte verificado — 2026-12-24 · baseline funcional @ b88f468b30684533f8418e70622e3d083946ee2a; main documental @ fa137946e8984273ad4a0700acfb66bba5fb1fa8

- PR #1731 y #1725 integradas. Backend offline, AEAT validator/gateway, Documentation quality y Wix platform guards: 4/4 SUCCESS sobre la baseline funcional b88f468.
- En main @ 1cf6f5a, Documentation quality SUCCESS (run 51535173357); Backend offline run 51535173364 CANCELLED. PR #1734 solo corrigió la etiqueta documental de baseline.
- Deployment Wix comunicado: 6c367723-6d4e-4300-9a68-667f64f3b781, Status Success, Error count 5; el fragmento disponible muestra no-undef BigInt. La directiva `/* global BigInt */` y los ajustes relacionados están integrados en b88f468; falta sincronizar/verificar el código del Editor y repetir el deployment para confirmar cero diagnósticos.
- Hooks `beforeRemove` huérfanos de catálogo retirados por #1731; validaciones ordinarias y append-only permanecen.
- AEAT permanece en TEST_EXTERNAL, sin aprobación de producción, escrituras fiscales ni comunicaciones externas. El exportador fiscal C3 falla cerrado antes de leer datos o llamar a Graph.
- `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; el cron no ejecuta exportaciones. En la biblioteca canónica se verificaron QA_Annotations 2026/12 y 2027/01 y se provisionó/read-back `05_Paquetes_Gestoria_Trimestral/2026/T4` vacío. No se ha subido ningún artefacto ni avanzado cursor.
- Wix Test Site Runtime E2E: NOT RUN. No hay fallo Runtime reproducido en este corte; CMS LIVE compartido, por lo que no se autoriza E2E de escritura.
- Sincronización del código al Editor Wix: no verificada.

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
