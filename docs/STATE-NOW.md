# STATE NOW — Marian Madrid

**Corte:** 2026-12-31 · **main HEAD:** `75a065040a33759c3993ecd241a49e50e8a68b45` (baseline funcional antes de esta PR documental).  
**PR abiertas:** 0 al inicio de esta intervención · **Issues abiertas:** 32 · **RELEASE:** **NO-GO**.

## GitHub y CI

PR #2293 ya está fusionada en el SHA indicado. También están integradas #2291, #2290, #2288, #2285, #2282, #2281, #2280 y #2279. No se detectaron PR abiertas en la consulta anterior a crear esta PR documental.

Checks de main sobre el código previo a la consolidación documental:
- Backend offline quality gates: [52893779226](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52893779226) — SUCCESS.
- Documentation quality: [52893779190](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52893779190) — SUCCESS.
- Wix platform guards: [52893779283](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52893779283) — SUCCESS.

La protección de `main` no está verificada: la integración GitHub devolvió HTTP 403 al consultar branch protection. CI SUCCESS no demuestra que los checks sean obligatorios.

## Cambios de código integrados

- PR #2285: retirada de generación/eliminación de trazas sintéticas y marcadores QA automáticos; se conserva lectura histórica.
- PR #2288: capacidades de interfaz TPV derivadas en backend; los WebMethods conservan autorización server-side independiente.
- PR #2291: nombres accesibles en seis controles dinámicos TPV y contratos de accesibilidad/Wix Apps.
- PR #1959/#1962: conciliación de tender e intent durable de pagos de saldo. Offline/mixto/no conciliado se deriva a MANUAL_REVIEW_REQUIRED sin writer fiscal automático; #1918 queda pendiente de Runtime/read-after-write, retry incierto, idempotencia y conciliación end-to-end.
- La auditoría #2293 documenta la retirada de Pricing Plans del flujo público y la deuda residual del paquete Wix/lockfile y tipo legado; no eliminarlos sin reconciliación de módulo instalado y read-back CMS.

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

## Referencia funcional histórica exigida por contrato

**Baseline funcional previo a barreras de seguridad verificado:** `b4c6b495c49b4bcf462686b06608d0c91e8d7220`. Es una referencia histórica contractual; no es HEAD actual ni evidencia de publicación o Runtime.

TPV y lectores operan sobre la **misma colección física `MovimientosCaja`**. **No hay dos colecciones físicas ni una caja unificada**; distinguir ledger físico, proyecciones y fuentes nativas por contrato.

Release comercial permanece **NO-GO** hasta completar aceptación Runtime/E2E, conciliación y criterios del propietario.
