# FAILURES

## Corte verificado — 2026-12-24 · main@915401796081cdbe79299c884ce9798bfc360505

- **Base de esta actualización:** `main` @ `915401796081cdbe79299c884ce9798bfc360505`; PR #1751/#1752/#1754 integradas. CI exacto de PR #1752 y del merge SHA SUCCESS; Backend quality gates y Markdown local links SUCCESS en este HEAD.
- **CI:** Backend offline PASS (run `51538683196`) y Documentation quality PASS (run `51538683172`); Wix platform guards PASS sobre la última base funcional (run `51536324955`).
- **Código:** CMS propio usa DAL ordinario sin mantenimiento Draft ni CRUD paralelo; tests y contratos activos alineados. Se conservan validaciones, hooks, append-only y singleton.
- **Wix:** GetSiteContext actualizado 2026-12-24 confirma Published, Editor clásico y Velo activo; no confirma sincronización del SHA al Editor ni la ejecución de los módulos.
- **Deployment:** último log comunicado indica Status Success pero conserva diagnósticos. No se verificó un deployment posterior limpio.
- **Runtime:** E2E autenticado no ejecutado. Test Site usa CMS LIVE compartido y el workflow TPV es read-only. No se leyeron storage states ni se hicieron escrituras de negocio.
- **SharePoint:** Graph read-back confirma `QA_Annotations/2026/12` y `/2027/01` (ambas vacías). `05_Paquetes_Gestoria_Trimestral/2026/T4` devuelve NOT FOUND; solo existe la ruta distinta `2026-T4`, con tres subcarpetas vacías. No se hicieron escrituras, uploads ni avances de cursor; sync deshabilitado.
- **Límites:** AEAT TEST_EXTERNAL; escrituras fiscales/comunicaciones externas y fichaje desactivados.
- **CMS Draft:** PR #1723/#1726/#1752 integradas; CI exacto SUCCESS. Runtime de anotaciones/permisos y sincronización Editor NOT RUN.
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

- **Hallazgo histórico retirado — mantenimiento CMS Draft:** la ruta administrativa Draft descrita en auditorías anteriores ya no forma parte del diseño activo y sus módulos/guards fueron retirados por PR #1723. No modificar el hook de `CitasF2` para recrear esa ruta: su política de borrado y las reglas de dominio vigentes se evalúan exclusivamente mediante el flujo CMS ordinario. La existencia de una protección de borrado no es evidencia de un bloqueo Draft residual.
