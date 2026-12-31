# STATE NOW — Marian Madrid
**Corte verificado:** 2026-12-31 04:36 Europe/Madrid  
**Repositorio:** `nachoortegazgz/marianmadridz` · **Rama:** `main`  
**main HEAD:** `7cf91d12ffbc0f9c5c18e036eff501a7c1f2afc2` (baseline de código antes de esta consolidación documental)  
**PR abiertas:** 0 · **Issues abiertas:** 32 · **RELEASE:** **NO-GO**

## GitHub y CI
PR #2288, #2290 y #2291 están fusionadas. #2291 es el HEAD actual. Los tres workflows del SHA exacto terminaron SUCCESS:
- Backend offline quality gates: [52893779226](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52893779226).
- Documentation quality: [52893779190](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52893779190).
- Wix platform guards: [52893779283](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52893779283).

La protección de `main` no está verificada; la integración GitHub no obtuvo permiso suficiente para consultar branch protection (HTTP 403 en la última comprobación). CI SUCCESS no demuestra que los checks sean obligatorios.

## Código integrado
- PR #2285: retirada de generación/eliminación de trazas sintéticas y marcadores QA automáticos; se conserva lectura histórica.
- PR #2288: capacidades de interfaz TPV derivadas en backend; los WebMethods conservan autorización server-side independiente.
- PR #2291: nombres accesibles en seis controles dinámicos TPV y contratos de accesibilidad/Wix Apps.
- Última lectura Wix read-only documentada: 24 productos Stores V3, 94 servicios Bookings V2, esquemas/ACL CMS observados y Orders Settings `ON_ORDER_PLACED`. Sin escrituras.
- Evidencia detallada y backlog: [auditoría de consolidación 2026-12-31](audits/2026-12-31-consolidation-0436.md).
- Evidencia TPV/CMS/Wix Apps: [revalidación TPV 2026-12-31](audits/2026-12-31-tpv-accessibility-wix-cms-revalidation.md).

## Estado Wix / aceptación
La última consulta de GetSiteContext recogida en la auditoría #2291 devolvió **Draft** (Editor clásico, Velo, EUR, Europe/Madrid). Es un dato fechado; no acredita el commit sincronizado en Wix Editor. No se ha ejecutado Preview/Runtime ni E2E autenticado. La verificación de accesibilidad es estática/contractual, no con lector de pantalla real.

## Gates e invariantes
- AEAT/Veri*Factu: escrituras fiscales y comunicaciones externas deshabilitadas; producción bloqueada; solo `TEST_EXTERNAL`.
- SharePoint: `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; `EXECUTION_TRACES_SYNC_ENABLED=false`.
- Fichajes: `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- Sin cobros/capturas reales, notificaciones, automatizaciones, writers externos, remisiones AEAT ni publicación.
- No usar Test Site como sandbox aislado sin demostrar que CMS y efectos externos están contenidos.

## Bloqueadores prioritarios
**P0:** #520 automatizaciones activas; #1212 checkout Bookings no productivo; #1210 lifecycle F2; #1204 pago tardío Cart V2; #525 CAS/serialización CajaActual; #290 claims webhooks; #416 compensaciones/caja; #441 webhook fiscal POS.

**P1:** #1918 conciliación de pagos offline — corrección estática integrada en PR #1959/#1962; pendiente Runtime/read-after-write/retry e idempotencia; #1616 roles TPV Runtime; #210 branch protection; #2255 Wix Editor/GitHub; #2254 privacidad Members; #2236 My Bookings F1-only; #522 flags de pago; #291 política CMS; #261 ledgers; #173 SharePoint/Graph (issue con diseño QA antiguo que debe reconciliarse); #188/#211 E2E; #164/#159/#162 seguridad y recuperación Bookings; #237/#224/#972 integraciones de inventario, staff y POS.

**P2 / fuera MVP:** #1931 SDK Wix; #1902 Members Area; #415 MapaStaff/DatosFiscales; #209 Veri*Factu; #1792 AEAT/calendario; #1640 backlog general.

## Siguiente trabajo
1. Investigar y corregir #1918 con pruebas offline, sin tocar AEAT ni ejecutar pagos reales.
2. Resolver integridad #525/#290/#416 en entorno controlado.
3. Habilitar checkout Bookings no productivo y cerrar #1212/#1204/#1210.
4. Validar roles TPV, F1/F2 y accesibilidad en Runtime autenticado.
5. Reconciliar Wix Editor, Members y documentación SharePoint heredada.
6. Proteger `main` con credenciales de administración y required checks.

**Regla:** ningún PASS offline equivale a Runtime/E2E. No declarar release GO sin read-back y aceptación operativa.


## Referencia funcional histórica exigida por contrato

**Baseline funcional previo a barreras de seguridad verificado:** `b4c6b495c49b4bcf462686b06608d0c91e8d7220`. Es una referencia histórica contractual; no es HEAD actual ni evidencia de publicación o Runtime.

TPV y lectores operan sobre la **misma colección física `MovimientosCaja`**. **No hay dos colecciones físicas ni una caja unificada**; distinguir ledger físico, proyecciones y fuentes nativas por contrato.

Release comercial permanece **NO-GO** hasta completar aceptación Runtime/E2E, conciliación y criterios del propietario.
