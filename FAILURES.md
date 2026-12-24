# FAILURES

## Corte verificado — 2026-12-24 · main@bd344ca8a3b57e2cdf0476bcbbfee41f4cf12c8e

- **GitHub:** PR #1764 integrada. No hay PR abiertas en el corte. CI post-merge exacto: Backend offline quality gates SUCCESS (51561775999) y Documentation quality SUCCESS (51561776120).
- **Wix:** GetSiteContext consultado ahora devuelve MARIAN MADRID **Draft**, Editor clásico y Velo activo (actualizado 08:49). Esta lectura actual sustituye la observación Published histórica de #1212. No se verificó SHA sincronizado en Editor ni Runtime.
- **CMS:** Test Site comparte las colecciones propias LIVE. Snapshot read-only #1640 (07:43): CajaActual 0; MovimientosCaja 1 sintético no proyectado; TransaccionesTPV 8 simuladas; HistoricoCierresZ 0; ControlOperativo 37 (33 webhook completados, 3 rate limit activos, 1 alerta abierta); QAE2ESimulaciones 11. No mutar ni reclasificar las evidencias.
- **SharePoint:** sync general y QA annotations deshabilitados en código; no hubo Graph upload/read-back ni cursor advancement. No crear carpetas automáticamente.
- **AEAT:** TEST_EXTERNAL; PRODUCTION_APPROVED=false; escrituras fiscales y comunicaciones externas deshabilitadas. Fichajes deshabilitados.
- **CI:** suite offline, tests P0 modificados, contratos SDK Wix eCommerce Cart/Transactions, SDK TPV y ESLint pasaron en PR #1764; el CI post-merge de main también terminó SUCCESS. No equivale a Wix Runtime.
- **Runtime:** E2E autenticado no ejecutado. No se observó un fallo Runtime nuevo en este corte; los bloqueos descritos abajo son evidencia/entorno pendientes, no fallos reproducidos.
- **Gobierno Git:** Branch API devuelve `protected=false` para `main`. No se cambió la protección en esta intervención.

## Reproduced Runtime failures

None evidenced in this iteration. No Test Site execution was performed; static findings are not relabelled as Runtime failures.

## Static findings requiring disposition

- `tpvAdminMigrations.web.js`: dos WebMethods explícitamente administrativos; búsqueda del repositorio sin call site frontend/automation. Clasificados como invocación administrativa manual, no código huérfano. Uso Runtime no verificado.
- `events.js`: handlers Wix Bookings/eCommerce permanecen exportados. No confundir la desactivación de captura RAW con desactivar los handlers.
- `src/backend/exports/sharePointSync.js`: la paginación CMS y Bookings V2, cursores separados de caja, checkpoint por página, límite temporal y reanudación tienen cobertura offline. La entrega Graph y ACL física siguen sin aceptación Runtime.

## Runtime acceptance still outstanding

- E2E autenticado Wix Preview/Test Site read-only y verificación de SHA cargado.
- No ejecutar escrituras en Test Site mientras CMS propio siga compartido con LIVE.
- Verificación Runtime de autorización, persistencia/read-back, idempotencia y entrega de eventos en un entorno que no produzca efectos externos.
- Graph preflight y upload/read-back solo tras verificar ruta/ACL y habilitación explícita del dominio QA; los flags permanecen desactivados.

## Wix TPV closeout — verified environment and blockers (2026-12-18)

- Site Context confirma Draft/classic Editor/Velo, pero no URL Preview ni selección Sandbox.
- Editor Preview puede usar colecciones Sandbox opcionales y se ejecuta como Admin; no demuestra autorización Member/no-Staff.
- Test Site (`?rc=test-site`) comparte colecciones CMS con Published; las escrituras afectan a ambos. Algunas colecciones de Wix Apps son solo Live.
- Wix Payments está instalado y existe un pago aprobado histórico; el estado actual de desconexión del proveedor no está verificado. No ejecutar escrituras hasta que Dashboard confirme estado del proveedor y los efectos externos estén protegidos.
- `TransaccionesTPV` carecía de campos metadata QA; la propagación QA no estaba verificada. No se encontró colección `ProcessedEvents`; no crear una colección paralela.
- Es un bloqueo de configuración/evidencia, no un fallo Runtime reproducido. No se ejecutó E2E Runtime.
- Evidencia: [docs/WIX-TPV-RUNTIME-VERIFICATION-2026-12-18.md](docs/WIX-TPV-RUNTIME-VERIFICATION-2026-12-18.md).

## Revisión 2026-12-19

- PR #1487 integrada con tres controles CI en SUCCESS. El worker permanece inactivo mientras `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false`; no hay Runtime AEAT ni Wix probado por este cambio.
- PR #1482 y #1484: CI offline/Gitleaks SUCCESS; Runtime Wix autenticado pendiente.
- Los latches globales `RAW_SOURCE_CAPTURE_MODE` y `EXTERNAL_INTEGRATION_READ_ONLY` y `rawCaptureWindow.web.js` ya fueron retirados de main. No citarlos como gates Runtime vigentes; ver [STATE-NOW](docs/STATE-NOW.md).
- `tpvAdminMigrations.web.js` no se clasifica como código muerto: endpoints administrativos explícitos, sin call site frontend localizado; uso manual no descartado.
- Las políticas append-only y hooks CMS no se han modificado; no hay test Runtime que acredite que el bloqueo observado afecta a las colecciones editables de agenda.
- **Hallazgo histórico retirado — mantenimiento CMS Draft:** la ruta administrativa Draft descrita en auditorías anteriores ya no forma parte del diseño activo y sus módulos/guards fueron retirados por PR #1723. No modificar el hook de `CitasF2` para recrear esa ruta: su política de borrado y las reglas de dominio vigentes se evalúan exclusivamente mediante el flujo CMS ordinario.
