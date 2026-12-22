# STATE-NOW — estado operativo vigente

**Reconciliación:** 2026-12-23. Esta página contiene únicamente el estado vigente observado. Los snapshots anteriores se conservan en [archive](archive/STATE-NOW-2026-12-23-pre-reconciliation.md); no deben usarse como estado actual.

## GitHub y CI

- Repositorio: `nachoortegazgz/marianmadridz`.
- **main HEAD verificado:** `377b98068e953a5c819a209fc16d02a8817bb1e9`.
- PR #1617 y #1619 integradas mediante squash. PR #1621 integró la reconciliación anterior.
- PR #1620 permanece abierta y no debe integrarse: introduce `wix-members-backend`, módulo legacy incompatible con el contrato SDK V2 del proyecto. La alternativa backend V2 para validar los roles personalizados no está acreditada. Issue #1616 sigue abierta.
- PR #1622 incorpora reconciliación documental y retirada del lint duplicado; head `b05a13ed87cc562bbaacb05aee58708e5dae9df8`, base main `377b98068e953a5c819a209fc16d02a8817bb1e9`, checks Backend offline y Documentation quality SUCCESS. Sigue OPEN, no integrada.
- No se ha modificado `main` directamente.


## Invariantes de arquitectura preservadas

- **Baseline funcional previo a barreras de seguridad verificado:** `b4c6b495c49b4bcf462686b06608d0c91e8d7220`. Es una referencia funcional histórica, no el HEAD actual ni evidencia de Runtime.
- La topología canónica de caja utiliza la misma colección física `MovimientosCaja`. No hay dos colecciones físicas ni una caja unificada.
- Release comercial permanece **NO-GO**.

## Evidencia de pruebas

- **CI offline/mocks — PASS sobre el diff de PR #1622:** Backend offline quality gates, run [#51199677057](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51199677057), SHA `b05a13ed87cc562bbaacb05aee58708e5dae9df8`. Layer 1: 57 suites / 738 tests; Layer 2: 43 suites / 379 tests; suite completa: 184 suites / 1.490 tests; 0 fallos. Tests P0 modificados, verificadores SDK Wix Cart/Transactions/TPV y ESLint SUCCESS. Documentation quality run [#51199676752](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51199676752) SUCCESS. Los recuentos de capas se solapan con la suite completa y no deben sumarse.
- El harness `src/backend/tests/loader.mjs` sustituye módulos Wix por dobles para ejecutar el backend real offline. `run-all.mjs`, `run-layer1.mjs` y `run-layer2.mjs` son runners offline; sus PASS no acreditan Wix Runtime.
- **Wix Preview read-only — NOT RUN:** el workflow `.github/workflows/wix-preview-readonly-battery.yml` está preparado para TPV autenticado y Bookings availability en lectura. No se ha podido lanzar desde esta conexión y no se ha verificado aquí la disponibilidad del secreto `WIX_TPV_STORAGE_STATE_JSON`.
- **Runtime E2E con escrituras — BLOCKED:** no se han ejecutado reservas, pedidos, pagos, movimientos de caja, cierres ni escrituras CMS.

## Wix tenant y datos observados

- Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`: Wix Editor clásico, Velo activo, estado Draft, zona horaria Europe/Madrid. No se ha publicado ni desplegado.
- Siete automatizaciones preinstaladas permanecen ACTIVE con `disableStatusChange=true`; incluyen emails y notificaciones. No se han disparado eventos ni cambiado automatizaciones.
- Lectura CMS read-only del 2026-12-23:
  - `CajaActual`: 0 elementos.
  - `ControlOperativo`: 1 `RATE_LIMIT/ACTIVE`, 0 `COMPENSATION`.
  - `MovimientosCaja`: 1 registro sintético QA no conforme.
  - `HistoricoCierresZ`: 0.
  - `LibroAsientosContablesDetalle`: 0.
  - `AeatFiscalLedger` y `AeatFiscalOutbox`: 0.
  - `QAE2ESimulaciones`: 8 anotaciones sintéticas no conformes.
- Los nueve registros no conformes no se han editado ni borrado. No se consideran evidencia Runtime; su retirada requiere un procedimiento de mantenimiento aprobado y verificable. Issues #1403 y #416 siguen abiertas.
- Wix App collections (Bookings/Orders/Payments) permanecen en LIVE; CMS Sandbox no está confirmado visualmente. No inferir aislamiento por estar en Editor Preview.

## Bloqueos y decisión de release

- TPV: guard backend existente se conserva. El requisito de roles personalizados Wix en backend sigue bloqueado por ausencia de API SDK V2 acreditada (#1616). Pruebas de identidad Runtime NOT RUN.
- Caja: concurrencia Runtime pendiente (#525); `CajaActual` está vacía.
- Automatizaciones y efectos externos: siete automatizaciones activas impiden considerar seguro un E2E que pueda generar eventos (#520).
- Reservas duales: lifecycle nativo F2 tras pago F1 y checkout Bookings en entorno de prueba válido no demostrados (#1204, #1210, #1212).
- M365/SharePoint: writer Graph, upload/read-back y conciliación E2E no certificados (#173).
- AEAT/Veri*Factu: fuera del MVP operativo; producción fiscal, writers y remisiones permanecen bloqueados. No se ha ejecutado ningún proceso fiscal.
- **Release: NO-GO.** No publicar, habilitar cobros, notificaciones, automatizaciones externas, escritores fiscales ni sincronización M365.

## Próximas acciones seguras

1. Ejecutar manualmente el workflow Preview read-only con sesión autenticada válida y conservar informe anonimizado.
2. Resolver el contrato de autorización TPV con API oficial SDK V2 o decisión arquitectónica explícita; no introducir módulo legacy ni claims frontend.
3. Diseñar y aprobar el tratamiento auditable de los nueve registros sintéticos no conformes; no borrarlos por heurística.
4. Neutralizar mediante mecanismo soportado los efectos externos y confirmar el data plane antes de cualquier prueba con escritura.
5. Mantener las suites offline; ampliar pruebas específicas solo cuando cubran una regresión reproducible o un contrato sin cobertura.

**Regla de evidencia:** indicar siempre SHA, workflow/run, entorno, identidad y alcance. CI no equivale a Runtime; Runtime sin read-back no demuestra persistencia; ninguna de estas capas autoriza por sí sola el release.
