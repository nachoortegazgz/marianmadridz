# MVP TPV — alcance D

**Decisión del propietario:** MVP D = **ventas + caja + cierre Z**. Reservas duales, RAW y Power Automate quedan fuera del núcleo y no bloquean su aceptación. No retirar handlers ni comportamiento fuera del alcance hasta demostrar sustituto probado, consumidores y regresión.

**Base auditada:** `main@b1cadecbfc35a41b76e8c0ca172152fa6cd38b46`.  
**Estado de entrega:** **NO-GO**. PR #1482 abierta contiene correcciones de QA marker, Ticket Z y gate CMS compartido; CI SUCCESS (`50368213461`, `50368213478`) en head `606f932614c8bb8cf1414e8b9ba69e75a4a0054f`, sin merge. CI PASS no equivale a Wix Runtime ni a despliegue.

## Diez criterios de aceptación [Derivado]

| # | Criterio | Estado en SHA auditado |
|---:|---|---|
| 1 | Wix Test Site read-only E2E, HTTP 200 y SHA/revisión efectiva | **NOT RUN / BLOCKED_OPERATOR**. Requiere precondición de publicación, Test Site disponible, sesión y workflow dispatch. |
| 2 | E2E write QA- con venta, caja, pago offline y cierre Z | **NOT RUN**. Solo después de #1 PASS y autorización explícita; efectos externos protegidos y CMS read-back obligatorio. |
| 3 | Marcador QA obligatorio en todos los writers del núcleo | **FAIL en main / fix pendiente PR #1482**. La rama propone propagar marcadores explícitos en ventas, auditoría, ledger y Ticket Z, sin marcar escrituras reales. |
| 4 | Contrato de permisos TPV y rechazo Member/no-Member según guard real | **CODE VERIFIED / RUNTIME NOT RUN**. `Permissions.Anyone` es transporte; guard `requireTpvStaffCollaboratorAccess` directo o vía `resolveTpvContext`; Cierre Z/migraciones añaden `requireTpvMarianManager`. |
| 5 | Idempotencia, locks y read-back en ventas/caja/cierre | **CODE VERIFIED PARTIAL**. Hay claves deterministas, comparación de fingerprint, locks de sesión/venta y read-back de ledger/proyección; concurrencia real Runtime no probada. |
| 6 | Bridge `postMessage` con `event.origin` y nonce | **PARTIAL / PLATFORM LIMITATION**. El iframe valida `event.origin` y nonce al recibir mensajes del padre; Wix `widget.onMessage` expone `event.data` como contrato documentado y no documenta `event.origin` autenticable. No declarar validación estricta en ambos extremos. [Documentación oficial Wix](https://dev.wix.com/docs/velo/velo-only-apis/$w/html-component/messaging-between-a-site-page-and-an-html-element). |
| 7 | Importes en céntimos enteros y helpers canónicos | **CODE VERIFIED**. Writers del núcleo usan `toMinorUnits` y campos `*Minor`; cálculos Z comparan unidades menores. |
| 8 | Una sola selección de modo `WIX_TPV_E2E_MODE` | **CODE VERIFIED** en workflow TPV y runner: `read-only/e2e`; las confirmaciones de seguridad son gates independientes, no modos alternativos. Runtime NOT RUN. |
| 9 | Backend MVP ≤500 LOC | **NOT VERIFIED** en este SHA. La cifra histórica de 10.973 LOC corresponde a una medición anterior y no se reutiliza como medición actual. |
| 10 | Onboarding ≤30 min y README ≤20 líneas/módulo | **NOT VERIFIED**. No hay medición ni revisión completa acreditada en este corte. |

## Evidencia estática principal

- Permisos TPV: `src/backend/tpv/tpvContext.js:9-11`; `src/backend/security.js:816-832`. `src/backend/security.web.js:87-93` usa `Permissions.SiteMember` solo para ZONA MARIAN, no para TPV.
- Ventas: `src/backend/tpv/tpvVentas.web.js:125-131`, `:799-805`, `:1199-1212`.
- Caja: `src/backend/tpv/tpvCaja.web.js:261-284`.
- Movimientos: `src/backend/tpv/tpvMovimientos.web.js:67-105`.
- Cierre Z: `src/backend/tpv/tpvCierres.web.js:612-646`.
- Marcador: `src/backend/qaRecordMarker.js:1-5,37-53`; el helper no rechaza un marcador vacío.
- Idempotencia y locks: `src/backend/tpv/tpvRepository.js:264-295,1679-1812`.
- Bridge: `src/public/tpvPageController.js`, `#htmlTPV.txt`, y contrato descrito en `docs/TPV-UNIFIED-FLOW.md`.

## Precondiciones del operador

1. Confirmar que el sitio se publicó previamente y que `https://www.marianmadrid.es/tpv?rc=test-site` responde HTTP 200. [V] `GetSiteContext` devolvió `Draft`; el HTTP directo sigue sin comprobarse. Si 404/unavailable: **BLOCKED_OPERATOR**; no parchear código para ocultar el problema.
2. El Test Site comparte CMS con Published. Antes de publicar/probar escrituras, proteger cron/eventos backend, automatizaciones y notificaciones; los jobs de Published continúan ejecutándose. El workflow de `main` exige `WIX_TPV_ISOLATED_CMS_CONFIRMED=YES`, que afirma aislamiento físico; no establecerlo. La PR #1482 propone `WIX_TPV_SHARED_CMS_MUTATIONS_GUARDED`; B4 sigue bloqueado hasta CI PASS, merge autorizado y verificación de guardas.
3. Generar storage states reales mediante `scripts/playwright-auth.mjs` tras leer su interfaz: staff y non-staff para QA-001. El workflow actual no consume un storage state separado de cliente; el cliente QA se configura mediante secretos de identidad.
4. Configurar en GitHub Actions: `CLI_API_KEY`, `WIX_TPV_STORAGE_STATE_JSON`, `WIX_TPV_NON_STAFF_STORAGE_STATE_JSON`; para e2e, `WIX_QA_CUSTOMER_NAME`, `WIX_QA_CUSTOMER_EMAIL`, `WIX_QA_CUSTOMER_PHONE`.
5. B3 read-only requiere `authenticatedBrowser=true`, HTTP 200, QA-001 forbidden y cero escrituras/efectos. B4 requiere ocho confirmaciones true, caja ficticia, cliente QA Nacho Ortega, pasarela desconectada/simulador y autorización explícita.
6. No crear un secreto `MM_FISCAL_ISSUER_CONFIG` para MVP D. `MM_RAW_RECONCILE_API_TOKEN` es no-gating.

## Fuera del núcleo D

- RAW `RawSourceOutbox → sharePointGraph.js → Graph`, conciliación y Power Automate son trabajo paralelo no-gating.
- PA-02 permanece en Business Standard: `verifyRawSourceParity` no requiere HTTP Premium y su coste de licencia adicional es 0 €. No añadir acciones HTTP Premium al flujo.
- PA-02 se mantiene en Business Standard sin HTTP/Premium; `verifyRawSourceParity` no debe bloquear MVP D.
- Particiones `2027/01` son responsabilidad del aprovisionador PowerShell del operador.
- No modificar `src/backend/aeat*.js`, `services/aeat_validator/` ni activar gates fiscales.

**Criterio de aceptación:** diez criterios simultáneamente acreditados con evidencia de CI/offline o Runtime según corresponda. Toda afirmación Runtime debe enlazar `run_id`, artefacto y campos concretos. **RELEASE: NO-GO** hasta autorización del propietario y aceptación operativa/fiscal aplicable.
