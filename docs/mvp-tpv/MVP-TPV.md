# MVP TPV — alcance D

**Decisión del propietario:** MVP D = **ventas + caja + cierre Z**. Reservas duales, RAW y Power Automate quedan fuera del núcleo y no bloquean su aceptación. No retirar handlers ni comportamiento fuera del alcance hasta demostrar sustituto probado, consumidores y regresión.

**Base auditada:** `main@b1cadecbfc35a41b76e8c0ca172152fa6cd38b46`.  
**Estado de entrega:** **NO-GO**. PR #1482 abierta contiene correcciones de QA marker, Ticket Z y gate CMS compartido; head actual `d43e4f341819c02806d8a03cf77e2f5fea907e3f`. Último CI completado en el head anterior `e089c09590ff82d2c7b467e98f3c67e86cb70000`: SUCCESS (`50387693972`, `50387693849`); el commit actual de etiqueta workflow está pendiente de CI. Sin merge. CI PASS no equivale a Wix Runtime ni a despliegue.

## Diez criterios de aceptación [Derivado]

| # | Criterio | Evidencia mínima y fuente | Estado actual |
|---:|---|---|---|
| 1 | B3 read-only, HTTP 200, TPV real y SHA efectivo | Artefacto `tpv-test-site-summary-<run_id>`: `result`, `tpvPageHttpStatus`, `tpvPageIdentity`, `authenticatedBrowser`, `commitSha`, URL; runner contract test. | **BLOCKED_OPERATOR**: dominio desconectado. La rama #1482 añade `tpvPageIdentity=WIX_TPV_WIDGET`; Runtime NOT RUN. |
| 2 | B4 write QA-: ventas, caja, pago offline y cierre Z | Artefacto B4 + read-back Wix CMS de ventas/pagos/movimientos/auditoría/Ticket Z/cierre; `cleanup.closed`, `ticketZInvoked`, `externalPaymentsInvoked`; evidencia de concurrencia. | **NOT RUN / BLOCKED_OPERATOR**: depende de B3 PASS, autorización y protección efectiva de Published. |
| 3 | Marcador QA obligatorio en writers MVP D | Tests de contrato `tpv.web-modules.contract.test.mjs`; test unitario `ensureQaRecordMarker`; read-back B4 de cada registro con `recordMarker`. | **CODE VERIFIED en PR #1482**, no integrado en main. El test añadido comprueba generación QA y rechazo de PRUEBA en escrituras nuevas. Runtime/read-back NOT RUN. |
| 4 | Guard real y rechazo de Member sin Bookings Staff; staff ADMIN | Código `tpvContext.js`, `security.js`; B3/B4 artefacto con identidad/rol; QA-001 `FORBIDDEN` + `requiresReconciliation=false`; B4 Cierre Z autorizado como ADMIN. | **CODE VERIFIED / RUNTIME NOT RUN**. QA-001 exige miembro Wix autenticado sin Bookings Staff conectado; staff ADMIN aún requiere evidencia Runtime. |
| 5 | Idempotencia, locks, read-back y concurrencia | Tests de replay/fingerprint/locks; B4 artefacto + dos invocaciones concurrentes y read-back CMS que prueben un solo resultado lógico. | **CODE VERIFIED PARTIAL**: tests estáticos/offline cubren replay y locks; concurrencia real Runtime y read-back B4 NOT RUN. |
| 6 | Bridge `postMessage` con `event.origin` y nonce en ambos extremos | Test de contrato del bridge + evidencia Runtime del mensaje y origen autenticado en ambos lados. | **NO VERIFICABLE con contrato Wix actual**: `$w.HtmlComponent.onMessage` expone `event.data`, no un `event.origin` autenticable. Evidencia mínima: contrato/plataforma que exponga el origen verificable o cambio de transporte aprobado; nonce solo no sustituye el origen. |
| 7 | Importes en céntimos enteros y helpers canónicos | Tests de sale preparation, movimientos y cierre Z; artefacto B4 con valores `*Minor` y read-back CMS. | **CODE VERIFIED**; read-back Runtime B4 NOT RUN. |
| 8 | Una sola selección `WIX_TPV_E2E_MODE` | Workflow + runner contract test; artefacto con `executionMode`. | **CODE VERIFIED**: read-only/e2e; Runtime NOT RUN. |
| 9 | Backend MVP ≤500 LOC | Conteo reproducible de LOC sobre un alcance de archivos MVP D definido, emitido como artefacto CI vinculado al SHA. | **NO VERIFICABLE**: no hay alcance LOC canónico ni conteo CI actual. Evidencia mínima: definir los archivos incluidos y publicar el conteo automatizado del SHA candidato. |
| 10 | Onboarding ≤30 min y README ≤20 líneas/módulo | Conteo por README y registro cronometrado de un onboarding ejecutado por un dev nuevo siguiendo solo SETUP/README. | **NO VERIFICABLE**: no hay conteo completo ni prueba cronometrada. Evidencia mínima: artefacto de líneas por README y registro de inicio/fin del onboarding. |


## Evidencia estática principal

- Permisos TPV: `src/backend/tpv/tpvContext.js:9-11`; `src/backend/security.js:816-832`. `src/backend/security.web.js:87-93` usa `Permissions.SiteMember` solo para ZONA MARIAN, no para TPV.
- Ventas: `src/backend/tpv/tpvVentas.web.js:125-131`, `:799-805`, `:1199-1212`.
- Caja: `src/backend/tpv/tpvCaja.web.js:261-284`.
- Movimientos: `src/backend/tpv/tpvMovimientos.web.js:67-105`.
- Cierre Z: `src/backend/tpv/tpvCierres.web.js:612-646`.
- Marcador en PR #1482: `src/backend/qaRecordMarker.js:4-5,10-35`; `ensureQaRecordMarker` genera uno cuando falta y rechaza `PRUEBA-` porque solo acepta el patrón QA. `src/backend/tpv/tpvRepository.js:298-302` incluye `recordMarker` en `VOLATILE_FIELDS`.
- Idempotencia y locks: `src/backend/tpv/tpvRepository.js:264-295,1679-1812`.
- Bridge: `src/public/tpvPageController.js`, `#htmlTPV.txt`, y contrato descrito en `docs/TPV-UNIFIED-FLOW.md`.

## Precondiciones del operador y runbook B2–B4

**Bloqueo de infraestructura confirmado por el propietario (2026-12-19):** `https://www.marianmadrid.es/` y `https://www.marianmadrid.es/tpv?rc=test-site` muestran “This domain isn't connected to a site”. El dominio NO está conectado al sitio Wix. No generar storage states ni despachar workflows hasta que el operador confirme conexión, publicación y sincronización.

Orden obligatorio:
1. Conectar `www.marianmadrid.es` al sitio Wix correcto y comprobar que la raíz y `/tpv?rc=test-site` dejan de mostrar la página de aparcamiento.
2. Antes de publicar y durante toda la ventana QA, proteger o pausar REALMENTE todos los jobs programados de Published y las mutaciones backend que compartan CMS. Publicar solo después de aplicar esas protecciones y verificar su estado. Registrar nombres/IDs, estado antes/después, mecanismo de protección y read-back del estado. El booleano `WIX_TPV_SHARED_CMS_MUTATIONS_GUARDED` por sí solo no protege nada.
3. Sincronizar Wix Editor al SHA que se va a probar y registrar el SHA/revisión efectiva.
4. Verificar las identidades en Wix antes de generar estados: perfil staff con registro Bookings Staff **CONNECTED** y rol **ADMIN**; perfil QA-001 con cuenta de miembro Wix activa y sin ningún registro Bookings Staff conectado. Registrar la comprobación de ambos perfiles (fecha, estado y rol; sin cookies ni secretos). Generar storage states reales solo después. El perfil staff ADMIN es necesario para `requireTpvMarianManager` y Cierre Z; QA-001 debe alcanzar el backend y recibir `FORBIDDEN` de `CASHIER_STATE`. El runner no puede inferir por sí solo que un `FORBIDDEN` procede de un Member no-staff y no de una sesión anónima: la comprobación de identidad del operador es precondición independiente.
5. Configurar Actions Secrets: `CLI_API_KEY`, `WIX_TPV_STORAGE_STATE_JSON`, `WIX_TPV_NON_STAFF_STORAGE_STATE_JSON`. Para B4 añadir `WIX_QA_CUSTOMER_NAME`, `WIX_QA_CUSTOMER_EMAIL`, `WIX_QA_CUSTOMER_PHONE`. No fabricar sesiones ni copiar secretos a Wix Secrets Manager.

Dispatch B3: solo después de pasos 1–4 y con Wix Editor sincronizado.
- Tras fusionar #1482: `gh workflow run wix-preview-sandbox-tpv.yml --repo nachoortegazgz/marianmadridz --ref main -f execution_mode=read-only -f preview_url="https://www.marianmadrid.es/tpv?rc=test-site"`.
- Antes de fusionar #1482, alternativa: `--ref fix/tpv-qa-marker-writers-20261218`, pero únicamente si Test Site está sincronizado exactamente a `d43e4f341819c02806d8a03cf77e2f5fea907e3f` (head actual; confirmar CI SUCCESS antes de usarlo).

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
- [ ] `concurrentIdempotency.tested=true`; dos `SALE_COLLECT_PAYMENT` simultáneos con el mismo `paymentIntentId` devuelven el mismo `paymentId` y `ledgerMovementId`; read-back CMS confirma un único pago/ledger.
- [ ] Permisos contrastados con Member no-staff y staff ADMIN.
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
