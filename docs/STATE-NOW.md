# ESTADO CONSOLIDADO — 2026-12-31 (post PR #2300)

**main HEAD verificado:** `265cd1e4ce4f9c35f7296a79b23c0dd064b98fb1`.
**Último baseline funcional TPV corregido:** `265cd1e4ce4f9c35f7296a79b23c0dd064b98fb1` (PR #2300).
**PR abiertas al corte:** **1 (#2304)**. **Issues abiertas:** 32 (último recuento documental; no reconsultado en este corte). **RELEASE: NO-GO.**

## GitHub y CI

- PR #2300: MERGED; commit integrado `265cd1e4ce4f9c35f7296a79b23c0dd064b98fb1`. Corrección de `operationTimestamp` en `src/backend/tpv/tpvVentas.web.js`: una única instancia `new Date()` alimenta metadatos de venta y fechas de payment intents.
- CI exacto del SHA #2300: Wix platform guards [52898537115](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52898537115) y Backend offline quality gates [52898537118](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52898537118): SUCCESS.
- PR #2304: abierta; añade 6 líneas de aserción contractual en `src/backend/tests/tpv.transacciones.schema.contract.test.mjs` para proteger la inicialización y reutilización del timestamp. No fusionada en este corte: no se pudo obtener y verificar el head SHA ni los checks propios de la PR mediante las lecturas disponibles. No atribuirle PASS.
- Consulta GitHub de PR abiertas: una PR (#2304).

- PR #2293: MERGED en `75a065040a33759c3993ecd241a49e50e8a68b45`.
- PR #2292: MERGED en `b82e90f14de7989912c5fb930a6990121fe1dd4f`.
- PR #2294: MERGED en `629cb96bb0ffa4799b304bd5293b9e55e35ecd4e`.
- PR #2295: MERGED en `59e2ae255076f025fb8c0940555434ab01b1e868`.
- PR #2297: MERGED en `3375b4aaf5ecd2023f79608843df71c7775c5593`.
- PR #2296: cerrada sin merge, supersedida por #2297.
- Consulta GitHub API `GET /pulls?state=open` tras #2297: **0 PR abiertas**.
- CI post-merge exacto de `3375b4aaf5ecd2023f79608843df71c7775c5593`: Backend [52897665837](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52897665837) y Documentation [52897665876](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52897665876): SUCCESS.
- Wix platform guards: último PASS del baseline funcional `7cf91d1...` (run 52893779283); no se reejecutó en commits exclusivamente documentales.
- Protección de `main`: no verificada; último registro disponible HTTP 403 al consultar branch protection.

## Cambios funcionales ya integrados

- Reservas: ventana 15 días desde mañana, máximo 3 add-ons y NO_FEE con pago ONLINE solo si Wix declara `online=true`.
- Pricing Plans retirado del flujo público de reservas; la dependencia en lockfiles Wix y la validación del registro legado quedan como deuda delimitada.
- Generación automática de marcadores QA, prefijado y writer CMS QA retirados; la clasificación de nuevas operaciones corresponde al operador humano.
- TPV: contrato V1 de pagos, capacidades UI por rol y mejoras de accesibilidad.
- Canon, quick reference, matriz de trazabilidad y handoff actualizados para no invocar colecciones ni writers QA retirados.

## Invariantes de código

- `AEAT_TPV_FISCAL_WRITES_ENABLED=false`.
- `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false`; único entorno permitido `TEST_EXTERNAL`.
- `SHAREPOINT_SYNC_CONFIG.ENABLED=false`.
- `EXECUTION_TRACES_SYNC_ENABLED=false`.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- CMS propio centralizado en `src/backend/dataAccess.js`, mediante `@wix/data` y `auth.elevate`.

## Alcance no demostrado

No se revalidó Wix Runtime/tenant, CMS real, Members ACL, automatizaciones, pagos, checkout, publicación, sincronización GitHub–Wix ni writer Graph app-only. La evidencia externa previa conserva su fecha; no es lectura live.

## Bloqueadores prioritarios

- #1212 / #1210 / #1204: checkout Bookings no productivo y lifecycle F2/Cart V2.
- #416 / #525: CajaActual y conciliación/serialización de escritores.
- #290: recuperación de claims webhook.
- #520: historial y efectos de automatizaciones.
- #2254 / #2255: privacidad Members y verificación visual Wix Editor.
- #1616: RBAC TPV Runtime.
- #210: branch protection, no acreditada.
- #1931: actualización compatible de SDK y dependencias.

El SHA documental que resulte del merge de esta PR debe verificarse directamente en GitHub. Este bloque registra el último corte previo y distingue el baseline de código del historial de commits documentales.

---

## Cambios de código integrados

- PR #2285: retirada de generación/eliminación de trazas sintéticas y marcadores QA automáticos; se conserva lectura histórica.
- PR #2288: capacidades de interfaz TPV derivadas en backend; los WebMethods conservan autorización server-side independiente.
- PR #2291: nombres accesibles en seis controles dinámicos TPV y contratos de accesibilidad/Wix Apps.
- PR #1959/#1962: conciliación de tender e intent durable de pagos de saldo. Offline/mixto/no conciliado se deriva a `MANUAL_REVIEW_REQUIRED` sin writer fiscal automático; #1918 queda pendiente de Runtime/read-after-write, retry incierto, idempotencia y conciliación end-to-end.
- PR #2280: ventana de reservas de 15 días, límite de 3 add-ons y compatibilidad online NO_FEE condicionada por Wix.
- PR #2281: Pricing Plans retirado del flujo público de reservas. El paquete Wix/lockfile y el tipo de catálogo legado permanecen como deuda delimitada; no eliminarlos sin reconciliación del módulo instalado y read-back CMS.

## Estado Wix y aceptación

La última auditoría tenant documentada (#2291) observó Wix Editor clásico, Velo, EUR y Europe/Madrid; GetSiteContext devolvió Draft en esa consulta. No demuestra el commit sincronizado en Wix Editor ni el estado de publicación actual. No se ha ejecutado Preview/Runtime ni E2E autenticado. La verificación de accesibilidad es estática/contractual, no con lector de pantalla real.

## Gates e invariantes

- AEAT/Veri*Factu: `AEAT_TPV_FISCAL_WRITES_ENABLED=false`; producción no aprobada; único entorno permitido `TEST_EXTERNAL`.
- SharePoint: `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; `EXECUTION_TRACES_SYNC_ENABLED=false`.
- Fichajes: `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- Hardware TPV no homologado; no inferir captura/settlement real de tarjeta o Bizum.
- No usar Wix Test Site como sandbox aislado sin demostrar aislamiento de CMS y efectos externos.
- No ejecutar cobros, notificaciones, automatizaciones, writers externos, remisiones AEAT ni publicación sin autorización y gates.

## Bloqueadores prioritarios

**P0:** #520 automatizaciones activas; #1212 checkout Bookings no productivo; #1210 lifecycle F2; #1204 pago tardío Cart V2; #525 CAS/serialización CajaActual; #290 claims webhooks; #416 compensaciones/caja; #441 webhook fiscal POS.

**P1:** #1918 aceptación Runtime de pagos offline; #1616 roles TPV Runtime; #210 branch protection; #2255 Wix Editor/GitHub; #2254 privacidad Members; #2236 My Bookings F1-only; #522 flags de pago; #291 política CMS; #261 ledgers; #173 SharePoint/Graph (issue conserva diseño QA antiguo que debe reconciliarse); #188/#211 E2E; #164/#159/#162 seguridad y recuperación Bookings; #237/#224/#972 integraciones de inventario, staff y POS.

**P2 / fuera MVP:** #1931 SDK Wix; #1902 Members Area; #415 MapaStaff/DatosFiscales; #209 Veri*Factu; #1792 AEAT/calendario; #1640 backlog general.

## Siguiente trabajo

1. Resolver integridad #525/#290/#416 con pruebas controladas y read-back en entorno autorizado.
2. Obtener entorno Bookings no productivo realmente aislado y resolver #1212/#1204/#1210.
3. Completar aceptación Runtime de roles TPV, F1/F2, pagos offline y accesibilidad.
4. Reconciliar Wix Editor, Members y documentación SharePoint heredada.
5. Obtener permisos de administración GitHub para proteger `main` y verificar required checks.

**Regla:** ningún PASS offline equivale a Runtime/E2E. No declarar release GO sin read-back y aceptación operativa.

## Evidencia canónica

- [Auditoría GitHub y deuda residual](audits/2026-12-31-github-state-revalidation.md).
- [Revalidación TPV, CMS y Wix Apps](audits/2026-12-31-tpv-accessibility-wix-cms-revalidation.md).
- [Algoritmo de ejecución](AGENT-EXECUTION-ALGORITHM.md), [canon de arquitectura](PROJECT-CANON.md), [política QA](QA-TESTING-POLICY.md).

## Referencia funcional histórica exigida por contrato

**Baseline funcional previo a barreras de seguridad verificado:** `b4c6b495c49b4bcf462686b06608d0c91e8d7220`. Es una referencia histórica contractual; no es HEAD actual ni evidencia de publicación o Runtime.

TPV y lectores operan sobre la **misma colección física `MovimientosCaja`**. **No hay dos colecciones físicas ni una caja unificada**; distinguir ledger físico, proyecciones y fuentes nativas por contrato.

Release comercial permanece **NO-GO** hasta completar aceptación Runtime/E2E, conciliación y criterios del propietario.
