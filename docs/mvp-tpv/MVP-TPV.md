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

## Precondiciones del operador y runbook B2–B4

**Bloqueo de infraestructura confirmado por el propietario (2026-12-19):** `https://www.marianmadrid.es/` y `https://www.marianmadrid.es/tpv?rc=test-site` muestran “This domain isn't connected to a site”. El dominio NO está conectado al sitio Wix. No generar storage states ni despachar workflows hasta que el operador confirme conexión, publicación y sincronización.

Orden obligatorio:
1. Conectar `www.marianmadrid.es` al sitio Wix correcto y comprobar que la raíz y `/tpv?rc=test-site` dejan de mostrar la página de aparcamiento.
2. Publicar previamente el sitio. Antes de la ventana QA, proteger o pausar REALMENTE todos los jobs programados de Published y las mutaciones backend que compartan CMS. Registrar nombres/IDs, estado antes/después, mecanismo de protección y read-back del estado. El booleano `WIX_TPV_SHARED_CMS_MUTATIONS_GUARDED` por sí solo no protege nada.
3. Sincronizar Wix Editor al SHA que se va a probar y registrar el SHA/revisión efectiva.
4. Generar storage states reales solo entonces. Perfil staff: identidad Bookings Staff **CONNECTED**, rol **ADMIN** (necesario para `requireTpvMarianManager` y Cierre Z). Perfil QA-001: miembro Wix autenticado, SIN Bookings Staff conectado; debe alcanzar el backend y recibir `FORBIDDEN` de `CASHIER_STATE`.
5. Configurar Actions Secrets: `CLI_API_KEY`, `WIX_TPV_STORAGE_STATE_JSON`, `WIX_TPV_NON_STAFF_STORAGE_STATE_JSON`. Para B4 añadir `WIX_QA_CUSTOMER_NAME`, `WIX_QA_CUSTOMER_EMAIL`, `WIX_QA_CUSTOMER_PHONE`. No fabricar sesiones ni copiar secretos a Wix Secrets Manager.

Dispatch B3: solo después de pasos 1–4 y con Wix Editor sincronizado.
- Tras fusionar #1482: `gh workflow run wix-preview-sandbox-tpv.yml --repo nachoortegazgz/marianmadridz --ref main -f execution_mode=read-only -f preview_url="https://www.marianmadrid.es/tpv?rc=test-site"`.
- Antes de fusionar #1482, alternativa: `--ref fix/tpv-qa-marker-writers-20261218`, pero únicamente si Test Site está sincronizado exactamente a `606f932614c8bb8cf1414e8b9ba69e75a4a0054f`.

**B3 PASS exige el artefacto** `tpv-test-site-summary-<run_id>` con todos estos valores:
- `result=PASS`, `tpvPageHttpStatus=200`, `authenticatedBrowser=true`.
- Evidencia de página TPV real (widget iframe + handshake/contexto TPV); una página de aparcamiento con HTTP 200 no pasa.
- `qa001.executed=true`, `qa001.passed=true`, `qa001.forbidden=true`, `qa001.requiresReconciliation=false`.
- `externalPaymentsInvoked=0`, `safeQaAnnotation.writesEnabled=false`.
- `readOnlyAssertions.noBusinessWritesInvoked=true`; `readOnlyAssertions.invokedMethods` limitado a `CASHIER_STATE`, `CASH_MOVEMENTS_EXPORT`, `AUDIT_LIST`.
- Revisar `run_id`, SHA, URL, fase completada y todos los campos del JSON. FAIL/BLOCKED: diagnosticar paso exacto, reproducir y corregir causa mínima; nunca retry a ciegas ni PASS por HTTP 200 aislado.

B4 checklist verificable (además de B3 PASS y autorización explícita del propietario):
- [ ] Ocho confirmaciones del workflow verdaderas.
- [ ] Evidencia de jobs/backend Published protegidos/pausados y read-back verificado durante toda la ventana.
- [ ] Caja reservada; apertura ficticia registrada.
- [ ] Cliente QA único Nacho Ortega resuelto.
- [ ] Pasarela física desconectada o simulador; ningún cargo externo.
- [ ] Staff Bookings CONNECTED + ADMIN verificado.
- [ ] Escrituras persistidas solo con `QA-AAAAMMDD-XXXXXXX`; `externalPaymentsInvoked=0`.
- [ ] `ticketZInvoked=true`, `cleanup.closed=true`.
- [ ] Cuadre de caja y cierre Z contrastados con read-back CMS.
- [ ] Replay idempotente y concurrencia comprobados con resultados/read-back; permisos contrastados con Member no-staff y staff ADMIN.
- [ ] Sin notificaciones reales, AEAT ni efectos externos.

Si falta una evidencia, B4 = BLOCKED_OPERATOR; no se sustituye por marcar una casilla.

No crear un secreto `MM_FISCAL_ISSUER_CONFIG` para MVP D. `MM_RAW_RECONCILE_API_TOKEN` es no-gating.

## Fuera del núcleo D

- RAW `RawSourceOutbox → sharePointGraph.js → Graph`, conciliación y Power Automate son trabajo paralelo no-gating.
- PA-02 permanece en Business Standard: `verifyRawSourceParity` no requiere HTTP Premium y su coste de licencia adicional es 0 €. No añadir acciones HTTP Premium al flujo.
- PA-02 se mantiene en Business Standard sin HTTP/Premium; `verifyRawSourceParity` no debe bloquear MVP D.
- Particiones `2027/01` son responsabilidad del aprovisionador PowerShell del operador.
- No modificar `src/backend/aeat*.js`, `services/aeat_validator/` ni activar gates fiscales.

**Criterio de aceptación:** diez criterios simultáneamente acreditados con evidencia de CI/offline o Runtime según corresponda. Toda afirmación Runtime debe enlazar `run_id`, artefacto y campos concretos. **RELEASE: NO-GO** hasta autorización del propietario y aceptación operativa/fiscal aplicable.
