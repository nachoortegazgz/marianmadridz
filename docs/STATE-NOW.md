# ESTADO OPERATIVO VIGENTE — 2026-12-29

## ADDENDUM — retirada solicitada del gate global SharePoint (en PR)

- Instrucción explícita del propietario: eliminar el interruptor global `SHARE_SYNC_ENABLED`/`SHAREPOINT_SYNC_CONFIG.ENABLED` y el guard `SHAREPOINT_SYNC_DISABLED`.
- Rama `refactor/remove-sharepoint-global-sync-gate`; cambios propuestos: eliminar `ENABLED:false` de `internalConfig.js`, retirar el guard previo a lock/query/upload/cursor en `runSharePointSync`, y reemplazar el test default-off por contrato estático de ausencia del latch.
- Efecto deliberado al integrar y publicar: `syncSharePointRegistryJob` horario podrá ejecutar `DEFAULT_DOMAINS` (`bookings`, `orders`, `payments`, `refunds`, `tpv`, `cash`, `closures`, `invoices`, `inventory`) sin un interruptor global. Esta intervención no ejecutó el job, no realizó Graph upload ni cambió datos/cursores/SharePoint.
- Se conservan `EXECUTION_TRACES_SYNC_ENABLED=false`, las restricciones por dominio, validaciones de privacidad, lock/cursor CAS y autorización del método manual de trazas. No se activa `executionTraces` por este cambio.
- CI exacto del head `bb38a15b15614b19f0099758d72aed55bb842ce9`: Backend quality gates SUCCESS (Layer 1: 62 suites/844 PASS; Layer 2: 42 suites/429 PASS; suite offline, P0 tests y ESLint SUCCESS), Markdown local links SUCCESS y Wix platform guards SUCCESS. Wix Runtime, identidad app-only, `Sites.Selected`, ACL efectiva, despliegue y read-back SHA-256 siguen pendientes; la PR permanece abierta y no se ha fusionado.


> HEAD `main` al inicio de esta intervención: `f8fd057f5f592b2a27b38fe50ebd452c338f97ea`. La evidencia CI post-merge citada abajo corresponde al baseline anterior `b86aa43`, no a este HEAD. La rama `refactor/remove-sharepoint-global-sync-gate` propone retirar el latch global de SharePoint; PR #2223 abierta y CI SUCCESS en head `3f8162256c1714eb49840d21f5ead47227257b80`. No se ha sincronizado ni publicado en Wix.

## ADDENDUM VIGENTE — consolidación posterior a PR #2213 (2026-12-29)

- HEAD `main`: `b86aa43c5a5e6f79770e44df2a4942943b8e6b79`.
- PR #2213 integrada en `b86aa43`: eliminó el modo standalone de depuración de `#html2.txt` que aceptaba query params y omitía el handshake; eliminó `getQueryParam` al quedar sin consumidores; retiró logs `console.info` de `#html1.txt`/`#html2.txt` y `console.debug` de `#htmlWidgetCustomService.txt`; mantuvo warnings operativos y el handshake nonce/bridge obligatorio. Actualizó tests y contrato de fuente.
- Checks exactos de PR #2213 sobre head `fdeaf60dec20812cba748e39707106bb5bce5a8b`: Backend offline SUCCESS (`52483581750`), Wix platform guards SUCCESS (`52483581746`) y Documentation quality SUCCESS (`52483581755`). Post-merge main: Backend SUCCESS (`52483828257`), Wix guards SUCCESS (`52483828438`), Documentation SUCCESS (`52483828265`).
- PR #2211 integrada: AVANZAR POR DEFECTO, autonomía técnica y mutaciones de código/documentos/datos sintéticos solo en entornos realmente aislados; los efectos reales o compartidos conservan sus gates. Test Site `?rc=test-site` comparte CMS LIVE y no es entorno aislado para mutaciones sobre datos compartidos.
- PR #2205 integrada: retirados objetos agregados `__test__` de `eventLog.js` y `fiscalAggregator.web.js`; pruebas por namespace y comentario huérfano retirado de `security.js`.
- PR #2206 integrada: builder AEAT runtime no admite `LOCAL_FIXTURE/PRUEBA_ONLY`; solo `TEST_EXTERNAL`. XML golden queda como fixture estático XSD de CI. No habilita producción fiscal, firma, relay, jobs ni remisiones.
- PR #2204: generación de marcadores QA aislada en scripts; runtime TPV acepta solo marcadores explícitos. `QA_RECORD_MARKERS_ENABLED=false`.
- Cinco embeds presentes en main: `#html1.txt`, `#html2.txt`, `#htmlTPV.txt`, `#htmlAdmin.txt`, `#htmlWidgetCustomService.txt`; contienen Avenir Light, mayúsculas y `mm-avenir-light-presentation`. `#html1` conserva estilo con ajustes de simetría/proporciones. Sin sincronización/validación visual Wix acreditada.
- PR #2176: OPEN no-Draft; head `60e05042e12c06a80344d42d669a009b608e2d54`, base antigua `ae13d30033ad1a02d01d34c7ac7cef2b3ae27763`, `mergeable=false`, `mergeable_state=dirty`. Checks del head antiguo SUCCESS, pero añade cron horario y writer de recuperación financiera. Mantener sin merge conforme a restricción específica; requiere autorización específica, actualización y CI sobre SHA final.
- PR #2214 integrada: consolidación documental y decisiones. PR #2212, #2207 y #2210 cerradas sin merge por duplicidad/supersedidas. En este corte, #2176 es la única PR abierta.
- Issues abiertas: 30; lista completa y criterio en [auditoría de consolidación vigente](audits/2026-12-29-current-repo-consolidation.md). Branch protection: `main.protected=false`; issue #210 abierta.
- Política comercial: hasta 100 EUR inclusive, pago presencial por defecto; por encima de 100 EUR, depósito online 30% y saldo TPV. Configuración efectiva Bookings no revalidada; no cambiar ni afirmar estado activo hasta lectura read-only actual.
- Caja: 300 EUR es referencia, no orden de inicialización. No crear/actualizar CajaActual sin recuento físico confirmado.
- F1/F2, cierre Z, roles TPV, SharePoint default-off y AEAT TEST_EXTERNAL/producción bloqueada conservan las decisiones canónicas.
- RELEASE permanece NO-GO. No se ejecutaron Runtime/E2E, cobros, notificaciones, jobs, writers externos, escrituras CMS/SharePoint ni publicación.

## 1. GitHub y CI

PRs integradas relevantes:
- #2151: retención `expiresAt`, fallback legado y validación DATETIME de CitasF2.
- #2154: corrección de proyección Bizum heredada y fuente de cierres Z.
- #2155: paginación de `readExecutionTraces` más allá de 100 registros.
- #2173: lector físico de campos de `MovimientosCaja`.
- #2180: descarga CSV real del libro de facturas desde `#htmlAdmin.txt` y allowlist del bridge.
- #2182: restauró temporalmente `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; esta decisión queda supersedida por la instrucción explícita posterior y la PR de retirada del latch global.
- #2185: cierres Z desde `MovimientosCaja`; `payloadFiscal` se usa solo como selector y se elimina antes de proyectar; `labor` fuera de dominios por defecto.
- #2174: gobierno IA, algoritmo F0–F11, índice y contrato documental.
- #2187, #2193 y #2192: cierre documental, auditorías y continuidad.
- #2204: generación de marcadores QA aislada en `scripts/`; el runtime TPV valida únicamente marcadores explícitos. CI exacto del head `d7ec794bf487fd1462e867bc08fe8a073899b26d`: Backend quality gates, Wix platform guards y Markdown local links SUCCESS.
- #2205: eliminados los objetos `__test__` de `eventLog.js` y `fiscalAggregator.web.js`; helpers internos disponibles por exportación de módulo. CI exacto del head `d97c4c27a4c5c35f2d67c56061c948e3f97b1cc8`: Backend quality gates, Wix platform guards y Markdown local links SUCCESS.
- #2206: backend AEAT limitado a `TEST_EXTERNAL`; retirado `LOCAL_FIXTURE`, `fixtureClass` como input y `buildAeatLocalRemittanceXml`. El fixture XML se conserva estático para XSD. CI exacto del head `188685648ecfc3368bb559b1ce947ce80954f082`: Backend quality gates, Wix platform guards, Markdown local links y validator/gateway tests SUCCESS.
- #2211: política de ejecución AVANZAR POR DEFECTO, autonomía técnica y mutaciones destructivas solo en destinos realmente aislados; los efectos reales/compartidos mantienen sus gates.
- #2213: retirado el bypass local standalone de confirmación, helper query-param huérfano y logs de depuración frontend; el handshake nonce/bridge es obligatorio y los warnings operativos se conservan. CI exacto del head `fdeaf60dec20812cba748e39707106bb5bce5a8b`: Backend, Wix platform guards y Documentation SUCCESS.

PRs cerradas sin merge por duplicidad, riesgo o falta de autorización:
- #2183 y #2184: supersedidas por consolidación documental.
- #2186, #2189 y #2190: se cerraron cuando no existía autorización vigente; la instrucción explícita actual supersede aquella decisión y se tramita en una PR nueva.
- #2188: añadía exportación duplicada de HistoricoCierresZ con campos fiscales; no aprobada.
- #2191: duplicada y supersedida por #2192.
- #2207, #2210 y #2212: PRs documentales supersedidas/cerradas sin merge al avanzar main; consolidación actual integrada en #2214.

PRs abiertas:
- #2176 (no Draft): recuperación programada de ventas TPV. No fusionar ni activar sin autorización específica para job/cron y escrituras de estado financiero.
No hay otras PR abiertas.

Checks:
- Backend quality gates: SUCCESS en los heads exactos de #2204 (`d7ec794`), #2205 (`d97c4c`) y #2206 (`1886856`). En #2206: Layer 1 844 PASS, Layer 2 429 PASS, suite offline 1.717 PASS, cero fallos.
- Wix platform guards y Markdown local links: SUCCESS en el head exacto de #2206.
- AEAT XML validator/gateway: SUCCESS en el head exacto de #2206; 6 XSD oficiales compilados, sin resolución de red y con DTD/entidades desactivadas.
- Branch Protection no verificada: GET `/branches/main/protection` devolvió HTTP 403 `Resource not accessible by integration`. Issue #210 abierto para configuración por propietario/admin.

## 2. Wix — cambios y lecturas reales

Sitio `188bed94-177c-4bc9-a9f0-35080d874f3e`: Published, Editor clásico, Velo, EUR, `Europe/Madrid`.

Bookings Services V2:
- 94 servicios nativos: 70 visibles y 24 ocultos.
- 63 servicios visibles de hasta 100 EUR: `online=false`, `inPerson=true`; siguen reservables online (`onlineBooking.enabled=true`). Se conservó el único pricing plan realmente vinculado de Rayos V y se retiraron dos flags sin IDs.
- Snapshot histórico de una lectura read-only (2026-12-29): se reportaron 7 servicios visibles superiores a 100 EUR con depósito 30%, `online=true`, `deposit=true`, `fullUpfrontPaymentAllowed=false`, `inPerson=false`; Pack Novia Completo (290 EUR), depósito calculado 87 EUR. Esta configuración NO queda revalidada en el corte actual y contradice un registro conversacional anterior que indicaba que los depósitos no se habían aplicado. Tratar el estado efectivo de Bookings como NO VERIFICADO hasta nueva lectura read-only; no editar servicios desde esta discrepancia.
- Restricción oficial Wix documentada: `deposit=true` requiere `inPerson=false`. El saldo restante se liquida en TPV.
- Disponibilidad Time Slots V2, read-only (2026-12-29): tres servicios representativos devolvieron 10 slots cada uno, del 30/12/2026 al 12/01/2027 en `Europe/Madrid`; se consultó hasta 13/01 inclusive y no hubo slot ese día para esos tres servicios. No se creó ni retuvo reserva.

Caja:
- Wix Data V2 devuelve 0 elementos en `CajaActual`.
- No se inicializó `CAJA_PRINCIPAL` ni el fondo de 300 EUR: requiere recuento físico y confirmación de caja real.
- Issue #525 sigue abierto para concurrencia/CAS Runtime, read-back y bootstrap con efectivo contado.

Roles:
- Bookings Staff V2: tres proveedores con recurso reservable; la cuarta ficha es Nacho Ortega sin recurso de servicio.
- El GUID del rol personalizado `ROL MIEMBROS PROPIETARIO` no está expuesto por la API de roles de cuenta consultada; requiere lectura en Wix Dashboard/identidad propietaria.

## 3. Código, deuda y módulos diferidos

- `#htmlAdmin.txt` tiene en Git el botón CSV del libro de facturas y bridge permitido; aún falta sincronizar el embed en Wix Editor y comprobarlo en Runtime.
- `#htmlTPV.txt` y `#htmlAdmin.txt` tienen exportes Z en código; no se ha ejecutado Playwright Runtime.
- El gate global `SHAREPOINT_SYNC_CONFIG.ENABLED` se elimina en la PR actual; una vez integrada y publicada, el cron horario ejecutará los dominios por defecto. No se han ejecutado uploads Graph, ACL/secrets ni canarios en esta intervención. `HistoricoCierresZ` permanece histórico/read-only y no se exporta por defecto.
- `AEAT_TPV_FISCAL_WRITES_ENABLED=false`; Veri*Factu fuera del MVP. `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- No se retiraron `isCajero`/`LEGACY_CASHIER_ROLES`: el repositorio actual no muestra consumo en la página activa, pero el código publicado del Editor no es legible desde esta conexión; no se puede demostrar cero callers Runtime. `requireAdmin` sí tiene callers en `aeatGatewayBridge.web.js` y `horario.web.js`.
- `MovimientosCaja_beforeUpdate` es un hook CMS; la protección de escritura de `HistoricoCierresZ` preserva su condición read-only. No se clasifican como código muerto.
- La rama de pricing plans se conserva porque Rayos V mantiene un plan real vinculado.

## 4. Bloqueos vitales para GO

1. **Branch Protection:** propietario/admin debe exigir PR, Backend offline quality gates, Wix platform guards y Documentation quality; la integración actual devuelve 403.
2. **Wix Editor:** sincronizar HTML embeds, retirar el bloque plantilla de Home (Bobby Fitness Studio / descarga de app), revisar Twipla/Chaty/BestChat, WhatsApp y ACL de `/tpv` y `/zona-marian`. La conexión no ofrece edición/desinstalación ni lectura completa de apps de terceros.
3. Obtener GUID real de `ROL MIEMBROS PROPIETARIO` y probar Staff/Propietaria en Runtime.
4. Inicializar CajaActual solo tras recuento físico del fondo de apertura.
5. Ejecutar baterías Runtime y E2E controladas sin cobros reales; validar datáfono, impresora 80 mm y cajón.
6. SharePoint writer: retirada del gate global solicitada y propuesta en PR; no ejecutar Runtime ni publicar hasta verificar CI, destino canónico, identidad/ACL app-only, mapping de privacidad y read-back. Recuperación TPV programada sigue sujeta a autorización específica.

**RELEASE: NO-GO.** CI offline está verde; no hay aceptación Runtime, E2E comercial ni verificación física.

## 5. Revisión de cierre e inventario vivo

- Main HEAD vigente: `b86aa43c5a5e6f79770e44df2a4942943b8e6b79`; Backend offline, Wix platform guards y Documentation quality SUCCESS post-merge de #2213.
- PR #2176 sigue siendo la única PR abierta: OPEN no-Draft, head `60e05042e12c06a80344d42d669a009b608e2d54`, base antigua, `mergeable=false`; no integrar cron ni escrituras TPV sin autorización específica. PR #2213 y #2214 integradas; #2212, #2210 y #2207 cerradas sin merge.
- Issues abiertas: 30. Inventario y dictamen individual en [auditoría de cierre e inventario vivo](audits/2026-12-29-project-closeout-review.md). No cerrar issues con criterios Runtime/tenant/seguridad/conciliación no demostrados.
- Branch API confirma `protected=false` / `protection.enabled=false`; issue #210 abierta.


# SNAPSHOT DE AUDITORÍA DOCUMENTAL — 2026-12-29 (baseline actualizado; supersedido por el bloque superior)

> Este bloque es la cabecera vigente del estado. Los cortes fechados posteriores deben añadirse aquí arriba. El contenido histórico inferior se conserva para trazabilidad y no prevalece sobre esta cabecera ni sobre lecturas nuevas.

## GitHub — estado F0

- Repositorio: `nachoortegazgz/marianmadridz`; rama consultada: `main`.
- HEAD F0 actual: `6a09dd011b885b74fd5fa24c4acaae7799429be1` — `fix(admin): expose fiscal invoice register CSV download`.
- PR #2165 integrada en `314dc6dc99bae28c13e240b06020c9e98c9f815f`; conserva auditoría post-edición y corrección documental del discriminador Ticket Z.
- PR #2166 integrada en `63d6332ca7f8d8403e6fd6f938e151dcb4293b4d`; `MovimientosCaja.movementType=TPV_TICKET_Z` y `payloadFiscal.logicalCollection=TPV_LOGICAL_TICKET_Z`.
- PR #2175 integrada en `083f7919167f74efbaf5b3dbdcece676fdc36dec`; documenta el gate de autorización para jobs y recuperación de cobros pendientes.
- PR #2173 integrada en `7f06391b44ccbaee51bdba2559a0bac7b7cca41f`; normaliza el lector físico `MovimientosCaja` y sus pruebas contractuales.
- PR #2171 cerrada sin merge. PR #2176 abierta para recuperación programada de ventas TPV; añadir jobs/cron y escrituras de recuperación exige autorización específica del propietario. No forma parte de esta consolidación.
- PR #2174 abierta: esta consolidación documental en la rama `docs/ai-governance-consolidation-20261229-r2`; consultar GitHub para su head SHA vigente.
- Checks en main HEAD F0: Wix platform guards SUCCESS (run `52469610990`); Documentation quality SUCCESS (run `52469611031`); Backend offline quality gates SUCCESS (run `52469611106`).
- Issues abiertas relevantes observadas: #1931 (auditoría/actualización selectiva de SDK Wix) y #1640 (backlog de release MVP NO-GO). No es un inventario exhaustivo.

## Estado de aceptación y restricciones

- RELEASE global y reservas: NO-GO; GitHub/CI no acredita sincronización con Wix Editor, Runtime autenticado, checkout/pago E2E ni conciliación completa.
- Cinco HTML embeds: sincronización manual al Wix Editor clásico y validación visual Runtime pendientes.
- TPV: no hay recuperación automática programada integrada/activada al corte F0. PR #2176 sigue abierta y requiere autorización específica para job/cron y escrituras de recuperación. La operatividad autenticada, roles efectivos, ventas/pagos/devoluciones, arqueo X, segundo recuento, cierre Z, read-back y conciliación requieren batería Runtime.
- Reservas: checkout, persistencia/read-back y conciliación F1/F2 requieren aceptación Runtime/E2E; no inferirla de los tests offline ni del read-back de configuración.
- SharePoint/Graph: permisos app-only, upload/read-back desde Wix y conciliación Runtime no acreditados; no activar writers ni cron por este documento.
- AEAT/Veri*Factu: fuera del MVP; `TEST_EXTERNAL`; producción fiscal bloqueada. No cambiar flags, remisiones ni writers.
- No se ejecutaron cobros, notificaciones, automatizaciones, jobs, escrituras CMS/SharePoint ni publicación durante esta auditoría documental.

## Próxima acción

Completar los checks de PR #2174 sobre su SHA final, revisar diff y mergeability. Integrar solo si todos los checks requeridos SUCCESS y la rama permanece actualizada con main; después verificar merge SHA y CI post-merge.

---

# CORTE OPERATIVO VIGENTE — 2026-12-29 (HEAD main revalidado)

> Este bloque es la cabecera vigente del estado. Los cortes fechados posteriores deben añadirse aquí arriba. El contenido histórico inferior se conserva para trazabilidad y no prevalece sobre esta cabecera ni sobre lecturas nuevas.

## GitHub — estado F0

- Repositorio: `nachoortegazgz/marianmadridz`; rama consultada: `main`.
- HEAD F0 actual: `c58b86824b6efbe3657cdbab6ef453ce7237da60`; corte documental revalidado después de las últimas actualizaciones de estado y auditoría.
- PR #2165 integrada en `314dc6dc99bae28c13e240b06020c9e98c9f815f`; conserva auditoría post-edición y corrección documental del discriminador Ticket Z.
- PR #2166 integrada en `63d6332ca7f8d8403e6fd6f938e151dcb4293b4d`; `MovimientosCaja.movementType=TPV_TICKET_Z` y `payloadFiscal.logicalCollection=TPV_LOGICAL_TICKET_Z`.
- PR #2175 integrada en `083f7919167f74efbaf5b3dbdcece676fdc36dec`; documenta el gate de autorización para jobs y recuperación de cobros pendientes.
- PR #2173 integrada en `7f06391b44ccbaee51bdba2559a0bac7b7cca41f`; normaliza el lector físico `MovimientosCaja` y sus pruebas contractuales.
- PR #2171 cerrada sin merge. PR #2176 abierta para recuperación programada de ventas TPV; añadir jobs/cron y escrituras de recuperación exige autorización específica del propietario. No forma parte de esta consolidación.
- PR #2174 abierta: esta consolidación documental en la rama `docs/ai-governance-consolidation-20261229-r2`; consultar GitHub para su head SHA vigente.
- Checks en main HEAD F0: Documentation quality SUCCESS (run `52468226637`); Backend offline quality gates IN_PROGRESS (run `52468226599`). Wix platform guards SUCCESS en main previo `7f06391b44ccbaee51bdba2559a0bac7b7cca41f` (run `52467759884`); no se observó run para el HEAD actual.
- Issues abiertas relevantes observadas: #1931 (auditoría/actualización selectiva de SDK Wix) y #1640 (backlog de release MVP NO-GO). No es un inventario exhaustivo.

## Estado de aceptación y restricciones

- RELEASE global y reservas: NO-GO; GitHub/CI no acredita sincronización con Wix Editor, Runtime autenticado, checkout/pago E2E ni conciliación completa.
- Cinco HTML embeds: sincronización manual al Wix Editor clásico y validación visual Runtime pendientes.
- TPV: no hay recuperación automática programada integrada/activada al corte F0. PR #2176 sigue abierta y requiere autorización específica para job/cron y escrituras de recuperación. La operatividad autenticada, roles efectivos, ventas/pagos/devoluciones, arqueo X, segundo recuento, cierre Z, read-back y conciliación requieren batería Runtime.
- Reservas: checkout, persistencia/read-back y conciliación F1/F2 requieren aceptación Runtime/E2E; no inferirla de los tests offline ni del read-back de configuración.
- SharePoint/Graph: permisos app-only, upload/read-back desde Wix y conciliación Runtime no acreditados; no activar writers ni cron por este documento.
- AEAT/Veri*Factu: fuera del MVP; `TEST_EXTERNAL`; producción fiscal bloqueada. No cambiar flags, remisiones ni writers.
- No se ejecutaron cobros, notificaciones, automatizaciones, jobs, escrituras CMS/SharePoint ni publicación durante esta auditoría documental.

## Próxima acción

Completar los checks de PR #2174 sobre su SHA final, revisar diff y mergeability. Integrar solo si todos los checks requeridos SUCCESS y la rama permanece actualizada con main; después verificar merge SHA y CI post-merge.

---

# Corte de consolidación GitHub — 2026-12-28 (post-merge)

# Estado de código actualizado — 2026-12-28

- Código `main` verificado antes de este addendum: `ba8146de9dc15b397bf8ab0d8dfb0afb1d2a064e`.
- `FISCAL_EXTERNAL_INTEGRATION_READ_ONLY` y `C3_READ_ONLY_MODE` retirados; C3 SharePoint acepta `BUSINESS_ARCHIVE` solo desde movimientos `recordSource=INTERNAL` con secuencia, timestamp, hash, previousHash, schemaVersion, traceId, transactionId y fiscalPeriod válidos. Filas QA/simuladas se excluyen; filas ambiguas bloquean el paquete.
- Los paquetes C3 conservan `ACCOUNTING_REVIEW_DRAFT` / `INTERNAL_DRAFT_ONLY`; AEAT sigue aislada por sus flags propios. No se ha ejecutado upload Graph real ni Runtime.
- `accountingLedger.js` y sus suites exclusivas se retiraron en PR #2098 por ausencia de callers; `LibroAsientosContablesDetalle` y sus hooks CMS se conservan, sin posting PGC automático.
- `MovimientosCaja` read-only Wix: 1 fila actual, marcada `qa-evidence` / `qa` / `synthetic`; no hay fila de negocio confirmada en esa lectura.

- HEAD de código verificado en el corte post-merge: `1cf909fc000bcbaabcedd142e106c5a5c6aec321`; la actualización documental final se integró después mediante PR #2091.
- PR abiertas: 0. Issues abiertas: 32; se mantienen abiertas cuando requieren evidencia de Runtime, tenant, seguridad, pagos o aceptación fiscal.
- PR #2088 integrada mediante merge commit `1cf909fc000bcbaabcedd142e106c5a5c6aec321`: restaurado `EXECUTION_TRACES_SYNC_ENABLED=false` y el guard fail-closed para cualquier llamada cuyo conjunto de dominios incluya `executionTraces`, también en llamadas mixtas.
- CI post-merge sobre el HEAD final: Backend offline quality gates SUCCESS (run 52379097578); Wix platform guards SUCCESS (run 52379097546); Documentation quality SUCCESS (run 52379097558).
- `main` informa `protected=false`; la lectura de rules/protection devolvió HTTP 403. Issue #210 sigue abierta; no afirmar que required checks estén configurados.
- Wix GetSiteContext confirma Published, Editor clásico y Velo enabled. No acredita que el HEAD esté sincronizado ni aceptación Runtime.
- SharePoint Wix→Graph: el runner general y su cron están habilitados en código; no se acredita ejecución Runtime, grant app-only `Sites.Selected: write`, ACL efectiva, upload/read-back ni SHA-256 desde Wix.
- El writer manual `executionTraces` permanece bloqueado por defecto. No se ejecutó writer Graph, cron, cobro, remisión AEAT, automatización ni escritura de CMS/SharePoint en esta consolidación.
- **Decisión: RELEASE NO-GO; proyecto no cerrado.** No cerrar issues de aceptación técnica sin evidencia Runtime/tenant/fiscal ni habilitar producción por tener CI verde.
---

# Baseline operativo vigente — 2026-12-28 (revalidado)


> **Nota de precedencia documental (2026-12-28):** `EXECUTION_TRACES_SYNC_ENABLED=false` es el gate vigente del writer manual `executionTraces`; `SHAREPOINT_SYNC_CONFIG.ENABLED` fue retirado por PR #2074 para el runner general. Las menciones posteriores de retirada del latch pertenecen al snapshot histórico de PR #2084 y quedan supersedidas por la restauración de PR #2088. Para el estado actual prevalece este encabezado y la [auditoría de cierre GitHub](audits/2026-12-28-github-project-closeout.md). Runtime, despliegue y read-back siguen sin acreditarse.

## SharePoint Wix → Graph — actualización 2026-12-28

- PR #2074 fusionada en `main` mediante commit `815d18d154822a9c000001b37d4a7df6c994b5e3`: eliminado `SHAREPOINT_SYNC_CONFIG.ENABLED` y la respuesta `SHAREPOINT_SYNC_DISABLED`; el runner general ya no requiere esa bandera.
- `syncSharePointRegistryJob` invoca directamente `runSharePointSync()`; el cron configurado es horario. Esto habilita el flujo en el código desplegado, no acredita que el nuevo código esté publicado en Wix.
- `SHAREPOINT_SYNC_CONFIG` permanece como configuración de ventana, límites y lock; no es un interruptor de activación. `EXECUTION_TRACES_SYNC_ENABLED=false` mantiene fail-closed el writer manual `executionTraces`; no se incorpora al cron ni a los dominios de negocio por defecto.
- La proyección de datos personales/restringidos continúa fallando cerrada cuando requiere revisión; no se elimina ese control ni se habilitan exportaciones no aprobadas. Se mantienen referencias hash, allowlists, CAS, idempotencia, destino canónico y read-back del writer.
- CI de PR #2074: Backend offline quality gates SUCCESS y Wix platform guards SUCCESS en el SHA de aquella PR. Revalidación post-merge actual: `main@2aab58966ac519ff6546f854cf2915295eafb1d2` con Backend offline quality gates SUCCESS (run 52376360321) y Documentation quality SUCCESS (run 52376360440). Estos checks no acreditan Runtime Wix ni sincronización del código.
- Wix Runtime app-only, grant `Sites.Selected` con `write`, upload/read-back SHA-256 desde Wix y conciliación E2E: NOT RUN / no acreditados. No afirmar sincronización productiva operativa hasta esa validación.
- AEAT permanece aislado, sin cambios.

---

- **GitHub main**: PR #2062 y #2064 integradas por squash. La PR #2064 actualiza el plan de cuarentena: el filtro explícito `filterQaSyntheticDispositions` está implementado y probado offline; sigue pendiente el read-back actual de los tres controles y la persistencia de disposiciones por el WebMethod admin canónico.
- **Wix tenant**: GetSiteContext consultado directamente el 2026-12-28 devuelve **Published**, Editor clásico, Velo enabled, locale ES, timezone Europe/Madrid y moneda EUR. Wix Bookings, Payments, Stores V3 y Members Area están instalados. Esta lectura de metadatos no acredita sincronización del SHA de GitHub con Wix ni aceptación Runtime.
- **Automations**: el inventario de 11 ACTIVE descrito en la PR #2052 procede de una lectura previa y no está revalidado contra esta lectura actual del tenant. No asumir que siga vigente. No disparar triggers, tareas Agent Maker ni jobs; obtener inventario read-only actualizado antes de QA.
- **Compensaciones QA**: no ejecutar el cron ni reintentar compensaciones antes de verificar los tres controles y registrar las disposiciones explícitas mediante el WebMethod admin canónico.
- **Release**: NO-GO. Sin checkout Bookings de prueba oficialmente soportado no se aceptan F1/F2, expiración/late payment ni lifecycle F2. Runtime Wix, roles efectivos, concurrencia CajaActual, webhooks y SharePoint Graph no se declaran aceptados por CI offline.
- **Seguridad**: no se ha publicado Wix ni cambiado pagos, reservas, CMS, roles, permisos, automatizaciones, secretos, writers fiscales, AEAT o SharePoint en esta revalidación.

---

# Reservas online — backlog de auditoría incorporado (2026-12-28)

- Se incorpora la auditoría RES-01–RES-14 en [backlog de reservas online](audits/2026-12-28-reservas-online-auditoria-pendientes.md).
- La revisión adicional RES-15–RES-28 se reconcilió contra el main vigente y quedó registrada en el mismo backlog. PR #2067 contiene las correcciones RES-15 (ventana de fechas públicas y bloqueo de servicios Bookings sin onlineBooking.enabled), RES-26 (revision estricta) y RES-28 (merge conservador de proyecciones). RES-18 ya estaba protegido por retirada lógica condicional CAS en dataAccess.
- PR #2067 fusionada en `3ca99c678f15360a0a3ea06a796fa92782dc7e4a`; CI del SHA final `3ddd36d3f48e4a168bfde1b8d797693305d1e551`: Layer 1 62/837, Layer 2 42/417, suite 197/1.684, 0 fallos; Wix platform guards y Documentation quality PASS.
- PR #2068 (límites de duplicidad Bookings) fusionada en `b01360c2b12545ee4bacd70d28867c42154d12e4`.
- PR #2069 (RES-19 Cart V2 lifecycle) fusionada en `fb4b0ca33f22c6e9fc678686fde10ee7101304ee`; CI del SHA `aebe6c7ebb5d1d5d5aa9dfa0ae8f271e4029dd84`: Layer 1 62/839, Layer 2 42/417, suite 197/1.686, 0 fallos; Wix platform guards y Documentation quality PASS.
- Pendientes de reservas: rate limiting anónimo por visitante/IP, DTO público de staff, transporte/invalidez de tokens, carritos huérfanos con cleanup fallido, importe total esperado, revalidación nativa antes del checkout, minimización de DTO de confirmación, idempotencia de checkout, monitorización/reconciliación de locks, respuestas tardías tras pérdida de lease y matriz reserva/pago. No se declaran resueltos por la CI offline.
- RELEASE de reservas continúa NO-GO: sin Preview/Runtime/E2E autenticado, lectura posterior de Wix Bookings/Order ni aceptación de flujos F1/F2 y pagos.
- P0 de aceptación: timeout/resultado desconocido, integridad/recuperación F1-F2, checkout abandonado y confirmación de pago real.
- Lectura preliminar del código actual: hay mecanismos existentes para `RESULT_UNKNOWN`, intents/compensaciones, revalidación de slots, identidad Wix server-side y reconciliación de checkout/eventos. No se declaran aceptados hasta probarlos.
- RES-04 no se clasifica como defecto: el contrato vigente exige mismo recurso F1/F2 y F2 auxiliar con exposición; cambiarlo requiere modificación expresa del requisito.
- Baseline citado por el informe: `02e52b6feadf7eb505f91808768b26b08a6cb0ea`. Debe reconciliarse con HEAD antes de implementar. Esta incorporación no modifica código productivo.
- Pruebas ejecutadas en este lote: inspección estática focalizada. Preview, Runtime, tenant y E2E no ejecutados. Estado de reservas online: NO-GO hasta completar gates P0.

---

# Cierre Z — autorización de operador TPV (2026-12-28)

- El cierre Z manual está autorizado para todo operador TPV que supera el guard backend compartido: desarrollador allowlisted, MEMBER con rol STAFF o PROPIETARIO y USER colaborador con vinculación Bookings Staff CONNECTED + rol de sitio explícito.
- `generarCierreZ` usa `resolveTpvContext`, que aplica `requireTpvStaffCollaboratorAccess`. No depende de una autorización adicional de gerencia.
- Las migraciones administrativas y exportaciones Z históricas siguen protegidas por `requireTpvMarianManager`; no se amplían esas capacidades.
- Se mantienen íntegros el segundo recuento obligatorio, el bloqueo de sesión pendiente, el control de devoluciones pendientes, idempotencia, persistencia y read-back del cierre.
- Sin pruebas Runtime ni cierres reales; CI offline contractual verifica el reparto de guards.

---

# Consolidación TPV, Business Coach y estado de PR (2026-12-28)

- Integradas: PR #2038 (portal privado), #2039 (acceso desarrollador TPV), #2041 (metadatos de origen SharePoint), #2044 (retención/refresh Business Coach), #2046 (evidencia documental), #2049 (tests de retención), #2051 (privacidad de identificadores Wix), #2053 (legibilidad de catálogo/ticket TPV), #2054 (Cierre Z para operadores autorizados) y #2055 (Availability V2 location enum).
- PR #2054, SHA de PR `fffe93835f550f02133c0cf0348491c48a73fc13`, squash merge `97ec1ab08af0abff08fa70689172d0695f8ad683`. CI PASS: Layer 1 62 suites / 833 tests; Layer 2 42 suites / 417 tests; suite completa 197 suites / 1.680 tests / 0 fallos; P0 tests, Wix eCommerce cart/transactions/TPV y ESLint PASS; Wix platform guards y Documentation quality PASS.
- PR #2055, SHA de PR `a23941216adbe405242654bb50302de8816195dd`, squash merge `543545b822ac25c896d20b22bc25a52fcc6ff5b4`. Corrige Availability V2 a `locationType: BUSINESS`; mantiene el enum propio del booking writer separado. CI PASS: Layer 1 62/833, Layer 2 42/417, suite 197/1.680, 0 fallos, P0 tests, SDK Wix y ESLint PASS.
- `#htmlTPV`: eliminado botón manual `refreshCatalog`; bootstrap Wix de configuración, CajaActual, servicios y productos al iniciar; re-sincronización MM_READY/MM_CONTEXT al recuperar foco/visibilidad con throttle de 5 s; Avenir Light, mayúsculas y +2 pt; foco visible, live regions, labels, botones `type=button`, catálogo accesible por teclado y jerarquía tipográfica legible.
- Acceso TPV: desarrollador mediante USER ID Wix exacto allowlisted + token activo + siteId exacto; MEMBER STAFF/PROPIETARIO y USER colaborador con vínculo Bookings Staff CONNECTED + rol explícito. `generarCierreZ` usa el guard común de operador, por lo que STAFF, PROPIETARIO y desarrollador pueden cerrar Z. Las migraciones administrativas y exportaciones Z históricas siguen siendo manager-only.
- SharePoint: PR #2041 añadió referencias de origen; PR #2051 elimina los identificadores Wix sin procesar de los artefactos y conserva referencias hash. No se ha activado writer externo ni automatización de remisión.
- `#htmlAdmin`: radar oficial con refresco cada 60 min mientras está abierto/visible, pausa al ocultarse, retención local de noticias ordinarias (14 días fechadas/7 días sin fecha fiable), importantes no vistas hasta marcarlas vistas y supresión de reaparición durante 90 días. Persistencia local por navegador/dispositivo, no compartida entre miembros.
- No se ha publicado ni sincronizado código con Wix. No se han cambiado roles ni permisos nativos de la página TPV en el tenant; acceso efectivo para USER colaborador y MEMBER autorizado pendiente de prueba autenticada en Preview/Runtime. No se han ejecutado cobros ni cierres reales.
- PR #2040 cerrada como duplicada de #2044; PR #2048 cerrada como sustituida por consolidación posterior. PR #2052 (inventario de automatizaciones) sigue abierta y no integrada; requiere revalidación del SHA/CI y contraste de su inventario con el tenant. PR #2053 está fusionada.

---

# TPV — acceso, tipografía y sincronización automática (2026-12-28)

- Se elimina el botón manual `Actualizar catálogo`; el catálogo se obtiene en el bootstrap inicial autenticado de Wix.
- El widget vuelve a solicitar el bootstrap al recuperar foco/visibilidad, con límite de frecuencia de 5 s. La respuesta refresca catálogo y estado de caja a través del protocolo MM_READY/MM_CONTEXT existente.
- El acceso de desarrollador TPV se limita al Wix USER ID exacto de `ADMIN_PORTAL_ACCESS.DEVELOPER_WIX_USER_IDS`, con token activo y siteId exacto. No se relaja el acceso de otros USER: siguen necesitando vinculación CONNECTED con Bookings Staff y rol de sitio explícito.
- Los MEMBER mantienen los roles Wix canónicos existentes: STAFF por ID de rol exacto y PROPIETARIO/Admin por los contratos actuales. Los endpoints de cierre Z y migraciones conservan autorización de gerencia; el desarrollador allowlisted satisface ese nivel.
- La interfaz aplica Avenir Light, mayúsculas y +2 pt a las declaraciones tipográficas explícitas; se refuerzan foco visible, estados anunciados y controles de catálogo nativos de teclado.
- Sin cambios en cobros, ledger, AEAT, permisos CMS, roles Wix, datos productivos, secretos ni publicación. La configuración nativa de acceso de página TPV no se ha modificado desde este lote; requiere verificación del tenant Wix.

---

# #htmlAdmin — acceso privado y responsive (2026-12-28)

- PR #2034 integra Business Coach, fuentes oficiales y métricas TPV de solo lectura; PR #2035 corrige el import de `queryTpvRecords`. PR #2031 y PR #2033 se cerraron como duplicadas/superadas, sin fusionar sus cambios.
- PR #2037 integrada mediante squash en `3115382a49ab00bd8e0bbe9482b208a411629a14`. Checks del head `832fe889761dbbeca16fbd7dcf635d634991348b`: Backend offline quality gates SUCCESS (run `52342232783`), Wix platform guards SUCCESS (`52342233050`) y Documentation quality SUCCESS (`52342232776`). Checks post-merge sobre `main`/`3115382a49ab00bd8e0bbe9482b208a411629a14`: Backend offline quality gates SUCCESS (`52342477211`), Wix platform guards SUCCESS (`52342477195`) y Documentation quality SUCCESS (`52342477184`).
- El portal admite únicamente dos principales: Marian mediante coincidencia exacta de MEMBER + contactId con el registro canónico Bookings Staff; desarrollador mediante token Wix activo de tipo USER, `subjectId` exacto allowlisted y `siteId` del sitio Marian.
- La visibilidad de la página y el widget no son la frontera de seguridad. `checkAdminPortalAccess` y los WebMethods Business Coach usan `Permissions.Anyone` solo como transporte; la autorización efectiva se resuelve en backend y falla cerrada.
- `#htmlAdmin` utiliza flujo vertical natural, sin scroll vertical anidado, grid de 12 columnas en escritorio, dos columnas en tablet y una columna en móvil; la navegación se envuelve en pantallas estrechas.
- El resto de acciones de TPV, fiscalidad y documentos conserva sus guards de dominio existentes. No se amplían roles TPV ni se cambian permisos CMS.
- No se ha sincronizado ni publicado código en Wix. Preview/Runtime autenticado para Marian y desarrollador, y rechazo de otras identidades, siguen pendientes.

---

# Auditoría — writer app-only Wix y Runtime autenticado (2026-12-28)

**Baseline:** `main@859d07111eb1c4bc83caa76937d913838a51eee0`. Sitio Wix `188bed94-177c-4bc9-a9f0-35080d874f3e`.

## Resultado ejecutivo

**NO-GO para activar el writer.** Los cinco nombres de secretos `MM_GRAPH_*` requeridos existen en Wix Secrets Manager. Se consultó únicamente la lista de metadatos; no se invocó `Get Secret Value`, no se copiaron ni modificaron credenciales. El preflight Velo actual es Admin-only y read-only, pero no se pudo invocar desde las herramientas disponibles: Wix Site API/Secrets metadata no expone una llamada directa a WebMethods Velo del Editor clásico.

La última evidencia Runtime de app-only es histórica, aportada el 2026-12-22: `runSharePointAppOnlyPreflight` devolvió `OK`, token Bearer, `roles=[Sites.Selected]`, Graph drive-root HTTP 200 y cero escrituras. No demuestra el estado actual ni el grant de escritura. No se debe tratar como revalidación del 2026-12-28.

## Wix y Secrets Manager — lectura actual

- `GetSiteContext`: sitio Published, Wix Classic Editor, Velo enabled, EUR, Europe/Madrid.
- La operación oficial `List Secret Info` (GET `/_api/cloud-secrets-vault-server/api/v1/secrets`) confirmó que existen los nombres:
  - `MM_GRAPH_TENANT_ID`
  - `MM_GRAPH_CLIENT_ID`
  - `MM_GRAPH_CLIENT_SECRET`
  - `MM_GRAPH_SITE_ID`
  - `MM_GRAPH_DRIVE_ID`
- No se ejecutó `Get Secret Value`; no se copiaron, rotaron ni modificaron credenciales.
- Código actual: `src/backend/exports/sharePointPreflight.web.js`. `runSharePointAppOnlyPreflight` usa `Permissions.Admin`, token client-credentials y Graph GET; devuelve solo DTO sanitizado (`ok/status/errorCode/checkedAt/configured/identityValid/reachable`). No realiza uploads.
- `runSharePointSyncDryRun` también es Admin-only y read-only.

## SharePoint — destino y artefacto existente

Biblioteca canónica: `MarianMadrid_RegistroFiscal`, drive ID `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.

La ruta física `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/Ejecuciones/2026/12` existe. Contiene `TPV-SIMULACRO-20261228-QA-20261228-CCNFMRC.json`:
- Creado 2026-12-28 08:48:41Z; revisión 8.0; 5,758 bytes.
- El contenido declara `PREPARED_CI_PASS_RUNTIME_NOT_EXECUTED`, `tpvUiInvoked=false`, sin apertura de caja, ventas, pagos, devoluciones ni cierre Z.
- La revisión de SharePoint atribuye la creación/modificación a usuario Marian Madrid mediante aplicación `Microsoft Graph` (conector delegado), no al client ID de la aplicación Wix. Por tanto, este archivo no demuestra que el writer app-only de Wix funcione.
- La ACL leída en carpeta/archivo muestra grupos humanos y permisos de usuario; no muestra un principal de aplicación en esas entradas. Esta lectura de item ACL no prueba ni descarta el permiso app-only asignado en el sitio.
- `QA_Annotations/2026/12` también existe y contiene un canario delegado anterior; no se modificó ningún archivo en esta auditoría.

## Gates de código

- La bandera global `SHAREPOINT_SYNC_CONFIG.ENABLED` fue retirada en PR #2074; el cron horario invoca `runSharePointSync()` en el código de `main`. La aceptación Wix Runtime/Graph app-only sigue pendiente.
- La restauración de PR #2088 mantiene `EXECUTION_TRACES_SYNC_ENABLED=false` y bloquea `syncExecutionTracesToSharePoint` hasta aprobación explícita y aceptación app-only/ACL/Runtime/read-back. `requireTpvMarianManager` se conserva como autorización de identidad, no como sustituto del gate.
- El método manual `syncExecutionTracesToSharePoint` está protegido por `requireTpvMarianManager` (rol ADMIN o rol manager TPV); su dominio se limita a `executionTraces`.
- El writer histórico de `QAE2ESimulaciones` está retirado; `QAE2ESimulaciones` no existe en Wix LIVE. No recrear la colección ni restaurar el writer QA antiguo.
- La ruta lógica de trazas es `.../08_Documentos/Ejecuciones/AAAA/MM`; su existencia física actual ya está comprobada, pero ACL app-only y escritura/read-back Wix siguen sin demostrar.

## Runtime autenticado — campañas disponibles

Los workflows actuales son `wix-preview-readonly-battery.yml` y `wix-booking-preview-authenticated-readonly-runtime.yml`. Ambos son `workflow_dispatch` y solo ejecutan lecturas:
- TPV Preview requiere `WIX_TPV_STORAGE_STATE_JSON` y la URL exacta del Wix Editor `external_preview` definida como default en el workflow.
- Bookings autenticado requiere `WIX_BOOKING_STORAGE_STATE_JSON` o `WIX_BOOKING_MEMBER_STORAGE_STATE_JSON`; apunta al sitio publicado `?rc=test-site` para lectura, no es aislamiento CMS.
- Ejecución #52182482078 (2026-12-27): TPV falló en la guardia de host/ruta Preview antes de validar storage state o abrir navegador. No prueba ausencia/presencia del secreto.
- Ejecución #52182473648 (2026-12-27): Bookings finalizó como `SKIPPED_SITE_DRAFT`; no consumió sesión autenticada ni navegó disponibilidad.
- El contexto Wix actual es Published. Una nueva ejecución debe seleccionar `expected_site_state=published`, mantener la URL externa Preview exacta por defecto para TPV y verificar que ambos storage-state secrets están configurados. La conexión GitHub disponible permite leer y revisar Actions, pero no despachar `workflow_dispatch`; el lanzamiento debe realizarse desde GitHub Actions.

## Qué falta para habilitar escritura app-only

1. Ejecutar en Wix Preview, como Admin, `runSharePointAppOnlyPreflight`. PASS exige `status=OK`, `configured=true`, `identityValid=true`, `reachable=true`. No publicar Wix para ejecutar este diagnóstico.
2. En Entra, verificar que la aplicación de `MM_GRAPH_CLIENT_ID` conserva Microsoft Graph **Application** permission `Sites.Selected` con admin consent. No añadir `Sites.ReadWrite.All` ni `Sites.FullControl.All` a la app operativa.
3. En el sitio `MarianMadridCumplimiento`, verificar el grant específico de esa aplicación. Para writer se requiere rol de sitio `write` (el permiso `read` basta solo para preflight GET). La concesión de `Sites.Selected` en Entra, por sí sola, no concede acceso a ningún sitio.
4. La creación/lectura del grant específico requiere un administrador con permiso suficiente para crear permisos de sitio. No hay conector Entra/Graph admin disponible en esta sesión; el conector SharePoint delegado no puede certificar ni conceder este grant.
5. Tras preflight PASS y grant `write` confirmado, ejecutar el canario de upload/read-back SHA-256 desde Wix Runtime y conciliar el resultado. El cron de sync general ya está habilitado en código; no eliminar las proyecciones allowlisted ni los fallos cerrados de privacidad.
6. Ejecutar una única traza sintética `SYNTHETIC_TEST` con UUID, `sourceMarker` explícito, SHA del commit y evidencia escalar allowlisted. Verificar respuesta de upload, GET del mismo item, SHA-256 de bytes leídos y conciliación Wix/SharePoint. No ejecutar TPV/Bookings transaccionales en esta prueba.
7. Si el writer no admite reset exacto, no borrar el archivo; dejarlo como evidencia inmutable y documentar el item ID.

Microsoft exige dos controles independientes para `Sites.Selected`: consentimiento de la aplicación y concesión explícita en el sitio. Referencias oficiales:
- [Selected permissions overview](https://learn.microsoft.com/graph/permissions-selected-overview)
- [Create site permission](https://learn.microsoft.com/en-us/graph/api/site-post-permissions)
- [Microsoft Graph permissions reference](https://learn.microsoft.com/graph/permissions-reference)
Wix:
- [List Secret Info](https://dev.wix.com/docs/api-reference/business-management/secrets/list-secret-info)
- [Velo web modules and permissions](https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/backend-code/web-modules/about-web-modules)
- [Testing code in Preview](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/testing-monitoring/testing-troubleshooting/about-testing-your-code-in-preview-mode)

## Seguridad y dictamen

No se modificaron secretos, Entra, ACL, Wix Editor, flags, cron, CMS, Bookings, TPV, Payments, AEAT ni archivos SharePoint. No se ejecutó writer Wix ni una prueba autenticada nueva.

**Dictamen: NO-GO para activar writer y RELEASE NO-GO.** Mantener cerrados los writers hasta completar los gates anteriores. El estado actual acredita la presencia de nombres de secretos y una ruta física; no acredita el valor de configuración, el token actual, el grant app-only de escritura ni la ejecución autenticada.

---

# Estado operativo actualizado — consolidación final (2026-12-28)

> Corte posterior a PR #2023. Este bloque prevalece sobre addenda anteriores; los checks se atribuyen exclusivamente a los SHA y runs indicados.

**HEAD de main verificado:** `7c78ae494bb208c686d8f0ca5e27b9a22fa1f148`.

## PRs integradas y limpieza de deuda

- **#2016 MERGED** `495840bb18da7bf35514161703f1d74e0ec7bd75`: expiración de alertas terminales. Backend quality gates y Wix platform guards SUCCESS (runs `52322972452`, `52322972332`).
- **#2017 MERGED** `5cc82acbad81274b21121635174fc8e01cf12f66`: validación de updates CitasF2, depósito público validado y exportaciones Z CSV en ZONA MARIAN. Backend offline quality gates y Wix platform guards SUCCESS (runs `52323607995`, `52323607987`).
- **#2015 MERGED** `abf109b0acb3a485fec0c48e97e9098b1493dc7e`: dossier de Capa Externa, arquitectura e índice.
- **#2018 MERGED** `b2e5df71a89b57fdc6e04f56d070b31a1b4d9bde`: retirado `ESQUEMA_CMS.md` duplicado de raíz; `docs/ESQUEMA_CMS.md` permanece canónico. Documentation quality y backend gates SUCCESS (runs `52323874717`, `52323874866`).
- **#2021 MERGED** `b5f55a5c284d14f2b4185ca59379df3e5dc02aaa`: elimina la segunda copia literal de la allowlist legacy de roles; `LEGACY_CASHIER_ROLES` reutiliza el array congelado `ALLOWED_STAFF_ROLES`. Backend offline quality gates y Wix platform guards SUCCESS (runs `52324265104`, `52324265197`).
- **#2023 MERGED** `7c78ae494bb208c686d8f0ca5e27b9a22fa1f148`: limpieza consolidada de DAL y tombstones M365. Retira `bulkInsert`, `bulkUpdate`, `bulkRemove`, guards y wrapper elevado sin consumidores productivos; conserva `bulkPatchItems`. Retira dos workflows M365 no-op, script `SCRIPT_RETIRED` y tests exclusivos. Post-merge: Documentation quality, Wix platform guards, SharePoint PowerShell syntax y Backend offline quality gates SUCCESS (runs `52325015195`, `52325015153`, `52325015292`, `52325015206`). Backend Layer 1, Layer 2, suite offline completa, pruebas P0 modificadas, validadores Wix Cart/Transactions/TPV y ESLint SUCCESS; npm audit SKIPPED por configuración del workflow.
- **#2020 MERGED** `310b559de7062a1ad97c84603a6b8aaee4c0bbe6`: addendum anterior de cierre e índice.
- **#2014 CLOSED, NOT MERGED** por conflictos; la auditoría equivalente está en `docs/audits/2026-12-28-sharepoint-partitions-and-chat-closeout.md`.
- **#2019 y #2022 CLOSED, NOT MERGED**: sus cambios se consolidaron en #2023.

## Verificación de código

- En main se verificó ausencia de `bulkInsert`, `bulkUpdate` y `bulkRemove` en `dataAccess.js`; `bulkPatchItems` permanece.
- Se verificó la ausencia de `assertBulkUpdateAllowed`, `assertBulkRemoveAllowed` y `assertBulkMutationDisabled` en `dataAccessPolicy.js`.
- Los workflows y script M365 retirados ya no existen en main; no se modificaron `sharePointGraph.js`, la biblioteca canónica ni permisos/ACL.
- La fuente CMS canónica `docs/ESQUEMA_CMS.md` permanece y el duplicado raíz no existe.

## Límites vigentes

- Backend/CI offline no acredita Wix Runtime, publicación, checkout, permisos efectivos, persistencia/read-back ni E2E.
- No se ejecutaron cobros reales, reservas reales, notificaciones, automatizaciones, writers externos, escrituras SharePoint ni remisiones AEAT.
- No se ha obtenido el GUID efectivo del rol OWNER desde el tenant Wix.
- La conciliación Graph/SharePoint, permisos app-only/ACL y upload/read-back desde Wix siguen pendientes.
- Se conserva `RELEASE: NO-GO`, `AEAT_TPV_FISCAL_WRITES_ENABLED=false` y `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false`. El gate global C3/SharePoint se retiró; los gates AEAT permanecen independientes.

# Estado operativo actualizado — cierre de correcciones (2026-12-28)

> Este addendum es el corte vigente de esta intervención y prevalece sobre snapshots anteriores de este archivo. No acredita despliegue Wix ni aceptación Runtime.

**HEAD de main verificado al iniciar este addendum:** `b2e5df71a89b57fdc6e04f56d070b31a1b4d9bde`.

## Integración y limpieza verificadas

- **PR #2016 — MERGED** en `495840bb18da7bf35514161703f1d74e0ec7bd75`: añade `expiresAt` a alertas operativas terminales para que la política existente de retención pueda seleccionarlas. Backend quality gates y Wix platform guards SUCCESS (runs `52322972452` y `52322972332`).
- **PR #2017 — MERGED** en `5cc82acbad81274b21121635174fc8e01cf12f66`: valida actualizaciones parciales de `CitasF2` sobre el registro persistido; expone el importe de depósito validado en el DTO público; conecta exportación CSV Z por sesión y mes en ZONA MARIAN. Backend offline quality gates y Wix platform guards SUCCESS (runs `52323607995` y `52323607987`).
- **PR #2015 — MERGED** en `abf109b0acb3a485fec0c48e97e9098b1493dc7e`: incorpora dossier consolidado de Capa Externa, actualiza arquitectura, índice y estado. Sus decisiones no equivalen a ejecución en tenant; sincronización SharePoint continúa deshabilitada.
- **PR #2018 — MERGED** en `b2e5df71a89b57fdc6e04f56d070b31a1b4d9bde`: elimina el esquema CMS duplicado y supersedido de la raíz; conserva `docs/ESQUEMA_CMS.md` como fuente canónica. Documentation quality y Backend offline quality gates SUCCESS (runs `52323874717` y `52323874866`).
- **PR #2014 — CLOSED, NOT MERGED**: GitHub confirmó conflictos contra main. Su evidencia relevante ya está representada en `docs/audits/2026-12-28-sharepoint-partitions-and-chat-closeout.md`, que permanece como auditoría histórica con su corte y límites explícitos. No se forzó una resolución de conflictos ni se sobrescribió el estado vigente.

## Resultado de verificación

- El cambio de retención y las correcciones de contrato de reservas/TPV están integrados y superaron sus workflows offline indicados.
- La eliminación del esquema duplicado está integrada; el esquema canónico permanece.
- El dossier externo y el índice documental están integrados.
- No se ejecutó Wix Runtime/E2E, no se publicó ni sincronizó el sitio, y no se validó la descarga CSV en navegador Wix.
- No se modificaron permisos/roles del tenant, ACL de SharePoint, datos productivos, cobros, notificaciones, automatizaciones, writers externos ni procesos AEAT.

## Bloqueos y release

- El GUID efectivo del rol OWNER debe obtenerse del tenant Wix antes de cambiar la comprobación basada en título.
- La conciliación Graph/SharePoint requiere evidencia de destino, ACL efectiva y upload/read-back desde Wix; no se activa sincronización mientras tanto.
- Bookings V2, reservas duales F1/F2, checkout, persistencia y read-back siguen sujetos a validación Runtime autorizada.
- La página TPV, permisos efectivos y descarga CSV necesitan comprobación en Wix Editor/Runtime.
- Issues #1616, #173 y #210 permanecen abiertas por sus gates específicos. No se cierran por CI offline.
- Se conserva `RELEASE: NO-GO`, `AEAT_TPV_FISCAL_WRITES_ENABLED=false` y `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false`. El gate C3 global se retiró; el archivo SharePoint acepta solo movimientos `INTERNAL` íntegros como `BUSINESS_ARCHIVE/INTERNAL_DRAFT_ONLY`.

# Reconciliación vigente de Capa Externa — 2026-12-28

**Baseline GitHub:** `main@8908a08ae02ce070b55d425f8226ee9d0f0f1393` (lectura directa de `branches/main`).  
**Dossier de negocio y plan:** [CAPA-EXTERNA-DOSSIER-CONSOLIDADO-2026-12-28](architecture/CAPA-EXTERNA-DOSSIER-CONSOLIDADO-2026-12-28.md).  
**Fase:** Fase 1 con evidencias parciales/históricas; Fase 2 pendiente; Fase 3 bloqueada.  
**Release:** `NO-GO`.

## Decisiones vinculantes incorporadas
- Wix CMS/Wix Apps conservan la autoridad de los registros originales; SharePoint recibe copias documentales fieles y derivados aprobados, sin write-back.
- `RawSourceOutbox`, dispatchers y flujos asociados permanecen retirados. No reconstruirlos.
- La bandera global fue retirada en PR #2074; el cron horario invoca el runner incremental. La publicación del código en Wix y su ejecución Graph app-only siguen sin acreditarse.
- Writer externo único previsto: backend Wix → Microsoft Graph app-only. Power Automate queda limitado a observación, alertas y conciliación auxiliar; no extrae Wix ni escribe archivos/libros.
- Se incorpora como objetivo aprobado la separación entre bóveda técnica RAW y biblioteca documental de gestoría. La biblioteca `02_Documentacion_Gestoria` no se considera creada: faltan IDs, ACL, propietario, retención y read-back. El Drive ID abreviado del dossier se resuelve al Drive ID completo de `MarianMadrid_RegistroFiscal`; no debe reutilizarse como ID de una biblioteca nueva.
- Se mantienen las ACL protegidas ya definidas y no se amplían permisos de `Integrantes` en bloque. `08_Auditoria_y_Trazabilidad` permanece read-only; 05 y 07 conservan sus restricciones.
- CSV/XLSX son artefactos derivados, no ledgers ni libros fiscales certificados; mapping y aceptación profesional son gates.

## Estado de código relevante para Fase 2
- `src/backend/exports/csvGenerators.js` ya implementa `generateInvoiceRegisterCsv`, `generateZClosuresCsv` y `selectMonthlyZClosures`; existe test de cabecera/escape/formatos y test contractual de cierres mensuales.
- `src/backend/fiscalAggregator.web.js` importa `generateInvoiceRegisterCsv`.
- `src/backend/tpv/tpvExport.web.js` contiene `getMonthlyZClosuresCsv`, manager-only y read-only, con filtro mensual y cierres confirmados. El límite actual es 1.000 registros; al superarlo falla cerrado. La cabecera Z actual difiere de la propuesta de negocio.
- Por tanto, Fase 2 no parte de cero: quedan mapping fuente→columna, semántica contable, aceptación de gestoría, validación de fuentes CMS, paginación/volumen y alineación de cabecera Z.
- El dossier propone `LibroAsientosContablesDetalle`; el nombre exacto de la colección debe contrastarse con el esquema CMS antes de mapearla. No se asume que ese nombre o sus campos estén ya disponibles.

## Topología / tenant
- Destino actualmente identificado: sitio `MarianMadridCumplimiento`, biblioteca existente `MarianMadrid_RegistroFiscal`, Drive ID completo `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.
- El router de código actual usa rutas funcionales bajo la biblioteca canónica, con excepciones para Cierres Z, Inventario y Laboral; no se ha cambiado para crear ocho raíces nuevas en la raíz del Drive.
- La topología de dos bóvedas se documenta como destino de diseño; la segunda biblioteca requiere creación y lectura tenant posterior, con ID propio.
- No se ejecutó hardening, Apply PnP, creación de biblioteca, cambio ACL, exportación, canario nuevo, upload, read-back ni activación de sync en esta actualización.
- La rama `main` fue leída con `protected=false`, `protection.enabled=false` y required checks `off`; resolver la protección GitHub sigue siendo un gate de gobernanza separado.

# Estado operativo actualizado — 2026-12-28 15:45 Europe/Madrid

> Este corte supersede los snapshots históricos que aparecen más abajo. Main y la evidencia Runtime más reciente son la autoridad.

**HEAD de main verificado:** `7f3e8222614e3957b47f9973c298cf5fa40384a2` (firma verificada). PR #2008 y #2010 integradas mediante squash. PR #2004, #2005 y #2006 siguen integradas.

## TPV — autorización USER

- PR #1996 cerrada sin merge por divergencia; PR #2008 integrada en `c6cc0c996d8696aec297c4279968122563531c2f`.
- USER requiere Bookings Staff único/CONNECTED, coincidencia exacta de `wixUserId` y rol explícito de `STAFF.WEBSITE_ROLE_BY_RESOURCE_ID`. No hereda roles Site Member ni recibe rol por defecto; manager exige mapping ADMIN explícito. MEMBER conserva su ruta de identidad y roles Wix.
- Checks del head final #2008: Backend quality gates run `52317634585` SUCCESS; Wix platform guards run `52317634501` SUCCESS.
- Issue #1616 permanece abierto: falta matriz Runtime autorizada y prueba de operaciones manager-only. CI offline no acredita Runtime.

## SharePoint — inventario mensual

- En las diez ramas RAW canónicas se verificaron los nombres exactos `2026/12` y `2027/01`; cada rama `2027` contiene meses `01`–`12`.
- Excepción: `03_Cierres_Z_Diarios/2026` solo contiene `10`; faltan `2026/12` y `2027/01`, y no existe `2027`.
- No se crearon carpetas: las acciones disponibles no permiten fijar el Drive ID canónico. Se evita escribir en una biblioteca predeterminada ambigua.
- PR #2010 integra el respeto de `Retry-After` de Graph hasta 24 h; la regresión de 62 s y los checks de PR finalizaron SUCCESS.
- Issue #173 permanece abierto para aprovisionamiento dirigido al Drive ID, ACL/grant app-only y upload/read-back desde Wix.

Detalle: [auditoría física SharePoint, TPV y cierre](audits/2026-12-28-sharepoint-partitions-and-chat-closeout.md).

## Wix TPV y gobernanza

- Contexto Wix: sitio Published, Editor clásico, Velo enabled. No se verificó que el SHA de main esté sincronizado con Wix Editor.
- El HTTP 403 del runner sigue pendiente. La configuración de acceso de `/tpv` debe comprobarse en Wix Editor (Pages & Menu → More Actions → Settings → Access/Permissions). No se cambió la ACL de página; no se relajaron guards. La hipótesis de permiso nativo sigue sin demostración Runtime.
- La lectura de `GET /branches/main/protection` devolvió 403 `Resource not accessible by integration`; no se puede certificar si branch protection está activa o ausente. No hay acción de escritura de rulesets disponible. Issue #210 abierto.
- PR #2009 se cerró sin merge por quedar basada en el main anterior; su contenido se reaplicó sobre el main vigente en PR #2011.
- `RawSourceOutbox` y el dispatcher duplicado siguen retirados. Wix CMS es SSOT.
- Se preservan `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false` y `RELEASE: NO-GO`. La exportación C3 a SharePoint está habilitada en código como archivo interno, independiente de AEAT.
- Sin publicación Wix, Runtime, escrituras CMS/SharePoint, pagos, reservas, writers económicos/fiscales, automatizaciones, notificaciones ni purgas en esta intervención.

---

# Addendum — consolidación GitHub (2026-12-28)

**HEAD de main inspeccionado:** `8a599e3da0d0b8deefd015f090d626b7a6b0fb1d`.  
**PR abiertas tras la consolidación:** #1996 (Draft; contrato USER TPV pendiente de evidencia).  
**PR cerradas sin merge:** #1994 (resolución CAS ya integrada en main por #1963), #1995 (duplicada de #1994), #1997 (precedencia de roles, tests y auditoría ya presentes en main). La PR #1998, solo documental, se fusionó en `55874f1b90f866ae42685bd957997d0a02970f7d` tras Documentation quality y Backend offline quality gates SUCCESS (runs `52291361412` y `52291361316`). No se fusionó código de aplicación.

**CI de main:** Backend offline quality gates SUCCESS (run `52289489419`) y Documentation quality SUCCESS (run `52289489405`). No hay checks/workflow runs de evento pull_request publicados para los cuatro heads revisados; el CI de main no se atribuye a las ramas PR ni demuestra Runtime.

**Issues:** 32 abiertas; ninguna se cierra en bloque. Se mantienen los gates de Runtime, CMS, Bookings F1/F2, automatizaciones, SharePoint app-only/ACL/writer, ledgers y fiscalidad. La consolidación y el detalle de las decisiones están en [auditoría GitHub](audits/2026-12-28-github-consolidation.md).

**Bloqueo de autorización:** #1996 permanece Draft para determinar si las sesiones USER no-admin pueden autorizarse mediante identidad Bookings Staff exacta/CONNECTED y rol funcional explícito, sin confundir identidad USER y MEMBER. La documentación oficial Wix de `currentMember.getRoles()` añade `{name: Admin}` a owner/contributor con permisos administrativos y rechaza otras identidades; esto no resuelve por sí solo la vinculación de todos los contextos USER. Mantener fail-closed y no fusionar hasta tener matriz de identidad y pruebas Runtime.

**Salvaguardas:** `RELEASE: NO-GO`; no se ejecutaron acciones Runtime ni escrituras CMS/financieras/SharePoint/AEAT; `RawSourceOutbox` y sus flujos siguen retirados.

---

# Addendum — revalidación de evidencia SharePoint y campaña Runtime (2026-12-28)

**Baseline inspeccionado:** `main@b7771c938ae9011e0d55acc1641df06fd1037e86`; después se integró PR #1991, documental, en `main@9659ade53eae49beda2f55ded26277dbf753f47a`. El SHA de código funcional permanece `a9f969a4f0109f1894d9b54c4b0ecea28aacf028`. No hay PR abiertas en el baseline inspeccionado y hay 32 issues abiertas. Checks del SHA de código/documentación: Backend quality gates SUCCESS, Markdown local links SUCCESS y Documentation quality run `52288267418` SUCCESS. Esto acredita CI GitHub, no Runtime Wix.

## Revalidación física SharePoint (Graph delegado, GET-only)

- Sitio: `MarianMadridCumplimiento`; site ID `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`.
- Biblioteca canónica: `MarianMadrid_RegistroFiscal`; Drive ID `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.
- Existen `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/QA_Annotations/2026/12` y `.../Ejecuciones/2026/12`. No se crearon carpetas.
- En `QA_Annotations/2026/12` existe el canario previo `MM-GRAPH-CANARY-20261228-01.json`, item `01KPIOMP5KMF4ZR5R4DFEZACFPQ7PMQ7IQ`. El fetch devuelve el marcador `PRUEBA`, finalidad sintética y `writer: ChatGPT connector via Microsoft Graph`; el contenido leído coincide con el contenido del artefacto. El archivo fue creado previamente el 2026-12-28 06:44 UTC. Esta revalidación fue GET-only: no creó, modificó ni borró el canario.
- ACL observada en la carpeta y el archivo: Propietarios=owner, Integrantes=read, Admin Marian Madrid=write, Marian Madrid=write. No se muestra un principal de aplicación en esas entradas. Esta observación delegada no demuestra ni descarta el grant app-only `Sites.Selected` a nivel de sitio.
- La conexión delegada y el canario anterior prueban solo acceso Graph delegado y lectura posterior del archivo; **no** prueban el writer app-only de Wix, el WebMethod Velo, el grant app-only ni el read-back binario/hash desde Wix.

## Campaña Wix Runtime y TPV

- GetSiteContext confirma sitio Published, Editor clásico, Velo enabled, EUR y Europe/Madrid.
- Las herramientas disponibles permiten leer contexto/API Wix, pero no invocar directamente WebMethods Velo del Editor clásico. No se verificó `WIX_TPV_STORAGE_STATE_JSON`, ni sincronización del SHA al Editor/Preview.
- `QAE2ESimulaciones` no existe en Wix LIVE; no recrear colección ni writer QA.
- No se ejecutó E2E autenticado, no se creó nueva anotación en esta intervención, y no hubo escrituras CMS, Bookings, TPV, Orders, Payments, caja, SharePoint desde Wix, automatizaciones, notificaciones ni AEAT.
- No usar `?rc=test-site` como aislamiento: CMS propio LIVE es compartido y los efectos Wix Apps no quedan aislados por ese query param.

## Estado de incidencias

- #525: serialización/CAS de CajaActual implementada en código por PR #528 y reconciliación legacy por #1958; aceptación Runtime de concurrencia/read-back/recuperación pendiente.
- #1918: clasificación de tender integrada por #1959 y recuperación durable de intent por #1962; Runtime read-after-write/retry y conciliación siguen pendientes.
- #291: retirada condicional de ControlOperativo integrada por #1972; Runtime CMS pendiente.
- #1616: RBAC Wix integrado por #1968/#1978; matriz de identidades Runtime pendiente.
- #173: estructura física y canario delegado observados; app-only Wix, ACL de aplicación y writer/read-back Wix pendientes.
- #520, #211, #1212, #1210 y #1204 siguen bloqueando una campaña transaccional segura por automatizaciones, ausencia de checkout Bookings no productivo y ciclo de vida/expiración F1/F2 aún no demostrados.

No se cierran estas issues por CI offline ni por una prueba delegada de SharePoint. No hay PR abiertas para fusionar en el baseline inspeccionado; las 32 issues abiertas no se cierran en bloque porque conservan criterios de aceptación no demostrados.

**Dictamen: RELEASE NO-GO.** Siguiente gate: resolver por vía autorizada la ACL/grant app-only; sincronizar el SHA al Wix Editor/Preview con autorización específica; ejecutar preflight Wix app-only y lectura autenticada; y solo entonces crear una única anotación `PRUEBA` mediante el writer canónico, con read-back/checksum y reset exacto probado. No usar bibliotecas o colecciones QA paralelas.

---

# Addendum de cierre de intervención — 2026-12-28 12:45 Europe/Madrid

**PR #1990 MERGED** en `b7771c938ae9011e0d55acc1641df06fd1037e86` (squash). El PR actualizó la trazabilidad de Bookings/Add-On DTO, limpieza QA y los límites Runtime. Checks exactos del head `cb3a5b56f298a2967a1f8b29f7c7e561604fc380`: Backend offline quality gates SUCCESS (run `52288013052`) y Documentation quality SUCCESS (run `52288013011`). En el merge SHA, Documentation quality post-merge SUCCESS (run `52288267418`) y Backend offline quality gates post-merge SUCCESS (run `52288267494`). En el job backend completaron SUCCESS: instalación y auditoría de dependencias, Layer 1, Layer 2, suite offline completa, pruebas P0 modificadas, guards SDK Wix y ESLint; el paso `Publish required commit status` quedó SKIPPED, por lo que se conserva la evidencia del workflow SUCCESS y no se infiere un status separado.

## Comprobación actual de SharePoint y E2E

- Sitio confirmado por Graph: `MarianMadridCumplimiento`; biblioteca canónica `MarianMadrid_RegistroFiscal` y Drive ID coincide con la arquitectura versionada.
- La carpeta `08_Auditoria_y_Trazabilidad` existe. Su ACL delegada observada devuelve Propietarios=owner, Integrantes=read y las dos identidades humanas conectadas=write. No aparece un principal de aplicación en los permisos de esa carpeta. Esta lectura delegada no demuestra ni descarta por sí sola el grant app-only `Sites.Selected` a nivel de sitio.
- Wix GetSiteContext confirma Published, Editor clásico y Velo habilitado; no ofrece invocación de WebMethods Velo. No se verificó la instalación del SHA Git en Wix Editor ni el secreto `WIX_TPV_STORAGE_STATE_JSON`.
- **E2E de escritura SharePoint: BLOCKED / NOT RUN.** No se subió ni borró ningún archivo, no se escribieron anotaciones `PRUEBA`, no se ejecutó el writer app-only Wix ni se hizo read-back binario/hash desde Wix. La conexión Graph delegada no sustituye al writer operativo ni corrige la ACL P0.
- No se ejecutaron escrituras TPV/Bookings, pagos, cierres, devoluciones, notificaciones, automatizaciones, jobs ni remisiones AEAT.

**Decisión:** conservar `RELEASE: NO-GO`. Siguiente gate: autorización específica de cualquier ajuste ACL, verificación del grant app-only desde Wix, sincronización autorizada del SHA al Editor/Preview, lectura autenticada y frontera de escritura no productiva con reset demostrado; después ejecutar una única anotación `PRUEBA` mediante el writer canónico y verificar read-back/checksum. No usar bibliotecas o colecciones QA paralelas.

---

# Addendum — estado final tras PR #1971, #1972, #1978 y #1985 (2026-12-28)

**Main actual:** `35962e0c104598ced74794c7d8c4df29a05535db`; último SHA de código `a9f969a4f0109f1894d9b54c4b0ecea28aacf028`. PR #1971 (Add-On DTO), #1972 (ControlOperativo CAS/read-back), #1978 (precedencia RBAC), #1985 (retirada de E2E SharePoint sintético), #1979 (evidencia CI) y #1987 (auditoría documental) integradas.

**CI:**
- PR #1971: CI pre-merge y post-merge SUCCESS.
- PR #1972: CI pre-merge SUCCESS; backend post-merge run `52284131610` CANCELLED.
- PR #1978: Backend offline, platform guards y Documentation quality SUCCESS pre-merge; backend y documentación post-merge CANCELLED, platform guards post-merge SUCCESS.
- PR #1985: Backend offline y Wix platform guards SUCCESS pre-merge; backend offline y platform guards SUCCESS post-merge sobre main `a9f969a4f0109f1894d9b54c4b0ecea28aacf028`.
- PR #1979: Backend offline quality gates y Documentation quality SUCCESS.
- PR #1987: Backend offline quality gates y Documentation quality SUCCESS pre-merge y post-merge (runs `52286850838`, `52287105812`; Documentation quality runs `52286850860`, `52287105856`).

## Cambios de código y aceptación pendiente

- **PR #1958:** CAS condicional para reconciliar el singleton legacy `CajaActual`; read-back del trace y estado canónico. Falta atomicidad Runtime real.
- **PR #1959:** concilia el tender del pedido antes de la escritura fiscal; pagos offline/mixtos/no conciliados pasan a revisión manual.
- **PR #1962:** recuperación durable del intent de saldo Bookings tras recarga; conserva ID e importe/medio/referencia/confirmación. Falta Runtime read-after-write/retry.
- **PR #1963:** CAS para resolver alertas de pedidos tras marcador y read-back. Falta validación tenant Runtime.
- **PR #1968:** RBAC USER/MEMBER con roles Wix backend; Bookings Staff solo atribución.
- **PR #1971:** DTO público Add-On Groups estricto; catálogo consultado con 94 servicios y 0 grupos/add-ons; no se crearon extras.
- **PR #1972:** retirada allowlisted de ControlOperativo con condición y read-back STRONG.
- **PR #1978:** prioridad `ADMIN > PROPIETARIO > STAFF` para roles simultáneos; STAFF no oculta autoridad manager.
- **PR #1985:** elimina `runSharePointInventoryE2E`, su helper y suite de mocks. Evita escribir artefactos QA en la biblioteca SharePoint canónica sin reset demostrado. Preflight, dry-run y writer operativo se conservan.

## Estado Runtime

- Issues #525, #291, #1918 y #1616 siguen abiertas para aceptación Runtime, concurrencia, read-after-write/retry e identidad/roles.
- Sitio Published, Editor clásico, Velo enabled. CMS propio LIVE compartido; `?rc=test-site` no aísla datos ni efectos de Wix Apps.
- El workflow autenticado read-only requiere `WIX_TPV_STORAGE_STATE_JSON`; no se ha verificado el secreto ni despachado el workflow desde las herramientas disponibles.
- No se ejecutó E2E autenticado, no se crearon datos `PRUEBA` en Wix, no hubo escrituras Bookings/TPV/Orders/Payments/SharePoint, notificaciones, automatizaciones ni remisiones AEAT.

## Poda de código

Se retiró un helper huérfano anterior (`staff.js::isMarianResource`) y el endpoint E2E SharePoint sintético sin reset seguro. Las búsquedas actuales no encuentran handlers Bookings V1 deprecated activos, módulos `.jsw` runtime ni llamadas ejecutables `suppressAuth`. No se borra más código sin probar que carece de consumidores Wix.

**RELEASE: NO-GO.** CI offline no sustituye sincronización Wix, Runtime autenticado, lectura posterior, concurrencia ni conciliación E2E.

---

# Snapshot histórico sustituido por el addendum final anterior — remediaciones TPV/CMS/Bookings (2026-12-28)

**Main actual:** `66bc2dceb2cbc0e9152d2072e3e896cb9ec0ae4a`. PR #1971, #1972 y #1979 integradas. PR #1971 tiene CI pre-merge y post-merge SUCCESS; PR #1979 documenta la evidencia y la poda Runtime.

## Correcciones integradas

- **PR #1958:** CAS condicional para reconciliar el singleton legacy `CajaActual`; evita sobrescribir un snapshot cambiado y verifica read-back. Runtime de atomicidad Wix pendiente.
- **PR #1959:** concilia el tender del pedido antes de la escritura fiscal; pagos offline/mixtos/no conciliados se enrutan a revisión manual.
- **PR #1962:** recuperación durable del intent de saldo Bookings después de recarga; conserva ID e importe/medio/referencia/confirmación originales. Runtime pendiente.
- **PR #1963:** CAS para resolver alertas de pedidos después de confirmar el marcador y read-back. Runtime/tenant pendiente.
- **PR #1968:** RBAC TPV para USER y MEMBER basado exclusivamente en identidad Wix activa y roles backend; Bookings Staff solo aporta atribución. Runtime pendiente.
- **PR #1971:** DTO público de Add-On Groups conserva campos necesarios con validación estricta. Wix informó 94 servicios publicados y ninguno con grupos/add-ons; no se crearon ni editaron servicios.
- **PR #1972:** retirada allowlisted de ControlOperativo con condición y read-back STRONG; pruebas de carrera y read-back offline.

## Estado de caja y Runtime

- Issue #525 sigue OPEN para aceptación Runtime de concurrencia, lectura posterior y recuperación de escritores CajaActual. La reconciliación legacy ya tiene además CAS específico por `_updatedDate`.
- Issue #291 sigue OPEN para validar la operación condicional/read-back en Wix Runtime; el código y regresiones offline están integrados por PR #1972.
- Issues #1918 y #1616 siguen OPEN para read-after-write/retry de pagos e identidad/roles en Runtime, respectivamente.
- Sitio: Published, Editor clásico, Velo enabled. CMS propio LIVE compartido; `?rc=test-site` no aísla datos ni efectos Wix Apps.
- La batería autenticada read-only requiere `WIX_TPV_STORAGE_STATE_JSON`; no se ha verificado el secreto ni despachado el workflow desde las herramientas disponibles.
- No se ha ejecutado E2E autenticado, no se ha creado ningún dato `PRUEBA` en Wix y no se han efectuado escrituras de Bookings, TPV, Orders, Payments, SharePoint ni AEAT.

## Poda de código

Además de retirar `runSharePointInventoryE2E` por riesgo de contaminar la biblioteca canónica sin reset, la pasada actual no encuentra handlers Bookings V1 deprecados en código activo, módulos `.jsw` activos, llamadas ejecutables `suppressAuth` ni referencias de código a `staff.js::isMarianResource` (ya eliminado). No se borra más código: los stubs Wix, hooks, WebMethods, tests negativos y utilidades restantes no están demostrados como huérfanos. Ver [auditoría de poda y Runtime](audits/2026-12-28-code-pruning-runtime-campaign.md).

**RELEASE: NO-GO.** CI offline no sustituye sincronización Wix, Runtime autenticado, lectura posterior, concurrencia ni conciliación E2E.

---

# Addendum — precedencia de roles Wix en TPV — 2026-12-28

**Baseline main antes del cambio:** `18b150a51ccb7cd81e2ddecda9147bfe42d559ec`.  
**PR integrada:** #1978.  
**Merge commit main:** `3812332c97e9810f96fdc609f5ac766590b0aa7d`.  
**Rama:** `fix/tpv-role-precedence-main-latest-20261228`.

## Hallazgo P1 confirmado

`resolveTpvMemberRole()` evaluaba STAFF antes que PROPIETARIO y Admin. Cuando Wix devuelve varios roles en una sola respuesta, STAFF podía ocultar una autoridad manager válida y hacer que `requireTpvMarianManager()` denegase cierres Z y operaciones administrativas a propietarios/administradores.

La documentación oficial de Wix indica que `currentMember.getRoles()` devuelve los roles del miembro autenticado y, para propietarios/colaboradores con permisos administrativos, esos roles más `{ name: "Admin" }`; las demás identidades USER no pueden resolver la consulta. Por ello se conserva el guard Wix y no se crea un fallback de autorización por Bookings Staff.

## Corrección

- Prioridad canónica: `ADMIN > ROL MIEMBROS PROPIETARIO > STAFF`.
- MEMBER y USER mantienen `currentMember.getRoles()` como fuente Wix de autorización.
- Bookings Staff permanece como atribución opcional, no como RBAC.
- Se corrigen pruebas que simulaban una identidad USER con roles STAFF aislados, sin representar la semántica documentada de Wix.
- Se añade cobertura unitaria e integración para roles simultáneos, prioridad manager y denegación cuando el lookup Wix falla aunque exista atribución Bookings.

## Evidencia

- Unitarias e integración modificadas en `tpv.member-roles.core.test.mjs`, `tpv.member-role-auth.integration.test.mjs` y `staff.identity.contract.test.mjs`.
- Contratos canónicos alineados; auditoría: `docs/audits/2026-12-28-tpv-role-precedence.md`.
- **Backend offline quality gates #11449:** SUCCESS (run `52285228648`), status SUCCESS en head `54f4f0df735fe4be0cf4a0dcde28911400674e8b`.
- **Layer 1:** 62 suites, 829 tests, 0 fallos.
- **Layer 2:** 43 suites, 419 tests, 0 fallos.
- **Suite offline completa:** 198 suites, 1.677 tests, 0 fallos.
- **Suites afectadas:** `tpv.member-roles.core` 3/3; `tpv.member-role-auth.integration` 12/12; `staff.identity.contract` 18/18.
- **Wix platform guards #1336:** SUCCESS (`52285228652`); **Documentation quality #4574:** SUCCESS (`52285228673`).
- `npm audit` quedó SKIPPED por la condición del workflow para eventos pull_request; no se cuenta como aprobado.
- Wix Runtime/tenant sigue pendiente.

**Release: NO-GO** hasta CI del SHA final y aceptación Runtime autorizada.

**Fuente oficial Wix:** https://dev.wix.com/docs/velo/apis/wix-members-backend/current-member/get-roles

---

# Addendum — remediaciones TPV y estado de release (2026-12-28)

**Baseline main verificado:** `43df5b31f68998ed0f16cb8157c94a0a7823bd76`. Este addendum prevalece sobre snapshots y notas históricas posteriores de este archivo.

## Integraciones realizadas

- **PR #1959 — conciliación del medio de pago:** merge commit `abef4a7d9eaedd19ff4a3659e8ddbf98468ff98d`. `events.js` consulta las transacciones aprobadas del pedido WEB y solo permite el writer `WIX_PAYMENTS` cuando todos los pagos son online, tienen referencia de gateway y el total coincide exactamente. Pagos offline, mixtos, desconocidos o no conciliados se enrutan a `MANUAL_REVIEW_REQUIRED`, con alerta interna deduplicada; no se inventa el enum MIXTO ni se altera el contrato fiscal.
- **PR #1962 — intent durable de saldo Bookings:** merge commit `a3163f0fb5c4fa9a6086aac666c1f103c6980194`. La lista TPV recupera intents pendientes ya persistidos en la auditoría append-only de la sesión activa. La UI reutiliza el mismo `paymentIntentId`, importe, método, referencia y confirmación; bloquea su edición. Solo el operador original puede reintentar. Intents múltiples, inválidos o no atribuibles quedan en `REQUIRES_RECONCILIATION`; no se genera otro ID.
- **PR #1968 — autorización TPV por roles Wix:** merge commit `43df5b31f68998ed0f16cb8157c94a0a7823bd76`. USER y MEMBER requieren identidad Wix activa y rol permitido obtenido en backend mediante `currentMember.getRoles()`: STAFF por ID exacto, PROPIETARIO por rol aprobado y Admin por rol de sistema. Error de consulta o ausencia de rol permitido deniega acceso. Se elimina el fallback de autorización mediante Bookings Staff/`ROL_WEBSITE`; Bookings Staff queda solo como atribución opcional.
- `Permissions.Anyone` no se eliminó de forma indiscriminada: en los WebMethods TPV revisados actúa como transporte y la autorización de negocio permanece en el guard backend. La frontera de autorización no está en el HTML.

## CI y alcance de la evidencia

- PR #1959, head final `240bad2c774d99bd0ad48b628450453d0f61a4c5`: Backend offline quality gates, Wix platform guards y Markdown local links SUCCESS.
- PR #1962, head final `96117dd07fc4eb5cfb342f77fa6c9b0c90f34ed0`: Backend offline quality gates, Wix platform guards y Markdown local links SUCCESS.
- PR #1968, head final `568fc33b3381b4c8885c82232ae1cdf92df6634b`: Backend offline quality gates, Wix platform guards y Markdown local links SUCCESS. Layer 1, Layer 2, suite offline completa, pruebas P0 modificadas, guards SDK y ESLint SUCCESS.
- **Post-merge main@43df5b3:** Backend offline quality gates SUCCESS (run `52283615538`); Wix platform guards SUCCESS (run `52283615414`); Markdown local links SUCCESS (run `52283615485`).

Estos resultados acreditan código y pruebas offline sobre los SHA indicados. No acreditan permisos efectivos del tenant, ejecución Runtime, sincronización con Wix Editor ni comportamiento E2E.

## Pendientes y gates

- Issue #1918 permanece OPEN hasta probar en Runtime el read-after-write asíncrono, el retry tras respuesta incierta y la conciliación de pedidos reales/sintéticos autorizados. No se ejecutaron cobros ni devoluciones.
- La recuperación de intent está validada por CI offline; falta verificarla en Wix Editor/Runtime sin iniciar pagos reales.
- La autorización USER/MEMBER está validada por CI offline; falta comprobar roles y sesiones efectivos en Runtime. No se ha usado Bookings Staff como autorización.
- Siguen pendientes los gates de CMS ACL (#261), claims/replay multi-instancia (#290), removeById/read-delete condicional (#291), jobs y reconciliación E2E.
- No se ha sincronizado el código de estas PR al Wix Editor clásico ni se ha publicado. No se han cambiado permisos del tenant, secretos, datos productivos, pagos, automatizaciones, jobs, writers externos ni remisiones AEAT.

**Release: NO-GO.** Mantener Payments y efectos externos bloqueados hasta completar verificación Runtime autorizada y aceptación humana.

---

# Addendum — conciliación ControlOperativo y cierre Z (2026-12-28)

**Baseline main verificado:** `a3163f0fb5c4fa9a6086aac666c1f103c6980194`. PR #1939 integrada en `48cf715a411c9bc7c598c5d6ed3d3272951085c3`; PR #1963 integrada en `11be7db847a99cd77a61887b93b7ae3a016a857d`.

**CI de PR #1963:** head `2047ae7b343a00a090dca8044e17e5a655b300be`; Backend offline quality gates SUCCESS (run `52282061856`, 198 suites / 1.670 tests / 0 fallos), Wix platform guards SUCCESS (run `52282061794`) y Documentation quality SUCCESS (run `52282061821`). En main, Wix platform guards SUCCESS (run `52282325565`) y Documentation quality SUCCESS (run `52282325418`). Backend offline quality gates post-merge SUCCESS (run `52282325583`): Layer 1 = 62 suites / 826 tests; Layer 2 = 43 suites / 419 tests; total = 198 suites / 1.670 tests; 0 fallos. SDK guards y ESLint SUCCESS.

**Tenant read-only:** 19 alertas de reservas canceladas/pagadas siguen OPEN; seis tienen pedidos eCommerce (cinco pagos APPROVED por 347,25 €, uno totalmente reembolsado por 18,15 €) y trece no tienen pedido/transacción eCommerce. Ninguna de las 19 tiene proyección CitasF2 correlacionada. El pedido 10033 está FULLY_REFUNDED con refund SUCCEEDED, pero su reserva sigue PAID. No se alteran pagos ni estados.

**Caja 27/12:** HistoricoCierresZ=0, CajaActual=0, MovimientosCaja=1 (evidencia sintética QA, 22/12), cero movimientos del 27/12. La alerta Z permanece OPEN; no se crea un cierre ficticio. Siete DAYS invalidados y caducados se conservan.

**Pedido 10018:** PR #1939 corrige la identidad de customLineItem. PR #1963 integra en main la resolución CAS de la alerta, condicionada a marcador `ORDER_CREATED_RECONCILED` confirmado y read-back fuerte. La alerta Wix sigue OPEN porque el código no se ha sincronizado ni ejecutado en Runtime. El sitio publicado seguía mostrando última actualización 28/12/2026 10:18 al consultar GetSiteContext; no se publicó ni sincronizó código.

**Release: NO-GO.** No hubo escrituras en Wix ni publicación. Detalle y evidencia: [conciliación ControlOperativo](audits/2026-12-28-controloperativo-alert-reconciliation.md).

---

# Addendum — Capa 0: estado vigente tras remediaciones (2026-12-28)

**Main actual:** `a5f35723aaacf24b821bd3e4a0d2ee691c680eac`. Último commit de código: `48cf715a411c9bc7c598c5d6ed3d3272951085c3`; `a5f3572` integra la actualización documental PR #1942.

**CI de código main@48cf7:**
- Backend offline quality gates SUCCESS (run `52271197868`): Layer 1 = 62 suites / 820 tests; Layer 2 = 44 suites / 425 tests; total = 198 suites / 1.664 tests; 0 fallos.
- Wix platform guards SUCCESS (run `52271197944`).
- PR #1942: Backend offline quality gates SUCCESS y Documentation quality SUCCESS sobre su head probado `d0845aabe5e2ab8a0aa5d4e0fd1ad207db8194d4`.

**Cambios integrados:**
- PR #1924: redacción de diagnósticos de `#htmlWidgetCustomService.txt`; no registra DTO, payloads ni errores crudos. Pendiente copiar el HTML a Wix Editor clásico y validar Runtime.
- PR #1926/#1928: serialización pública segura en las fronteras WebMethod revisadas; B0-02/B0-02b corregidos en código.
- PR #1927: marcador sintético canónico `PRUEBA-AAAAMMDD-XXXXXXX`; compatibilidad de lectura `QA-`; generación automática deshabilitada. No se ejecutaron escrituras TPV.
- PR #1930: preflight SharePoint limitado a DTO/logs allowlisted; no se modificaron secretos, ACL, Graph permissions ni writers.
- PR #1933: fencing de transacciones Booking por ownerLeaseId, execution owner, trace, expiración y CAS; un worker antiguo no puede completar tras reclaim.
- PR #1938: auditoría P0 Booking/SharePoint con matriz de 14 hallazgos; release permanece NO-GO.
- PR #1939: reconciliación de líneas custom válidas sin referencia de catálogo; CI post-merge SUCCESS en main@48cf7.
- PR #1942: registra en STATE-NOW la corrección de líneas custom de pedidos.
- PR #1932: registra deuda de versiones Wix SDK en issue #1931 (P2); no modifica paquetes ni lockfile.

**Estado Capa 0:**
- B0-03 cerrado por alcance: `ZONA MARIAN` conserva `Permissions.SiteMember`; no se amplía a `Anyone` ni USER sin requisito y autorización server-side equivalentes.
- B0-16 corregido en repositorio; sincronización manual del widget a Wix Editor y smoke Runtime pendientes.
- B0-17 / issue #1918 P1: correcciones de tender y durabilidad integradas por PR #1959 y #1962; Runtime read-after-write, retry incierto y E2E siguen pendientes.
- La API usada por el repo es `@wix/ecom` y no está marcada como Developer Preview ni deprecated. La API Velo homónima `wix-ecom-backend` sí es Preview, pero no se importa aquí. Add Payments registra pagos, no mueve fondos, y recalcula `paymentStatus` asíncronamente.

**Pendientes críticos:** issue #261 (ACL CMS Runtime: demostrar writer permitido y CMS_EDITOR denegado); issue #290/B0-15 (P0 claims webhook, replay y recuperación multi-instancia Runtime); issue #291 (P1 removeById read/delete condicional Runtime); issue #1918 (P1 tender e idempotencia TPV); issue #1931 (P2 SDK drift); E2E Runtime y sincronización manual del widget.

**Wix tenant — lectura actual:** GetSiteContext devuelve Published, Wix Editor clásico, Velo habilitado, zona horaria Europe/Madrid, moneda EUR y Wix Bookings instalado. Invoices es V1 y Stores V3. Esta lectura de metadatos no demuestra sincronización de main con Editor ni ejecución Runtime.

**Release: NO-GO.** No publicar, activar pagos/capturas reales, notificaciones, automatizaciones, jobs, writers externos ni remisiones AEAT por el hecho de que CI offline esté verde.

---


# Addendum de estado vigente — Capa 0 después de PR #1910 (2026-12-28)

**Este bloque prevalece sobre snapshots anteriores.** El SHA de código verificado antes de este cambio documental es 4e2a034867fa90416ef20b6cc758ebf5624c7129. Esta PR solo actualiza documentación; no modifica código de aplicación.

## Integración y CI exacto

- PR #1904 integrada: refactor de identidad y roles de ZONA MARIAN.
- PR #1910 integrada: pruebas de persistencia/deduplicación de auditoría y actualización del informe Capa 0.
- Merge commit #1910: 4e2a034867fa90416ef20b6cc758ebf5624c7129.
- Backend offline sobre el merge commit: SUCCESS, run 52263344821. Layer 1: 62 suites / 818 tests; Layer 2: 44 suites / 425 tests; suite completa: 196 suites / 1.653 tests; 0 fallos. SDK guards, npm audit, ESLint y pruebas cambiadas P0: SUCCESS.
- Wix platform guards: SUCCESS, run 52263344832.
- Documentation quality: SUCCESS, run 52263344830.
- La prueba concurrente de alertas usa el mock CMS. No demuestra atomicidad o read-back en el CMS real.

## Arquitectura Capa 0 revalidada

- CMS: dataAccess.js es la frontera común de operaciones @wix/data; dataAccessPolicy.js aplica allowlists y restricciones de escritura. El barrido de código no encontró CRUD CMS activo fuera del DAL. data.js conserva los hooks Velo requeridos.
- APIs de dominio: Bookings, eCommerce, Orders y Members mantienen sus SDK nativos; no se fuerzan a pasar por el DAL CMS.
- Seguridad: security.js resuelve identidad y roles; security.web.js reutiliza el contexto común sin volver a leer al mismo miembro varias veces. No se modifican Permissions.SiteMember ni los roles.
- Código activo: no se localizaron llamadas ejecutables a suppressAuth ni módulos .jsw activos. Las operaciones auth.elevate se mantienen donde las requieren CMS o APIs nativas; no se eliminan indiscriminadamente.
- Auditoría: audit.js sanitiza el contexto antes de persistir; _persistAuditRecord propaga AUDIT_PERSISTENCE_FAILED. notifyOperationalAlert usa ID determinista y lectura-insert-relectura; los tests offline verifican duplicado concurrente y fallo de persistencia.
- **B0-16:** corregido en el repositorio por PR #1924; el widget ya no registra DTO, payloads ni errores crudos. Pendiente copiar el HTML a Wix Editor clásico y validar Runtime.
- **B0-17 (P1 / issue #1918):** la rama PAID de `events.js` asigna `WIX_PAYMENTS` sin conciliar pagos offline EFECTIVO/TARJETA/BIZUM. La UI regenera `paymentIntentId` en cada render; refresh/recarga pierde la clave de recuperación. El repo usa `@wix/ecom` Add Payments (no marcado Preview/deprecated); la API Velo homónima `wix-ecom-backend` sí es Preview pero no se importa aquí. Add Payments recalcula `paymentStatus` asíncronamente y no cobra fondos.

## ACL CMS LIVE — consulta GET-only 2026-12-28

Las colecciones MovimientosCaja, LibroAsientosContablesDetalle, HistoricoCierresZ, RegistrosHorariosStaff, CajaActual, ControlOperativo, AeatFiscalLedger y AeatFiscalOutbox devuelven PRIVILEGED en itemRead/itemInsert/itemUpdate/itemRemove y specialPermissions=[].
La enumeración actual contiene 45 colecciones y no incluye PaquetesGestoria. La documentación Wix define PRIVILEGED como acceso solo para administradores del sitio y usuarios con permisos especiales. No se cambió ninguna ACL ni se ejecutaron escrituras.
Issue #261 permanece abierta hasta probar en Wix Runtime que los escritores backend autorizados siguen operando y que CMS_EDITOR recibe rechazo efectivo.

## Pendientes que impiden declarar Capa 0 completa

- **B0-02/B0-02b:** corregidos en main por PR #1926/#1928 para las fronteras WebMethod revisadas; Runtime/tenant pendiente.
- **B0-03 — cerrado por alcance:** `ZONA MARIAN` conserva `Permissions.SiteMember`; no se amplía a `Anyone` ni colaboradores USER sin requisito y autorización server-side equivalentes.
- **B0-14 — alertas y auditoría:** contratos offline correctos; falta concurrencia, persistencia y read-back en CMS Runtime.
- **B0-15 / issue #290 (P0):** claims deterministas, lease, versionado y CAS/fencing implementados en ocho handlers. Falta validar entregas/replays y recuperación entre instancias en Runtime.
- **Issue #525 (P0):** CajaActual ya comparte lock fiscal y CAS; falta concurrencia real, read-back y recuperación Runtime.
- **Issue #291 (P1):** removeById valida tipo persistido y usa bulkRemove condicional; falta validación Runtime.
- **Issue #210 (P1):** branch protection y required checks de main siguen registrados como pendientes. No se modificaron reglas de rama ni permisos.
- **Versiones SDK:** package.json/lockfile mantienen versiones exactas pero inferiores a publicaciones posteriores; ejemplos comprobados: @wix/sdk 1.21.17 frente a 1.21.20 y @wix/data 1.0.527 frente a 1.0.557. No actualizar sin npm, lockfile regenerado, changelog, SDK guards y validación Wix.
- **Runtime:** no se ha ejecutado Preview/Runtime/tenant E2E ni probado que el código de GitHub esté sincronizado con el sitio publicado.

## Wix tenant — lectura actual

GetSiteContext confirma Published, Wix Editor clásico y Velo habilitado para Marian Madrid. Esto no demuestra que el código de main esté publicado ni valida hooks, permisos efectivos de cada identidad o comportamiento de las APIs nativas. No se hicieron escrituras ni cambios de configuración en Wix.

**Release: NO-GO.** No publicar, activar pagos/capturas reales, notificaciones, automatizaciones, jobs, writers externos ni remisiones AEAT por el hecho de que CI offline esté verde.

---

# Addendum de estado vigente — Capa 0 transversal (2026-12-28)

**Precedencia:** este bloque es la referencia más reciente para Capa 0, HEAD y evidencia CI. Las secciones inferiores se conservan como historial; no deben prevalecer sobre este addendum.

## F0 — baseline GitHub y CI

- main: 07ebaa75b7a4cdcf17fb1bc2133d50d6f243a662. PR #1903 (documentación de estado) y PR #1904 (refactor de identidad Capa 0) están integradas.
- PR #1904: head pre-merge eb7085bb0a7aa6b972566587642d92094c1c0411; merge commit 07ebaa75b7a4cdcf17fb1bc2133d50d6f243a662.
- Pre-merge CI #1904: Backend offline SUCCESS (run 52261339634): Layer 1 61 suites/807 tests; Layer 2 44 suites/425 tests; suite completa 196 suites/1647 tests; sin fallos. SDK guards, ESLint y npm audit SUCCESS. Wix platform guards SUCCESS (run 52261339706).
- Post-merge main@07ebaa75b7a4cdcf17fb1bc2133d50d6f243a662: Backend offline SUCCESS (run 52261630564): Layer 1 807/807; Layer 2 425/425; suite completa 1647/1647; SDK guards, ESLint y npm audit SUCCESS. Wix platform guards SUCCESS (run 52261630673).
- Los workflows acreditan solo las capas ejecutadas sobre esos SHA. No acreditan Wix Runtime, permisos efectivos, CMS live, E2E ni sincronización del código publicado.

## Capa 0 — estado de integración

- CMS propio: dataAccess.js centraliza operaciones @wix/data y dataAccessPolicy.js aplica allowlists/guards. La búsqueda de código actual localizó las operaciones items.get/query/insert/update/remove/bulkPatch en dataAccess.js; no encontró CRUD CMS activo directo fuera del DAL. data.js conserva los hooks Velo requeridos.
- Seguridad: security.js mantiene la resolución común de identidad/roles; PR #1904 elimina lecturas duplicadas en security.web.js y reutiliza memberId/contactId y flags derivados del mismo contexto. Se mantienen Permissions.SiteMember y las reglas de rol existentes.
- La búsqueda de código activo no encontró llamadas ejecutables a suppressAuth ni archivos .jsw activos. Las coincidencias de suppressAuth están en comentarios/documentación/tests.
- Bookings, eCommerce, Members y otras APIs nativas siguen usando sus SDK de dominio; no se convierten en consumidores del DAL CMS.
- Auditoría: audit.js ya aplica sanitizeContext antes de persistir data; tests actuales cubren email, teléfono, NIE, CIF, NIF y claves sensibles. _persistAuditRecord propaga AUDIT_PERSISTENCE_FAILED. notifyOperationalAlert usa ID determinista y lectura-insert-relectura; se añaden pruebas offline para carrera y fallo de persistencia en PR #1910; Backend offline SUCCESS sobre head 0cf4aa720b198ca93fa54535c6803cdb9eb86f0b (Layer 1 807/807; Layer 2 425/425; suite completa 1649/1649; SDK guards, ESLint y npm audit SUCCESS). Wix platform guards SUCCESS (run 52262960392) y Documentation quality SUCCESS (run 52262960344). La concurrencia real y la persistencia en CMS Runtime siguen pendientes.

## Permisos CMS LIVE — lectura Data Permissions API (2026-12-28)

Consulta GET-only de la configuración de permisos para las colecciones financieras, fiscales, de caja y laborales. En las ocho colecciones consultadas, itemRead/itemInsert/itemUpdate/itemRemove devuelven PRIVILEGED y specialPermissions=[]:
- MovimientosCaja
- LibroAsientosContablesDetalle
- HistoricoCierresZ
- RegistrosHorariosStaff
- CajaActual
- ControlOperativo
- AeatFiscalLedger
- AeatFiscalOutbox

La enumeración actual contiene 45 colecciones y no incluye PaquetesGestoria. La documentación oficial Wix define PRIVILEGED como acceso reservado a administradores del sitio y usuarios con permisos especiales. No se modificaron ACLs ni se realizaron escrituras. Issue #261 permanece abierta exclusivamente para demostrar en Wix Runtime que los escritores backend autorizados siguen operando y que CMS_EDITOR recibe rechazo efectivo; una lectura de configuración no prueba la ejecución del writer.

## Bloqueos transversales dependientes de Runtime

- Issue #290 (P0): los ocho handlers Bookings/eCommerce ya usan claims deterministas, lease, versionado y CAS/fencing; falta validación Runtime de entregas/replays y recuperación entre instancias.
- Issue #525 (P0): el código de CajaActual fue unificado bajo lock fiscal compartido en PR #528; falta demostrar concurrencia real, read-back y recuperación en Runtime.
- Issue #291 (P1): removeById valida tipo persistido y usa bulkRemove condicional; faltan pruebas Runtime de la operación condicional.
- Issue #210 (P1): branch protection/required checks de main sigue registrado como pendiente; no se modificó configuración GitHub ni reglas de rama en esta intervención.

## Hallazgos pendientes

- B0-02/B0-02b: serialización pública corregida en main para las fronteras WebMethod revisadas (PR #1926/#1928); Runtime pendiente.
- B0-03: cerrado por alcance; `Permissions.SiteMember` se conserva y no se amplía a `Anyone`/USER sin contrato de identidad y autorización server-side equivalentes.
- B0-14: persistencia y deduplicación tienen contratos offline, pero falta comprobar la concurrencia y lectura posterior en CMS Runtime real.
- B0-15: claims de webhook usan lease de 10 minutos, versionado y CAS/fencing. Falta demostrar idempotencia de todos los side effects ante expiración y solapamiento en Runtime.
- Paquetes SDK fijados en package.json están por detrás de versiones publicadas posteriores (ejemplos verificados: @wix/sdk 1.21.17 frente a 1.21.20; @wix/data 1.0.527 frente a 1.0.557). No actualizar hasta regenerar lockfile con npm, revisar changelogs y pasar SDK guards/Runtime. El entorno de ejecución local no pudo acceder al registro npm.
- No se ha ejecutado Wix Preview/Runtime/tenant E2E ni se ha probado sincronización de main con el código publicado.

## Wix tenant — lectura actual

GetSiteContext confirma que Marian Madrid (188bed94-177c-4bc9-a9f0-35080d874f3e) está Published, usa Wix Editor clásico y tiene Velo habilitado. Esta lectura de metadatos no demuestra que el merge 07ebaa esté desplegado ni que las configuraciones CMS/permisos/hook sean las esperadas. No se hicieron escrituras ni cambios en Wix.

**Release:** NO-GO hasta completar la validación Wix Runtime/tenant/E2E y los gates de negocio independientes. No se publicaron cambios ni se activaron pagos, notificaciones, automatizaciones, jobs, writers externos o AEAT.

---

# Addendum de estado vigente — revalidación tenant Wix y release (2026-12-28)

**Precedencia:** esta sección supersede cualquier snapshot anterior de esta misma fecha cuando describa HEAD, estado del sitio, datos CMS, automatizaciones, compensaciones o PR/CI. Las secciones inferiores se conservan como historial.

## F0 — baseline GitHub y CI

- `main` actual: `6173c3f5320f3f7bbe4a8ae1dbfe335b6514128b` (PR #1901 integrada sobre el main `951604c721bf31ffb09e20515bb563a5094171e5`).
- PR #1892 está integrada en el historial de `main` mediante merge commit `bbacd968530f215211377a87f5a6c64ec21bc7b9`. Su cambio de `data.js` refuerza el guard append-only de `MovimientosCaja` comparando el conjunto de claves de ambos registros; también alinea la declaración de crons. No reintroducir `RawSourceOutbox`.
- Sobre el SHA `bbacd968530f215211377a87f5a6c64ec21bc7b9` (merge #1892): Backend offline quality gates SUCCESS (run `52259059358`), Wix platform guards SUCCESS (run `52259059334`) y Documentation quality SUCCESS (run `52259059382`).
- Sobre `main@951604c721bf31ffb09e20515bb563a5094171e5` (PR #1898): Documentation quality SUCCESS (run `52259686774`) y Backend offline quality gates SUCCESS (run `52259686899`). El workflow de Wix platform guards no se lanzó para ese cambio exclusivamente documental.
- El CI acredita solo el commit y las capas ejecutadas; no acredita sincronización del código en Wix ni Runtime.
- PR #1901 (canales de pago Bookings + watchdog dual 55 s + contratos) MERGED en `6173c3f5320f3f7bbe4a8ae1dbfe335b6514128b`. Pre-merge CI sobre head `9ad6025cd863f1f9a9f104d4a1cf9b7dc6d839e6`: Backend offline quality gates SUCCESS (run `52259922961`), Wix platform guards SUCCESS (run `52259922953`); Layer 1 61 suites/806 tests, Layer 2 44 suites/425 tests y suite completa 196 suites/1646 tests, sin fallos; SDK guards y ESLint SUCCESS. Post-merge en `main@6173c3f5320f3f7bbe4a8ae1dbfe335b6514128b`: Wix platform guards SUCCESS (run `52260196055`) y Backend offline quality gates SUCCESS (run `52260196229`, Layer 1 806/806, Layer 2 425/425, suite completa 1646/1646). PR #1895 y #1899 quedaron cerradas como iteraciones supersedidas.
- PR #1895 falló la suite completa porque dos contratos antiguos exigían 180000 ms para `processDualBooking` mientras el cambio aplicaba 55000 ms. PR #1901 actualizó ambos contratos, pasó la suite completa y quedó integrada; PR #1895 y #1899 se cerraron como supersedidas.
- Issue #1902 creado P2 tras smoke público read-only: el crawler extrae un bloque Members Area con textos genéricos/branding `Bobby Fitness Studio` y nombre de app vacío; el catálogo promete confirmación/recordatorio mientras las notificaciones de participantes siguen deshabilitadas. Requiere inspección visual en Wix Editor; no se modificó el sitio.

- PR #1896 (normalización de fechas hash AEAT) tiene CI Backend y Wix guards SUCCESS, pero pertenece al ámbito fiscal diferido y no es requisito del MVP comercial. Mantener sin integrar hasta revisión de la fase fiscal.
- PR #1897 de documentación y PR #1900 de estado están basadas en main anteriores; no integrar sus ramas antiguas. La evidencia actual de esta sección debe conservarse al reconciliar los documentos.

## Wix tenant — lectura actual

GetSiteContext confirma:
- Sitio Marian Madrid `188bed94-177c-4bc9-a9f0-35080d874f3e`: **Published**, Wix Editor clásico, Velo habilitado, EUR y Europe/Madrid.
- Esto no demuestra que el código de `main` esté sincronizado con Wix ni que el Test Site aísle CMS o Wix Apps.

### CMS LIVE — consultas read-only (2026-12-28)

| Colección | Resultado | Interpretación |
|---|---:|---|
| `CajaActual` | 0 | No hay singleton de caja inicializado. No abrir caja ni crear singleton manualmente. |
| `MovimientosCaja` | 1 | Registro explícito `qa-evidence/synthetic`, `recordSource=qa`, `projectionStatus=not-projected`, `estadoEnvioAEAT=aislado-no-enviado`. No es movimiento comercial ni debe proyectarse por heurística. |
| `HistoricoCierresZ` | 0 | No hay cierres Z persistidos en esta colección. |
| `TransaccionesTPV` | 8 | Los ocho registros están marcados `simulated/qa/qa-evidence` y `requiresReconciliation=false`; no son ventas reales. |
| `CitasF2` | 14 | 9 `CONFIRMED`, 5 `CANCELED`; los 14 `paymentStatus=NOT_PAID`. Solo 1 fila presenta `recordNature=SYNTHETIC_TEST`; las otras 13 no tienen marcador explícito en los campos consultados y no se clasifican como QA. |
| `ControlOperativo` | 150 | 5 compensaciones `CANCEL_BOOKING`; las cinco tienen estado exterior/interior `COMPLETED`, `bookingStatusAfterRepair=CANCELED` y `transactionReconciliationStatus=COMPENSATED`. No hay compensaciones fiscales pendientes en la lectura actual. |

No se insertó, actualizó ni borró ningún registro. No se ejecutó ningún WebMethod escritor, apertura/cierre de caja, refund, asiento ni proyección. La evidencia antigua de `CajaActual` y de compensaciones `FISCAL_LEDGER/PENDING_RECOVERY` está supersedida por esta lectura actual; la caja vacía sigue siendo un bloqueo operativo.

### Wix Automations V2 — lectura actual

- 162 automatizaciones en 2 páginas: 152 INACTIVE y 10 ACTIVE.
- Las 10 activas son PREINSTALLED. Los triggers incluyen guardado de tarjeta, tareas/notificaciones, Aria, confirmación/reset de miembros, suscripción, nuevo visitante, conversación y formulario.
- Siete conservan `disableStatusChange=true` o `readonly=true`; tres no presentan esos bloqueos.
- No se modificó ni disparó ninguna automatización. No ejecutar casos que puedan enviar email, SMS, push o notificaciones; el inventario no demuestra ausencia de efectos de otras apps.

### SharePoint canónico — lectura GET-only (2026-12-28)

Las dos identidades delegadas conectadas (Primary/Admin y Marian) resuelven el mismo sitio y el mismo Drive:
- Sitio `/sites/MarianMadridCumplimiento`; Site ID `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`.
- Bibliotecas separadas: `Documentos` y `MarianMadrid_RegistroFiscal`. La biblioteca canónica conserva su Drive ID fijado en `sharePointGraph.js`.
- Ambas identidades enumeran las ocho raíces funcionales 01–08.
- La raíz de la biblioteca canónica contiene además `2026/T4` (T4 sin hijos), fuera de las ocho raíces. No mover ni borrar sin reconciliación exacta.
- `08_Auditoria_y_Trazabilidad` contiene 17 elementos inmediatos, incluidos probes de permisos, snapshots Runtime, artefactos SIM/E2E y anotaciones QA.
- `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw` contiene las ocho carpetas de dominio 01–08 y un archivo `QA-RAW-ALTERNATIVE-20261218.json`; no se observa `_QA_SINTETICO` en ese nivel.
- `QA-SHAREPOINT-ROUTING-20261228.json` clasifica la anotación como `QA_SYNTHETIC`, referencia PR #1887 integrada y documenta separación de cursores para `HistoricoCierresZ` y `MovimientosCaja`; el mismo artefacto declara Runtime E2E y app-only Graph preflight NOT_EXECUTED.
- `QA-SHAREPOINT-WRITE-20261227.json` declara `delegated_connector_upload`, no Wix app-only Graph. Es evidencia de anotación delegada, no del writer operativo.

- Power Platform `marianmadrid (default)` está en estado `Succeeded` y la identidad Primary tiene `isAdmin=true`. La enumeración actual de flujos `FLUJO CIERRE Z DIARIO` y `FLUJO REGISTRO CONTA` quedó bloqueada por límite de plan de FlowStudio MCP; su estado efectivo no está verificado en esta intervención. No asumir OFF a partir de snapshots históricos, no disparar ni activar flujos.

**ACL P0 (lectura Graph GET-only):**
- La raíz exacta de la biblioteca canónica `MarianMadrid_RegistroFiscal` devuelve `Visitantes=read`, `Integrantes=write`, `Admin Marian Madrid=write`, `Marian Madrid=write`, `Propietarios=owner`.
- `06_Inventario_y_Stock` y `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw` devuelven el mismo conjunto.
- `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw` devuelve `Integrantes=read`, Admin y Marian write, Owners owner; no se observó Visitors en la respuesta.
- El subárbol RAW bajo 06 expone fuentes a Visitantes y permite edición a Integrantes; bloquea cualquier writer o ingestión RAW. No se modificaron ACLs; requieren autorización explícita y read-back posterior. Ver issue #173.

Dictamen: sitio, bibliotecas y estructura PASS_READ_ONLY para ambas identidades. No se descargaron RAW de clientes ni se modificó ningún elemento. Capa 3 sigue NO-GO para writer operativo hasta probar app-only Graph con mínimo privilegio y escritura/read-back desde Wix backend. No crear bibliotecas QA paralelas, no activar Power Automate, no modificar ACLs y no usar el conector delegado como writer de negocio. Los artefactos QA y la carpeta `2026/T4` quedan preservados hasta reconciliación y autorización de reset.

## P0 — bloqueos y decisiones

- **#416 compensaciones/caja:** las cinco compensaciones actuales están completadas; issue permanece abierto por `CajaActual=0`, ausencia de cierres Z y movimiento QA sin proyectar. No recrear ni abrir caja.
- **#525 CAS CajaActual:** implementación y CI offline integrados; falta concurrencia Runtime y read-back. Sin singleton y entorno aislado no se puede ejecutar con seguridad.
- **#520 automatizaciones:** inventario actual de 10 ACTIVE preinstaladas; no disparar efectos externos ni cambiar estados.
- **#1212 entorno Bookings:** el artículo oficial Wix “Previewing the Checkout Process” (actualizado 2026-11-17) indica que no es posible completar una compra de prueba para servicios Wix Bookings; los test orders aplican a Stores/Restaurants. No se ha habilitado un checkout Bookings sandbox.
- **#1210 ciclo nativo F2** y **#1204 expiración/late payment:** siguen sin prueba Runtime no productiva; no marcar F2 como PAID ni cancelar ante estado ambiguo.
- **#1616 autorización TPV por roles:** implementación offline documentada; falta matriz Runtime con identidades MEMBER STAFF, MEMBER PROPIETARIO, MEMBER sin rol, USER colaborador y visitante.
- **#173 SharePoint QA annotations:** código/contratos documentados; falta prueba Runtime de identidad, ACL, upload/read-back y reset exacto de la anotación sintética.

### Smoke público read-only

- La home `https://www.marianmadrid.es/` y el catálogo `/reserva-online` responden con contenido público indexable. La extracción textual de la home muestra un bloque Members Area con `Members`, `Invite`, `Bobby Fitness Studio` y `Download the “” app`; requiere inspección visual real antes de considerarlo defecto definitivo.
- El catálogo promete confirmación y recordatorio, mientras el contrato del repositorio mantiene `BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED=false`. Se registró como P2 en issue #1902 para alinear contenido y comportamiento real, sin activar notificaciones.
- La ruta de calendario de reservas devuelve solo el marco/footer en la extracción web; esto no acredita que el widget dinámico funcione ni que falle. Requiere navegador real y entorno no productivo compatible.
- No se hicieron clics de compra, reservas, formularios ni acciones de escritura.

## Dictamen de release

**RELEASE: NO-GO.** El MVP no puede aceptarse como operativo mientras falten: sincronización verificable del código con Wix, entorno no productivo compatible con Bookings checkout, aceptación nativa F1/F2, pruebas de roles TPV, read-back/concurrencia de caja, conciliación de datos heredados y E2E seguro.

Gates preservados:
- No pagos/capturas reales, notificaciones, automatizaciones, jobs ni writers externos durante QA.
- No escrituras CMS LIVE para simular una prueba; `?rc=test-site` no aísla las colecciones CMS propias.
- Veri*Factu/AEAT sigue fuera del MVP: `TEST_EXTERNAL` únicamente; producción y remisiones bloqueadas.
- SharePoint continúa como custodia documental; Wix/Graph es writer operativo y Power Automate se limita a alertas/conciliación. No crear bibliotecas QA paralelas.

# Estado vigente — auditoría TPV y capa externa (2026-12-28 08:43 Europe/Madrid)

## Addendum — auditoría Capa 0 transversal (28-12-2026)

**HEAD de `main` al inicio de la auditoría:** `b4156f0cf317fd5d920e6e582e0a592bb45b4d74`.  
**HEAD de `main` al crear la PR #1892:** `7183d0f00f4c54448e633d0eb0989c18cb54986c`.  
**HEAD posterior de `main` incorporado a la rama de PR:** `e65a720845bcab1a2cffe9e8d115f155330f554a` mediante el merge commit de la rama `43e812a194e26d80429dbaa638796dfd8cf47ce4`.  
**PR #1892:** MERGED el 2026-12-28 08:42:47 UTC por squash. SHA integrado en `main`: `bbacd968530f215211377a87f5a6c64ec21bc7b9`. SHA final de PR probado: `519c2a68be397e9eaa3b8dba5255eff915619c64`.

### Dictamen de los cuatro hallazgos

- **T1 RawSourceOutbox — descartado como corrección.** La colección fue eliminada del CMS y su workstream retirado por decisión del propietario el 2026-12-22. No incluirla en `DATA_ACCESS_WRITE_POLICY`. PR #1892 añade una regresión que verifica que permanezca fuera de todas las listas de escritura.
- **T2 TransaccionesTPV — sin cambio funcional.** `tpvVentas.web.js` crea la intención con `orderId: null`, `status: PENDING_PAYMENT` y `requiresReconciliation: true`, porque el pedido nativo aún no está creado. La validación y la prueba existente rechazan `false` en ese estado. No relajar.
- **T3 MovimientosCaja — corrección implementada en PR #1892.** `_isEventLogProjectionCompletion` comparaba solo las claves de `next`, permitiendo que una actualización parcial omitiera campos del ledger. Se compara la unión de claves de ambos registros; ausente y `undefined` son equivalentes, `null` conserva su semántica; `_id` sigue validando identidad y `_updatedDate`/`_revision` se excluyen de la comparación. Se cubren prototipos/orden de claves, omisiones, metadatos y mutaciones económicas/fiscales.
- **T4 Crons — corregido en PR #1892.** `jobs.config` declara 18 entradas: 17 operativas y `syncSharePointRegistryJob` cerrado por `SHAREPOINT_SYNC_CONFIG.ENABLED=false`, además del inspector interno no programado. Se alinea el encabezado de `crons.js`.

### CI y límites de evidencia

- Sobre SHA final `519c2a68be397e9eaa3b8dba5255eff915619c64`: **Backend offline quality gates SUCCESS** — Layer 1: 61 suites / 805 PASS / 0 FAIL; Layer 2: 44 suites / 425 PASS / 0 FAIL; suite completa: 196 suites / 1.645 PASS / 0 FAIL; pruebas P0, Wix Cart SDK, Transactions SDK, TPV SDK y ESLint SUCCESS. **Wix platform guards SUCCESS** y **Documentation quality SUCCESS**. Runs: [Backend 52258813107](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52258813107), [platform guards 52258813195](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52258813195), [documentation 52258813150](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52258813150).
- La primera ejecución Backend falló porque `tpv-pre-e2e-contract.test.mjs` exigía el patrón antiguo `Object.keys(next)`. Se actualizó el contrato para comprobar la comparación bidireccional; las ejecuciones posteriores del SHA final pasaron.
- **Runtime Wix, tenant, CMS LIVE y E2E: NOT RUN.** CI offline no acredita comportamiento Runtime ni persistencia real.
- Post-merge: `main` confirmado en `bbacd968530f215211377a87f5a6c64ec21bc7b9`; CI post-merge iniciado (Backend, Wix platform guards y Documentation quality en cola/en ejecución al corte). **Runtime Wix, tenant, CMS LIVE y E2E: NOT RUN.** No se ha publicado ni desplegado Wix, ni se han ejecutado escrituras CMS, activación de jobs/writers, pagos, notificaciones o remisiones AEAT. RELEASE continúa NO-GO.

### Regla permanente de integración — instrucción del propietario 2026-12-28

Fusionar automáticamente PRs cuando el SHA final esté probado, todos los checks requeridos estén SUCCESS, la rama esté actualizada con el `main` vigente y GitHub indique `mergeable_state=clean`. No solicitar validación humana adicional para merge. Si `main` avanza, reconciliar y repetir CI sobre el SHA resultante. Verificar el merge SHA y `main` después. Esta autorización cubre exclusivamente integración Git; publicación/despliegue Wix, permisos, datos productivos y efectos externos conservan sus gates y autorizaciones independientes.



---

**HEAD funcional de `main` antes de esta actualización documental:** `0cc33b42497867b02d380ea7ea276fd86ad2da81`.  
**PRs integradas en este ciclo:** #1868 (CSV de gerencia + Graph canary), #1879 (estado documental), #1881 (CSV mensual de cierres Z), #1882 (cleanup Graph exacto), #1883 (adaptador de pago parcial Bookings/F2, hilo paralelo), #1887 (separación del dominio de cierres Z y ruta Graph `03_Cierres_Z_Diarios`), #1888 (provisión de particiones mensuales Z), #1884 (liquidación de saldo de reservas, hilo paralelo), #1885 (bloqueo de cierre Z con pagos de reserva pendientes, hilo paralelo).  
**PR abierta al corte:** #1890 (esta actualización documental). #1880 está cerrada sin merge. **Issues abiertas:** 29; 9 con prioridad P0 (8 etiquetas `P0` y #1640 etiquetada `priority:P0`; #415 tiene título histórico P0 pero etiqueta actual P2).  
**RELEASE: NO-GO.** CI verde no acredita aceptación Runtime, tenant ni E2E publicado.

## Capa externa — estado y límites verificados

- **#1868 MERGED:** exportaciones CSV de gerencia por sesión y canario Graph. **#1881 MERGED:** `getMonthlyZClosuresCsv({year,month})`, solo MANAGER/PROPIETARIO, lectura de la proyección lógica `TPV_LOGICAL_TICKET_Z` almacenada en `MovimientosCaja`, filtrado mensual por `operationDate`, solo cierres confirmados, rechazo de sesiones duplicadas, orden cronológico y paginación acotada a 1.000; falla cerrada si se supera el límite. El generador usa los campos reales `generatedAt` y `reportId`.
- **#1882 MERGED:** el script de canario conserva el `itemId` tras upload y permite cleanup por `driveId/itemId` exactos. `Remove-ExactSharePointCanary.ps1` exige tenant/cuenta, nombre, ruta, contenido `PRUEBA`, canaryId y eTag esperado; usa `If-Match` y verifica la ausencia posterior. CI de PR sobre SHA `81ea2a05e71161e0522dc72060b3725cf4b34663`: Backend offline, Wix platform guards, PowerShell syntax y Documentation SUCCESS. **El script aún no se ha ejecutado en el tenant.**
- **Canario existente:** `MM-GRAPH-CANARY-20261228-01.json`, driveId `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`, itemId `01KPIOMP5KMF4ZR5R4DFEZACFPQ7PMQ7IQ`, eTag `"{987961AA-3CF6-4919-9008-AF87DEC87D10},1"`. Read-back Graph confirmado: JSON `MM_SHAREPOINT_CANARY_V1`, marker `PRUEBA`, canaryId coincidente. **Sigue presente** porque el conector de SharePoint disponible solo borra por path relativo al drive predeterminado; no expone DELETE por driveId/itemId para esta biblioteca no predeterminada. No usar borrado path-based para arriesgar otra biblioteca. El script de cleanup exacto se debe ejecutar desde PowerShell con sesión Graph delegada y scope `Files.ReadWrite`; DELETE Graph mueve el elemento a la papelera, no lo purga permanentemente.
- **Ruta de cierres Z:** PR #1887 separa `HISTORICO_CIERRES_Z` del dominio `cash`, asigna cursor propio `cash_cierres` y ruta `03_Cierres_Z_Diarios/AAAA/MM`. Graph confirma el root `03_Cierres_Z_Diarios` y `2026`, pero solo existe la partición `2026/10`; faltan `2026/12` y `2027/01`. **#1888 MERGED** añade ese root a `Provision-SharePointMonthlyPartitions.ps1`, con periodos por defecto `2026/12` y `2027/01`, identidad operadora `ExpectedAccount` obligatoria y `Sites.Selected` por defecto. CI verde; el script `Apply` aún no se ha ejecutado en tenant, por lo que las dos carpetas mensuales siguen pendientes de creación.
- **Bibliotecas:** Graph devolvió `MarianMadrid_RegistroFiscal` y `Documents`; no existe `02_Documentacion_Gestoria`. La API Graph de creación de lista/biblioteca documenta `Sites.Manage.All` como permiso mínimo delegado/aplicación y `Sites.ReadWrite.All` como superior para aplicación. La auditoría Entra de 2026-12-17 ya registró permisos globales `Sites.ReadWrite.All` y `Sites.FullControl.All` en la app Wix; no son permisos que debamos ampliar. Su alcance global es un riesgo de mínimo privilegio pendiente de remediación aprobada. No se creó una carpeta como sustituto de la biblioteca.
- **App-only Wix:** no se ejecutó el intercambio `client_credentials` de la app Wix ni el preflight con esa identidad; el read-back anterior fue mediante el conector Microsoft Graph, no acredita al writer Wix. El flujo Wix → Graph → SharePoint → lectura posterior → conciliación sigue sin E2E validado.
- **Gates preservados:** `SHAREPOINT_SYNC_CONFIG.ENABLED=false`, `EXECUTION_TRACES_SYNC_ENABLED=false`, `RELEASE: NO-GO`; sin activación de writers, automatizaciones, notificaciones, pagos reales ni AEAT. `/zona-marian` no está validada en Runtime.

## TPV — Micro-PR A y B

- **#1852 (histórico, supersedido por PR #1968):** la autorización USER ya no usa `currentMember.getRoles()` como best-effort ni recurre a Bookings Staff/`ROL_WEBSITE`. USER y MEMBER requieren rol Wix permitido en backend; el fallo de consulta deniega acceso. Bookings Staff solo aporta atribución opcional.
- **#1853:** eliminado el botón `Actualizar caja`, el cableado UI `reconcileCash`/`SESSION_RECONCILE` y el listener manual. El refresco de `CASHIER_STATE` se conserva automáticamente al conectar y antes/después de operaciones sincronizadas.
- `retryCashState` solo queda como recuperación cuando la sincronización está en estado stale/error. `reconciliarCajaLegacy` permanece en backend por compatibilidad y contrato, sin consumidor en HTML/controlador.
- `renderSession` actualiza `updateControlAvailability`; `SESSION_OPEN` usa read-after-write y, al liberar `busy`, se habilitan las operaciones dependientes de sesión abierta.
- **SHA-256 de `#htmlTPV.txt`:** `1fcc26ce637a86af93304512eae157cb735fa49b736675997ee2e520b995f820` (183756 bytes; Git blob `222254cff1a4815914d2924559e0fad8daea9155`). El literal del botón y los requests UI de reconciliación no aparecen en el archivo.
- **#1878:** el adaptador acepta depósitos online regulares aprobados (`offlinePayment=false`) como pagos previos al registrar un pago TPV offline. Valida tipo, estado, importe y recuento. Es una base de adaptador: aún no incorpora pantalla/WebMethod de liquidación de reservas ni E2E.

## CI — evidencia

- **#1852**, PR head `5348a021f6cd882d3c163c32a70389eb2456d68a`: Wix `52209568482` y Backend `52209568492` SUCCESS; push main `52209729868` y `52209729895` SUCCESS.
- **#1853**, PR head `fef0876b10cbc0d4869b14cecba5b3d7922e28a7`: Wix `52210016414` y Backend `52210016382` SUCCESS; push main `52210216644` y `52210216634` SUCCESS.
- **#1868**, PR head `89ab8de90b96c45c45531eae7785c00b80aec431`: SharePoint syntax `52248471975`, Backend `52248471979`, Wix `52248471910`, Documentation `52248471945` SUCCESS. Post-merge main @ `14f571869f16294df1a7bc2f06aa10dee007aa24`: Documentation `52248680776`, Backend `52248680921`, Wix `52248680736` SUCCESS.
- **#1877**, PR head `e5b74ece84b5273884ba8fd978050b94c3781dad`: Backend y Documentation SUCCESS; post-merge main @ `d8a50b853bd97af782477d0962f33b9ddb160a66`, Backend `52248984102` SUCCESS.
- **#1878**, PR head `e9fde323daa89f80d43f794f859141f3a35733a0`: Backend `52249088046` y Wix `52249088121` SUCCESS. Post-merge main @ `788b80af99a05cc57414e48bad6c7c37b16345de`: Backend `52249450819` y Wix `52249450828` SUCCESS.
- **#1879**, PR head `63439efe7d23fb6d0fe330b299a318d7bc505c33`: Backend `52249737694` y Documentation `52249737761` SUCCESS; merge `db91158518f2716075b2cced60f915ed577782cb`.
- **#1881**, PR head `4870da6a8c0ef93506b110a5c610a3cd5e10eea6`: Backend `52250382482` y Wix `52250382560` SUCCESS; merge `f9c8d6768c23d43bc12a20281ea9bfa6e6742f76`. Post-merge main: Backend `52250590973` y Wix `52250591032` SUCCESS.
- **#1882**, PR head `81ea2a05e71161e0522dc72060b3725cf4b34663`: Backend `52252238379`, Wix `52252238438`, PowerShell `52252238551` y Documentation `52252238529` SUCCESS; merge `c636392bbe1b6bc07d41fab87b032e19527e4c37`. Post-merge main: Backend `52252427167`, Wix `52252427023` y Documentation `52252427087` SUCCESS.
- **#1887**, PR head `419ae4010440f51aaff7757fed9926e467cc291e`: Backend `52252910846` y Wix `52252910860` SUCCESS. Merge `b77ef1a311ab48336fc910e788da285f42ae5b4e`; post-merge main: Backend `52253134400` y Wix `52253134359` SUCCESS.
- **#1884**, PR head `5af7faded83bd2b9a24d38d8f5bee71d393da1c1`: Backend `52253815077` y Wix `52253815041` SUCCESS. Merge `6301aee85eb025f8614897ec17deaa6290206d1f`; post-merge main: Backend `52254436889` y Wix `52254436961` SUCCESS. Añade WebMethods backend idempotentes para listar reservas con saldo y liquidarlo en TPV mediante registro de pago Wix; no incorpora la UI de caja ni acredita Runtime/E2E.
- **#1885**, PR head `0ab4cbc4a2447d5346090fd0e0af1d8a00daf6f2`: Backend `52254499966` y Wix `52254499964` SUCCESS. Merge `0cc33b42497867b02d380ea7ea276fd86ad2da81`; post-merge main: Backend `52254749844` y Wix `52254749840` SUCCESS. Cierre Z bloquea si quedan intents de liquidación de reserva sin resultado TPV verificado.
- **#1888**, PR head `d5c81f1096236b5d5f79cff06708d1eb7411f219`: Backend `52253743435`, Wix `52253743368`, PowerShell `52253743399` y Documentation `52253743471` SUCCESS; merge `0f88929ef0c7871c54a4b9bcfd9ca4c1a1edd21c`. Post-merge main: Documentation `52254005099` y Wix `52254005401` SUCCESS; Backend `52254005103` estaba en ejecución al corte.

## Matriz de verificación TPV

| Área | Código / CI | Runtime Wix |
|---|---|---|
| USER no administrativo con lookup Wix rechazado, incluso si Bookings Staff está CONNECTED | DENIED; Bookings no autoriza | Runtime pendiente |
| USER propietario/colaborador admin con roles múltiples | ADMIN prevalece sobre PROPIETARIO y STAFF en tests; Runtime pendiente |
| MEMBER STAFF/PROPIETARIO y MEMBER sin rol | PASS en tests de roles y rechazo | Pendiente |
| Anónimo | Guard fail-closed devuelve UNAUTHORIZED | Pendiente |
| Bridge, allowlist marianmadrid.es y Editor Wix | Código inspeccionado; `editor.wix.com` cubierto por sufijo `.wix.com` | Pendiente |
| CASHIER_STATE, fecha `Europe/Madrid`, sesión y preview | Flujo y proyección inspeccionados; bootstrap + refresco automático | Pendiente |
| Ausencia de botón y habilitación tras apertura | PASS estático y CI contractual | Pendiente |
| Bookings Services, Stores V3 y Contacts | Adaptadores/contratos offline | Lectura real pendiente |
| eCommerce orders/transactions/refunds | Adaptadores/contratos offline | Sin cobros ni devoluciones reales |
| Apertura, venta, pago mixto, movimientos, refund, X/Z y read-back CMS | Flujos/contratos offline | E2E completo pendiente |
| AeatFiscalLedger / AeatFiscalOutbox | No se modificaron módulos `aeat*.js` ni `services/aeat_*` | Conteos tenant no revalidados en este cierre |

## Bloqueos y límites

- No se ejecutaron escrituras de negocio en Wix, pagos/capturas reales, notificaciones, publicación, remisiones AEAT ni `Apply` del canary Graph. El script canary tiene validación CI, no read-back tenant.
- El Test Site comparte CMS LIVE; no se usa como sandbox para apertura/venta/devolución/cierre. Runtime de escritura exige entorno aislado y gate específico.
- Siguen abiertos P0/P1, entre otros: #520 (automatizaciones Wix), #525 (CAS de CajaActual), #1616 (RBAC TPV Runtime), #416 (conciliación), #173 (ACL/read-back Graph), #1204/#1210/#1212 (Cart V2/F2) y #1640 (backlog release).
- #209 permanece FUERA DEL MVP. Veri*Factu/AEAT aislado y bloqueado en producción.
- **Dictamen:** Micro-PR A y B integradas; botón eliminado y sincronización automática verificada en código/CI. Matriz Runtime y aceptación comercial no completadas. RELEASE NO-GO.


---

# Snapshot anterior — cierre de auditoría y PR #1868 (2026-12-28 07:32 Europe/Madrid)

**HEAD verificado de `main`:** `14f571869f16294df1a7bc2f06aa10dee007aa24` (squash de PR #1868).  
**PR #1868:** MERGED; último SHA de rama antes del merge `89ab8de90b96c45c45531eae7785c00b80aec431`.  
**CI de PR sobre ese SHA:** Backend offline quality gates SUCCESS; Wix platform guards SUCCESS; Documentation quality SUCCESS; SharePoint PowerShell syntax SUCCESS.  
**CI post-merge:** no se dispone de ejecución de Backend/Wix guards sobre el SHA de merge. Documentation quality post-merge run `52248680776` estaba QUEUED al corte. No atribuir los checks de PR al SHA de merge.  
**PR abiertas:** 0. **Issues abiertas:** 29.  
**RELEASE: NO-GO.** El merge de exportaciones no cierra los bloqueos Runtime, tenant ni P0 del proyecto.

## Cambios integrados en PR #1868

- Exportación CSV del libro registro de facturas expedidas y cierres Z, con acceso de propietario/administrador para cierres Z y control de identidad/rate-limit.
- El CSV Z consume los campos persistidos de cierre: ventas brutas, descuentos, IVA, devoluciones, ventas netas, cobros, recuento por medio de pago y diferencia. No consulta nombres de campo no persistidos.
- Script canario SharePoint usa Microsoft Graph `createUploadSession` con `Content-Range`, carga binaria y verificación read-back SHA-256; no se ejecutó contra tenant en esta intervención.
- Se evita duplicar el guard de personal: `requireTpvMarianManager` incluye la comprobación de acceso de personal y rol manager/propietario.
- No se modificó el código oficial AEAT/Veri*Factu ni se habilitó producción fiscal.

## Pendientes que mantienen NO-GO

- P0: automatizaciones Wix ACTIVE antes de QA E2E (#520); serialización/CAS de CajaActual (#525); Cart V2 y lifecycle F2 (#1204, #1210, #1212); webhooks y reconciliación fiscal (#290, #416, #441, #415); backlog de release (#1640).
- P1: validación real de permisos TPV en Wix Runtime (#1616), ciclo de vida F2/cancelaciones (#523), validación ACL + upload/read-back Graph de SharePoint (#173), y demás issues abiertas.
- #209 permanece FUERA DEL MVP; Veri*Factu/AEAT continúa aislado y bloqueado para producción.
- No se han ejecutado Runtime Wix, Preview autenticado, E2E tenant, escrituras SharePoint, cobros, notificaciones ni remisiones AEAT en esta intervención.
- La revisión de conversaciones se limita a los hilos y resúmenes compartidos disponibles en el contexto del proyecto; GitHub y documentación canónica gobiernan el estado verificable.

---

# Snapshot anterior — cierre de auditoría Fase 1 (2026-12-28 07:16 Europe/Madrid)

**HEAD verificado de `main`:** `90553cba6be1d9de8d25409e187482c463bf0ddb`.  
**CI post-merge de ese SHA:** Backend offline quality gates run `52246114494` SUCCESS; Wix platform guards run `52246114416` SUCCESS.  
**PR integradas:** #1872 (runner Wix/iframe), #1873 (contrato de depósito Bookings V2), #1874 (validación del importe Cart V2).  
**PR abierta ajena al alcance:** #1868. No se cierra ni modifica en esta intervención.

## Fase 1 — evidencia y límites

- **Lote 1, sin eliminación segura:** los cuatro archivos duplicados indicados por el propietario no aparecen en el árbol actual de `src/pages/`. `MUY PRONTO.ly4ej.js` sí está registrado en Wix Static Pages como `/muy-pronto` (API devuelve `published=true`, 9 páginas); se conserva. `cajas.web.js` conserva consumidores del flujo de eventos/recuperación; `CASH_REGISTER_STATUS.SIMULACION` ya no existe; `HistoricoCierresZ` no está en `insertCollections`; `isCajero` conserva un consumidor legacy de presentación; no hay consumidor de producción en `src/` para `QAE2ESimulaciones`. `TrazabilidadEjecuciones` no se modificó.
- **Lote 2, integrado:** los cuatro workflows solicitados ya tenían `expected_site_state=published`; no requirieron cambios. PR #1872 añadió espera del evento `load`, del shell `#SITE_CONTAINER`, detección del host `#html1` y búsqueda del frame anidado con plazo ampliado. No se aceptó ni alteró el consentimiento de cookies. CI PR #1872: Backend run `52243269064` SUCCESS; Wix guards run `52243269065` SUCCESS. Runtime/E2E contra el tenant no ejecutado.
- **Lote 3, validación estática + read-back:** Wix CMS devuelve `CajaActual.totalCount=0`. El flujo de estado/apertura contiene inicialización controlada y la UI declara `300,00 EUR` como fondo inicial cuando el origen es `INITIAL_DECLARATION`. Stores Catalog V3 devuelve 24 productos; `tpvCatalogo.web.js` usa `productsV3.queryProducts` y no se encontraron lecturas legacy `Stores/*` en `src/`. `staff.js` usa Bookings Staff V2; el read-back devuelve los 4 IDs nativos vigentes. Los métodos que aún invocan `requireStaffCollaboratorAccess()` son `registrarAjusteHorario`, `getQuarterlyTaxSummary` y `getLibroRegistroFacturasExpedidas`; no se halló esa llamada en el TPV V3. Runtime de apertura/venta/cierre no ejecutado.
- **Lote 4, parcial:** PR #1873 valida el depósito fijo EUR equivalente al 30 % y exige opciones nativas online + in-person, sin pricing plan ni pago total online; la UI personalizada expone el canal online como exclusivo para ese caso. PR #1874 pasa el importe esperado en céntimos a Cart V2 y rechaza el checkout si el total calculado no coincide exactamente. F2 se crea con pago OFFLINE y no genera un segundo checkout.
- **Bloqueador P0 pendiente:** no está implementado el cobro del 70 % restante desde TPV contra el mismo pedido de reserva. `events.js` solo proyecta automáticamente órdenes `PAID`; `PARTIALLY_PAID` no actualiza la proyección `CitasF2`. `citasManager.confirmPayment` exige pedido totalmente pagado. El flujo TPV actual no recibe `bookingId` ni un `orderId` de reserva y crea su propio pedido POS; no puede conciliar ni liquidar con seguridad el saldo de la reserva. Tampoco se ha verificado la configuración Wix de retorno del checkout hacia `ConfirmacionReserva?bookingId=...`.
- **CI PR #1873, SHA final** `0bd0b96c0000aa26b8b2b50e4d90d5082ae8c680`: Backend run `52245280577` SUCCESS; Wix guards run `52245280552` SUCCESS.
- **CI PR #1874, SHA final** `73363f315e46a23c56ba2bfaa89730f910a045e8`: Backend run `52245879093` SUCCESS; Wix guards run `52245879006` SUCCESS.
- **CI post-merge** en `90553cba6be1d9de8d25409e187482c463bf0ddb`: ambos workflows SUCCESS. No equivale a Runtime Wix, checkout real ni E2E publicado.

**Decisión:** `RELEASE: NO-GO`. Fase 1 no puede declararse cerrada hasta resolver el saldo del 70 % ligado a la reserva, comprobar el retorno de checkout y ejecutar Runtime/E2E autorizado. No se modificaron módulos AEAT ni se ejecutaron cobros, notificaciones o remisiones fiscales.

---

## Snapshot anterior — corte verificado 2026-12-28 05:29 Europe/Madrid



**Baseline GitHub:** `main` @ `da2ec120d9eab1a47396fbfe8d53aea38c4b3b0c` (`fix(tpv): remove manual cash reconciliation UI`).  
**CI sobre ese SHA:** Wix platform guards #955 (run ID `52210216644`) y Backend offline quality gates #10983 (run ID `52210216634`), ambos `SUCCESS`. Documentation quality del SHA documental nuevo queda pendiente de ejecución en PR #1850.  
**Issues abiertas:** 29, recuento exacto de `GET /issues?state=open` excluyendo la PR #1850 de la colección de Issues.  
**PR abiertas:** #1850 durante esta actualización; el objetivo es integrarla solo tras los tres workflows SUCCESS.

## Wix — estado vivo

- `GetSiteContext` (2026-12-28 05:29): sitio **Published**, Wix Editor clásico, Velo enabled, Premium, EUR y Europe/Madrid.
- `List Static Pages`: respuesta `published=true`, 9 páginas estáticas; la API documenta que no incluye las páginas que administra Wix Bookings.
- Páginas de Bookings `Calendario de reservas 2` y `Pagina de servicio 2`: constan como activas en la configuración operativa comunicada para este corte; la consulta de páginas estáticas no las enumera por ser páginas gestionadas por la app.
- Consulta viva de Bookings Services V2: el servicio F2 `F2-Decoloración Total` devuelve `hidden=true` y `onlineBooking.enabled=true`. La propiedad `hidden=true` mantiene F2 oculto/no ofrecido como servicio cliente; no interpretar `onlineBooking.enabled` aislado como autorización para reservar F2 directamente.
- No se ha sincronizado ni publicado código desde GitHub. `Published` describe el sitio, no la revisión de código cargada.

## Frontera MVP y exclusiones

- Pago presencial por defecto para servicios de importe `<= 100 EUR`.
- Para importes `> 100 EUR`: fianza online del **30 %**; saldo restante presencial.
- AEAT/Veri*Factu y Control Horario quedan diferidos; C3 SharePoint está habilitado en código para archivo interno. Graph app-only, ACL efectiva y upload/read-back Runtime siguen pendientes.
- AEAT sellado mediante `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false` y `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false`. C3 SharePoint no remite a AEAT y mantiene `INTERNAL_DRAFT_ONLY`.
- `RELEASE: NO-GO`. La publicación del sitio y CI offline no constituyen aceptación Runtime/E2E.
- Sin cambios en `src/`, secretos, PII, permisos, writers, automatizaciones, pagos reales, notificaciones ni remisiones fiscales.

## CI — alcance de evidencia

- Wix platform guards #955, run ID `52210216644`: `SUCCESS` en el SHA de `main` indicado arriba.
- Backend offline quality gates #10983, run ID `52210216634`: `SUCCESS` en el mismo SHA.
- Ambos resultados son evidencia de CI en el commit base; no sustituyen los checks requeridos de PR #1850 ni validación Wix Runtime.
- El dossier de abajo conserva snapshots anteriores; esta cabecera prevalece ante cualquier contradicción.

---

# Registros históricos y snapshots anteriores — referencia, no baseline vigente

# Addendum vigente — compensación dual y reconciliación de fase F2 (2026-12-28)

Este addendum registra la integración de PR #1847. La evidencia de tenant descrita debajo es de solo lectura y corresponde al estado anterior a ejecutar el nuevo job.

- `ControlOperativo`: cinco compensaciones `CANCEL_BOOKING` se observaron `COMPLETED`, con `payload.compensationStatus=COMPLETED`, `lastError=null` y `bookingStatusAfterRepair=CANCELED`.
- Bookings Reader V2: los cinco bookings F1 se verificaron nativamente `CANCELED`, revisión 2.
- Las cinco transacciones idempotentes relacionadas seguían `FAILED_RETRYABLE`, F1 `COMPENSATION_PENDING`, F2 `INTENT`. Cinco consultas nativas independientes por fingerprint exacto de F2 devolvieron cero resultados y sin cursor siguiente.
- Las proyecciones `CitasF2` no se consideran evidencia suficiente de ausencia de F2.
- Causa corregida en PR #1847: el reconciliador completaba la compensación nativa F1, pero no cerraba la fase hermana F2 sin bookingId. Se añadió lectura nativa fail-closed, transición a `NOT_CREATED` solo con lease expirado, antigüedad suficiente del Writer y fingerprint íntegro; resultados ambiguos pasan a `REPAIR_REQUIRED`.
- PR #1847 integrada mediante squash en `main`: `876fa211709e1152a0d56bdabb5bbe083da865e1`. PR #1845 también está integrada. PR #1846 fue cerrada por sustituida.
- CI de PR #1847 en SHA `d76ea93e84e94c552ea4d062281c848cff59187f`: Backend offline quality gates SUCCESS, Wix platform guards SUCCESS y Documentation quality SUCCESS. CI post-merge en `main` se lanzó y queda pendiente de resultado final.
- El job `reconcileCompletedBookingCompensations` quedó declarado en `jobs.config` para el minuto 40 de cada hora. No se ha sincronizado con Wix, activado ni ejecutado manualmente.
- No se han modificado los registros Wix, creado/cancelado reservas, procesado pagos ni enviado notificaciones durante esta integración.
- AEAT/Veri*Factu permanece aislado: ningún módulo, writer, certificado, secreto ni remisión fiscal forma parte del diff.

**Estado:** integración GitHub completada; recuperación de las cinco transacciones en Wix Runtime pendiente. RELEASE permanece NO-GO hasta sincronización autorizada, ejecución controlada del job y read-back de las cinco transacciones.

---

# Estado vigente — reservas online simples/duales (2026-12-28)

## Integración GitHub

- PR #1840 `fix(bookings): reconcile partial dual-booking compensation` MERGED mediante squash.
- PR #1845 `fix(compensation): synchronize retry status fields` MERGED en `89f67842eed490e3be05636a6d1255ea0fc32ebd`.
- PR #1847 `fix(bookings): reconcile completed dual compensation phases` MERGED en `876fa211709e1152a0d56bdabb5bbe083da865e1`.
- `main` HEAD tras PR #1847: `876fa211709e1152a0d56bdabb5bbe083da865e1`.
- Post-merge CI en ese SHA: Wix platform guards SUCCESS; Documentation quality SUCCESS; Backend offline quality gates SUCCESS.
- Layer 1: 61 suites / 786 PASS / 0 FAIL. Layer 2: 44 suites / 420 PASS / 0 FAIL.
- Reserva simple online Cart V2: 3/3 PASS. Reserva dual online: 9/9 PASS. EVENT-BOOKING-04 confirma F2 tras pago F1 como EXEMPT y sin notificación. QA-DUAL-BOOKING-08 cubre el error anidado real SLOT_NOT_AVAILABLE.
- El merge no despliega ni sincroniza Wix Editor clásico.

## Estado vivo Wix — última relectura 2026-12-28

- Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`: Published, Editor clásico, Velo enabled.
- Booking parcial F1 `9fd6a4d4-1ea3-4aca-887c-5b4fd77df62a`: `CREATED`, revision 1, paymentStatus `UNDEFINED`, selectedPaymentOption `OFFLINE`; 2026-12-29 14:30–15:10 Europe/Madrid, recurso Andrea.
- Transacción `d374b87d19d63970`: `FAILED_RETRYABLE`; F1 `COMPENSATION_PENDING`, F2 `INTENT`, sin bookingId ni error persistido.
- Compensación `c23ec3aa-d416-4d5e-b312-54c217b0068d`: `RETRYING`, attempts 1, revision null; error `Cannot read properties of undefined (reading '__type')`; sin cambios desde 00:31.
- Reader V2 consultó F2 con serviceId, start/end exactos, recurso, contactId y createdDate desde el inicio de la transacción: cero reservas coincidentes. Unido al rechazo explícito `SLOT_NOT_AVAILABLE` y `resultUncertain:false`, evidencia fuerte de que F2 no se creó. No se ha actualizado el CMS ni cancelado F1.
- Disponibilidad leída: Corte Clásico reservable; Balayage F1/F2 comparten Andrea y gap 40 min; F2 `bookOnlineDisabled=true`, no reservable directamente, pero disponible como fase interna.
- `runPendingCompensationsJob` figura programado en `jobs.config` a minuto 30 de cada hora, máximo 3 intentos. El estado de la configuración cargada en Runtime no está verificado; no se ejecutó manualmente.

## Gate pendiente — Runtime E2E

- La escritura E2E sigue bloqueada fail-closed. El Test Site `?rc=test-site` comparte CMS LIVE y no es un entorno de escritura aislado.
- No se ha acreditado que Wix Editor Preview use CMS Sandbox ni que pagos/notificaciones estén contenidos. No crear/cancelar reservas en LIVE como si fueran QA; el booking afectado no tiene marcador `PRUEBA`.
- Para completar E2E: sincronizar los tres ficheros backend de `main` en Wix Editor Preview (`bookingCore.js`, `bookingSaga.js`, `crons.js`); activar y verificar CMS Sandbox separado de LIVE; configurar Wix Payments TEST; contener notificaciones; fixture explícito `PRUEBA-RUNTIME`; después probar creación simple/dual, pago F1-only, confirmación F2 EXEMPT, read-back nativo/CMS, compensación inducida e idempotencia.
- RELEASE Runtime: NO-GO hasta esas pruebas. Sin despliegue, publicación, cancelación, booking write, cobro ni notificación ejecutados por esta intervención.

---

# Addendum de validación — simple/dual online (2026-12-28)

## SHA y CI

- SHA de código probado: `e89cbd3e6ea28f38d549c888f7bb64844150d924`; los addenda documentales posteriores forman parte del mismo PR y quedan sujetos a sus workflows de validación antes de integrar.
- PR #1840 se integró mediante squash en `main` (`4e14bcaf71eadc5a68a4f0192b5554681f76e527`); los snapshots que la describían abierta son históricos.
- Wix platform guards: SUCCESS (run 928).
- Documentation quality: SUCCESS (run 4184).
- Backend offline quality gates: SUCCESS (run 10944).
- Layer 1: 61 suites, 786 passed, 0 failed.
- Layer 2: 44 suites, 420 passed, 0 failed.
- `qa.simple-booking.writer.offline.test.mjs`: 3/3 PASS, incluyendo reserva simple online con Cart V2.
- `qa.dual-booking.writer.offline.test.mjs`: 9/9 PASS, incluyendo dual online con checkout F1-only, F2 OFFLINE/sin cargo, no confirmación manual antes del pago y F2 interno `bookable=false` con `bookOnlineDisabled=true`.
- QA-DUAL-BOOKING-08: el JSON real anidado `details.applicationError.code=SLOT_NOT_AVAILABLE` deja F2 `NOT_CREATED`, compensa F1 y permite estado `COMPENSATED` solo tras verificación.
- Changed P0 tests, Wix eCommerce SDK checks y ESLint: SUCCESS.
- CI/offline no equivale a Runtime Wix ni a E2E con escrituras.

## Pendiente Runtime y despliegue

- Wix sigue `Published`; no se ha desplegado el SHA anterior ni modificado el sitio.
- Booking `9fd6a4d4-1ea3-4aca-887c-5b4fd77df62a`: estado nativo `CREATED`, revision 1, payment `UNDEFINED`; compensación `RETRYING` attempts 1, revision null; transacción F1 `COMPENSATION_PENDING` y F2 `INTENT`. Última relectura consistente sin cambios desde 00:31.
- Reader V2 consultó F2 con los filtros oficiales por serviceId, start/end exactos, recurso, contactId y createdDate desde `2026-12-28T00:23:07.956Z`: cero reservas coincidentes. Unido al rechazo explícito `SLOT_NOT_AVAILABLE` y `resultUncertain:false`, evidencia fuerte de que F2 no se creó. La transacción sigue sin modificarse; la compensación F1 continúa pendiente.
- `runPendingCompensationsJob` figura programado en `jobs.config` cada hora en el minuto 30, máximo 3 intentos; no se ha ejecutado manualmente. El estado de la configuración cron cargada en Runtime no se ha verificado.
- Escrituras Runtime siguen bloqueadas: `?rc=test-site` comparte CMS LIVE y el aislamiento de notificaciones no está acreditado. El booking afectado no tiene marcador `PRUEBA`; no cancelar ni reintentar como si fuera QA.
- No hay merge, deploy, publish, cancelación, booking write, cobro ni notificación ejecutados.

---

# Addendum operativo — reserva dual 9fd6 y disponibilidad nativa (2026-12-28)

## Evidencia tenant de solo lectura

- Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`: `GetSiteContext` devolvió `Published` en esta intervención. No se ha publicado ni desplegado código.
- Booking nativo `9fd6a4d4-1ea3-4aca-887c-5b4fd77df62a`: `CREATED`, revision `1`, paymentStatus `UNDEFINED`, selectedPaymentOption `OFFLINE`; servicio F1 Balayage Signature; profesional `07f7344f-e7e4-4c53-854b-47fd82ac8d40`; 2026-12-29 14:30–15:10 Europe/Madrid. No se ha cancelado ni modificado.
- Transacción `d374b87d19d63970` (pairToken): `FAILED_RETRYABLE`; F1 `COMPENSATION_PENDING` con bookingId anterior y revision 1; F2 `INTENT`, sin bookingId ni error persistido. El log de Wix sí registra `SLOT_NOT_AVAILABLE` para CreateBookings, pero el código publicado no dejó ese código en el intent F2.
- Compensación `c23ec3aa-d416-4d5e-b312-54c217b0068d`: `RETRYING`, attempts 1, revision `null`, último error `Cannot read properties of undefined (reading '__type')`.
- Existe una proyección `CitasF2` con bookingId F1 y pairToken vacío; no se ha modificado ni se presume que represente una pareja completa.
- No se ha ejecutado cron manual, cancelación, escritura CMS, creación de booking, cobro ni notificación.

## Disponibilidad nativa consultada

- Corte Clásico: 2026-12-29 09:00–09:30, bookable `true`, recurso Andrea.
- Balayage F1: 2026-12-29 14:30–15:10, bookable `true`, recurso Andrea.
- Balayage F2: 2026-12-29 15:50–16:40, bookable `false` únicamente por `bookOnlineDisabled=true`, recurso Andrea.
- F1 termina 15:10; F2 empieza 15:50: exposición de 40 minutos. Ambos slots coinciden en el mismo recurso.
- El método Get Availability Time Slot devuelve `SLOT_NOT_FOUND` para el slot oculto F2; List Availability Time Slots sí lo devuelve con la violación explícita `bookOnlineDisabled=true`. El código actual de reservas contempla correctamente esta excepción solo para `internalPhase=true`.
- Consulta del 2027-01-05 devolvió cero slots para estos tres servicios en la ventana solicitada; no se ha cambiado agenda ni inferido una causa.

## Hallazgo de parser y corrección

El error de Wix observado en logs serializa `details.applicationError.code` dentro de `Error.message` como JSON. El helper anterior solo leía `details.code`, `details.errorCode` o un mensaje que empezara por `SLOT_NOT_AVAILABLE:`; por tanto no reconocía este caso real. La rama PR #1840 amplía el parser para leer la estructura JSON anidada y añade QA-DUAL-BOOKING-08. Solo clasifica `NOT_CREATED` cuando el código explícito está presente; los timeouts y errores ambiguos continúan requiriendo reconciliación.

## Jobs y límites

- `src/backend/jobs.config` programa `runPendingCompensationsJob` cada hora en el minuto 30, con máximo configurado de 3 intentos. El tenant muestra attempts 1 a las 00:31; no se ha comprobado el estado de despliegue de esa configuración ni ejecutado el job manualmente.
- La batería de escritura E2E sigue deshabilitada fail-closed por la política del proyecto: CMS LIVE compartido, `rc=test-site` no aísla datos y no está verificado el aislamiento de notificaciones. La autorización general de desarrollo no convierte una reserva con datos/contactId no clasificados como `PRUEBA` en fixture seguro.
- No declarar éxito E2E ni reintentar el pairToken. Se requiere completar CI, integrar en PR bajo autorización de merge, desplegar bajo autorización separada y disponer de entorno Preview aislado y fixture QA explícito para pruebas de escritura.

---

# Addendum vigente — compensación de reservas duales (2026-12-28)

Este addendum prevalece sobre snapshots anteriores cuando exista contradicción. PR #1840: [fix(bookings): reconcile partial dual-booking compensation](https://github.com/nachoortegazgz/marianmadridz/pull/1840). Rama `fix/booking-compensation-repair-required-20261228`.

## Wix — estado vivo y registro afectado

- `GetSiteContext` del Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e` devolvió **Published** en esta consulta. Los snapshots previos que indican Draft quedan supersedidos para el estado actual. No se ha cambiado publicación ni se ha desplegado.
- Booking `02235a5c-7405-4046-ab4e-4d97b66d9f39`: estado nativo `CREATED`, revision `1`, `doubleBooked=false`, pago `UNDEFINED`; slot `2026-12-30T09:45:00Z–10:25:00Z`.
- Compensación `38ee6b4f-8c97-4668-88bb-a3a022776f04`: `PENDING`, intentos `0`, revisión en cola `null`, error `Cannot read properties of undefined (reading '__type')`.
- Transacción `9b3e5154f857f827`: `FAILED_RETRYABLE`; F1 `COMPENSATION_PENDING` con bookingId anterior; F2 `INTENT`, sin bookingId, error ni finalización persistida.
- Consultas Wix Bookings y CMS realizadas en modo read-only. No se ha cancelado la reserva ni modificado ControlOperativo/CitasF2.

## Código y corrección

- La revisión de la reserva no llegó a asignarse antes del error; el fallo sucede en la lectura `bookings.getBooking`, antes de invocar `cancelBooking`. La saga y el cron cambian a Bookings Reader V2 `extendedBookings.queryExtendedBookings`, verificando identidad y unicidad.
- PR #1840 añade estado durable `REPAIR_REQUIRED`, propagación de fallos compensatorios, registro de `NOT_CREATED` solo para error explícito `SLOT_NOT_AVAILABLE`, y transición a `COMPENSATED` únicamente si todas las fases están `COMPENSATED` o `NOT_CREATED`.
- Una nueva petición solo puede reabrir el mismo pairToken desde `COMPENSATED`; no se elude idempotencia con un token nuevo.
- El worker, tras verificar la cancelación nativa, reconcilia el estado transaccional. Si F2 sigue `INTENT`, mantiene `REPAIR_REQUIRED`.

## Verificación y límites

- Snapshot histórico previo al merge de PR #1840: los checks de SHA intermedios fueron sustituidos por CI verde en el SHA de PR `8deee2b19055413a654fcf03aa7dcf699571660d` y post-merge `main` `4e14bcaf71eadc5a68a4f0192b5554681f76e527`.
- Estado combinado de commit: sin statuses publicados en la consulta realizada.
- Tests offline, Runtime Wix, cron de compensación, cancelación nativa, actualización CMS y E2E: no declarados PASS/no ejecutados en este corte.
- F2 antiguo no conserva `SLOT_NOT_AVAILABLE` ni `resultUncertain`; no se puede clasificar automáticamente como `NOT_CREATED`. Tras la cancelación de F1, debe verificarse F2 antes de cerrar la transacción o permitir reintento.
- Sin escrituras CMS, cancelaciones, ejecución manual del cron, pagos, notificaciones, automatizaciones, despliegue, publicación o remisión AEAT. RELEASE permanece NO-GO.

---

# Actualización SharePoint — 2026-12-26 11:34 Europe/Madrid

Esta actualización prevalece sobre la descripción anterior de bloqueos SharePoint; no sustituye preflight app-only desde Wix ni aceptación E2E.

- Lectura viva de Graph delegada: sitio `MarianMadridCumplimiento`, biblioteca canónica `MarianMadrid_RegistroFiscal`, ocho raíces físicas confirmadas al enumerar usando el Drive ID exacto. Consultar el sitio sin Drive ID resuelve la biblioteca distinta `Documentos`; no usar esa ruta por defecto.
- `05_Paquetes_Gestoria_Trimestral/2026-T4` existe y contiene tres subcarpetas. La ruta `2026/T4` codificada en `sharePointGraph.js` era incorrecta; la PR `fix/sharepoint-quarterly-canonical-route-20261226` corrige el resolver, su test offline y la matriz QA.
- Rutas mensuales `2026/12` confirmadas por lectura delegada en los dominios consultados. La ruta `08_Documentos/Ejecuciones/2026/12` no existe; no crearla automáticamente ni redirigirla a `QA_Annotations`. Queda pendiente provisionamiento explícito y ACL de la ruta de trazas.
- ACL delegada de `08_Auditoria_y_Trazabilidad`: Propietarios owner, Integrantes read, Marian y Admin write. No se modificó. Esta lista de permisos no acredita ni descarta el grant app-only de Wix.
- No se pudo invocar `runSharePointAppOnlyPreflight` ni `runSharePointSyncDryRun` desde la conexión disponible. Secrets Manager, token app-only, Sites.Selected efectivo, upload/read-back desde Wix y hash E2E no se han revalidado en este corte.
- `SHAREPOINT_SYNC_CONFIG.ENABLED=false` y `EXECUTION_TRACES_SYNC_ENABLED=false` se mantienen; no se ejecutó upload, writer, cron, cursor ni Power Automate. Se preservan los 11 IDs históricos/sintéticos.
- RELEASE NO-GO. Siguiente paso: CI sobre el SHA de la PR; después sincronización aprobada con Wix Draft y preflight app-only read-only. Upload sintético requiere gate separado y read-back/hash; exportación de negocio permanece bloqueada por mapping/privacidad/finalidad.

---

# Revalidación operacional — 2026-12-26 00:45 Europe/Madrid

Este addendum prevalece sobre snapshots anteriores. Consulta viva realizada sobre GitHub y Wix; no sustituye pruebas Runtime ni aceptación del propietario.

## GitHub — baseline exacto
- Repositorio: `nachoortegazgz/marianmadridz`; rama `main`; HEAD `9108199237230e7c2cafa89ee19ef38c483913c9`.
- PR abiertas: 0 en la consulta `GET /pulls?state=open`.
- CI push del SHA exacto `9108199237230e7c2cafa89ee19ef38c483913c9`: Documentation quality SUCCESS (run 51804381671) y Backend offline quality gates SUCCESS (run 51804381726).
- En el job backend del SHA exacto: instalación de dependencias, auditoría npm, compatibilidad CommonJS VeriFactu, Layer 1, Layer 2, suite offline completa, tests P0 modificados, contratos Wix Cart V2 / Order Transactions / TPV SDK y ESLint: SUCCESS. El paso "Publish required commit status" quedó SKIPPED; no se interpreta como required check publicado.
- Estado combinado de commit consultado: sin statuses publicados.
- La protección de rama y required checks no se han verificado; issue #210 permanece abierta. No asumir bloqueo técnico de merges.
- Issues abiertas consultadas: 29. Entre los bloqueos relevantes: #1792 (calendario simple y decisiones fiscales; producción fiscal fuera del MVP), #1212 (entorno soportado de checkout Bookings), #520 (siete automatizaciones preinstaladas activas protegidas), #416 (compensaciones/caja sin reconciliar), #525 (concurrencia Runtime de CajaActual), #290 (claims de webhooks y Runtime), #1616 (RBAC TPV Runtime), #173 (Graph/SharePoint), #1204/#1210 (ciclo de pago/F2 nativo).

## Wix — lectura de contexto actual
- GetSiteContext del Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`: Marian Madrid continúa en **Draft**, Wix Editor clásico, Velo habilitado, EUR y Europe/Madrid.
- Apps presentes: Wix Bookings, Members Area, Payments, Stores Catalog V3 e Invoices V1.
- No se ha publicado ni desplegado. La sincronización entre GitHub y Wix Editor no está demostrada.
- Reservas: último fallo Runtime documentado `SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND`. La evidencia histórica demuestra que el DOM servido no expuso el iframe esperado; no distingue aún entre montaje, configuración del Editor, ruta/caché o sincronización. No cambiar selectores para forzar PASS.
- Checkout de Wix Bookings: la documentación oficial citada en issue #1212 indica que no se completa una compra de prueba para servicios Bookings; un método no manual puede generar cargos/comisiones. No probar checkout con pagos reales.
- TPV: CI offline PASS; Runtime autenticado/RBAC, ventas, devoluciones, arqueo X, cierre Z, conciliación y read-back siguen sin aceptación.
- Caja y ledgers: no ejecutar recuperación, cierre ni escrituras sobre CMS LIVE mientras #416 y la evidencia de tenant no se reconcilien.

## Automatizaciones y M365
- Issue #520 documenta siete automatizaciones PREINSTALLED ACTIVE con `disableStatusChange=true`. No desactivar ni eludir controles de Wix; no disparar sus triggers durante QA. Inventario y efectos históricos requieren nueva lectura si se va a preparar una campaña.
- SharePoint: ruta `Ejecuciones/YYYY/MM`, aprobación de ACL/alcance, preflight app-only desde Wix y read-back siguen pendientes. Mantener `SHAREPOINT_SYNC_CONFIG.ENABLED=false` y `EXECUTION_TRACES_SYNC_ENABLED=false`; preservar los 11 IDs documentados sin reclasificar ni borrar.

## Dictamen y gates
- **CI sobre SHA actual: PASS.**
- **Wix Draft: verificado.**
- **Runtime reservas/TPV/RBAC: NOT ACCEPTED / NOT RUN en este corte.**
- **SharePoint Graph/ACL/read-back: BLOCKED / NOT RUN.**
- **Branch protection: NOT VERIFIED.**
- **Publicación, cobros/capturas reales, notificaciones, automatizaciones, writers externos y remisiones AEAT: NO AUTORIZADOS.**
- **Veri*Factu/producción fiscal: fuera del MVP; mantener TEST_EXTERNAL y producción bloqueada.**
- **RELEASE: NO-GO.** No convertir CI verde ni una actualización documental en aceptación funcional.

## Siguiente secuencia segura
1. Resolver por evidencia de Wix Editor la causa del HTML Component `#html1`; conservar runner read-only y volver a ejecutar disponibilidad simple/dual sin submit.
2. Mantener checkout Bookings bloqueado hasta obtener vía oficial de pruebas o rediseño aprobado que conserve Bookings nativo.
3. Preparar matriz de identidades TPV y ejecutar solo pruebas de autorización/read-only; no invocar writers económicos en CMS LIVE.
4. Conciliar #416, CajaActual y compensaciones únicamente mediante lectura y trazabilidad; no cerrar caja ni reintentar writers.
5. Completar preflight SharePoint de solo lectura y aprobación explícita de destino/ACL antes de cualquier upload.
6. Revalidar CI y tenant en cada SHA; mantener el sitio en Draft y no integrar ni publicar sin autorización específica.


---

# Revalidación final de main y protección de rama — 2026-12-25 15:04 Europe/Madrid

Baseline inmediatamente anterior a esta actualización documental:
- `main` HEAD: `39ada455b2d073cf1162d8aa80b92413a9772abd`.
- PR #1828 integrada; PR abiertas en la consulta final: 0.
- CI push del SHA indicado: Documentation quality SUCCESS (run 51803999985); Backend offline quality gates SUCCESS (run 51803999986). `npm audit` y upload del informe: SUCCESS; CommonJS VeriFactu, Layer 1, Layer 2, suite offline completa, P0, Wix Cart/Transactions/TPV SDK y ESLint: SUCCESS. `Publish required commit status`: SKIPPED, el workflow y job concluyeron SUCCESS.
- **Protección de `main`: NO CONFIGURADA.** GET de `/branches/main` devuelve `protected=false`, `protection.enabled=false`, enforcement de required checks `off` y lista de checks vacía. No se modificó la protección: requiere autorización específica y decisión de gobierno.
- Hay numerosas ramas históricas en el repositorio. La conexión GitHub disponible permite leer y mover refs, pero no ofrece DELETE ref; no se han borrado ni sobrescrito ramas. Por tanto, repositorio sin PR abiertas, pero limpieza física de refs históricas pendiente.
- Wix GetSiteContext: sitio Marian Madrid continúa en Draft. No se ha desplegado ni publicado.
- RELEASE NO-GO: siguen pendientes Runtime Wix autenticado, RBAC, E2E reservas/TPV, Graph app-only preflight, destino/ACL/read-back SharePoint y aceptación. Sync SharePoint permanece deshabilitada; Veri*Factu/AEAT producción fuera del MVP.

---

# Cierre documental post-merge — 2026-12-25 15:02 Europe/Madrid

Revalidación posterior a la integración de PR #1827. Este bloque corrige el SHA de main después del merge documental.

- `main` HEAD: `dea47b49117d79c488067db24edd620918e25db5` (merge squash de PR #1827).
- PR #1827: CLOSED/MERGED; head probado `3d9543b63678ec06c7186c9f4f8b69769c11ae3b`; cambió solo `docs/STATE-NOW.md`.
- CI del head #1827: Documentation quality SUCCESS (run 51803548122); Backend offline quality gates SUCCESS (run 51803548156). Layer 1, Layer 2, suite offline completa, P0 modificados, SDK Wix y ESLint SUCCESS. `npm audit` y upload del informe SKIPPED en workflow pull_request.
- No se ha observado CI post-merge para `dea47b49117d79c488067db24edd620918e25db5`; no declararlo PASS.
- Consulta final de PRs abiertas: 0. PR #1821 cerrada supersedida; #1826 y #1827 fusionadas.
- El inventario de ramas del repositorio contiene numerosas ramas históricas y no se ha ejecutado su eliminación. La conexión GitHub disponible no expone una operación DELETE ref; no se han movido ni sobrescrito ramas ajenas.
- Sitio Wix: GetSiteContext confirma Draft; no se ha desplegado ni publicado.
- RELEASE permanece NO-GO por gates Runtime Wix/TPV/reservas, tenant/SharePoint Graph/ACL y aceptación E2E; Veri*Factu/AEAT producción permanece fuera del MVP.

---

# Estado GitHub y reconciliación de trazabilidad — 2026-12-25 15:00 Europe/Madrid

Este bloque es la revalidación más reciente de GitHub y prevalece sobre el baseline histórico del Lote C que sigue debajo. No sustituye una nueva lectura de Wix Runtime, SharePoint tenant ni aceptación E2E.

## GitHub — estado verificado
- Rama objetivo: `main`.
- Último commit integrado: `74de6f03231849ffda3c5d558aaad4c7af7c31a7` (squash de PR #1826).
- PR #1826: CLOSED/MERGED; head probado `f00fbf360f5d864b499973224aa4ade64ec8c910`; 30 archivos; 0 commits behind frente a su base `3656a5a1228029d9bdc151d53226e75e8b2523c0`.
- PR #1821: CLOSED, no merged; supersedida por #1826. No reutilizar su rama ni su snapshot documental.
- Búsqueda viva tras el cierre: 0 PR abiertas.
- Wix platform guards: SUCCESS (run 51802859030).
- Backend offline quality gates: SUCCESS (run 51802859042) sobre el SHA exacto de PR #1826. Suite offline completa, P0 modificados, verificaciones Wix Cart/Transactions/TPV SDK y ESLint: SUCCESS.
- En el workflow pull_request, `npm audit` y la carga del informe quedaron SKIPPED. No hay run push asociado al merge SHA en la consulta realizada; no declarar post-merge CI ni auditoría npm como PASS.
- No se verificó branch protection; el antecedente de API 403 sigue sin resolver.

## Cambios integrados por PR #1826
- Proyecciones SharePoint CMS y Wix nativo con allowlist y cierre seguro ante campos no mapeados/restringidos.
- Nuevo dominio de trazabilidad `TrazabilidadEjecuciones`, validación de esquema, proyección minimizada, writer/read-back e idempotencia.
- La colección de trazas se trata como append-only; la limpieza está acotada a registros sintéticos Runtime con identidad y marcador coincidentes, bajo rol gestor.
- `EXECUTION_TRACES_SYNC_ENABLED=false` y `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; los métodos de sincronización no quedan habilitados por el merge.
- No se realizaron CMS writes, Graph uploads, cambios de ACL/secretos/carpetas, despliegues Wix, pagos, notificaciones, automatizaciones ni remisiones AEAT.
- Los 11 registros históricos referidos (8 `LEGACY_UNVERIFIED` + 3 `SYNTHETIC_TEST`) se preservan; no se ejecutó reset ni borrado.

## Estado de aceptación
- Código integrado en GitHub: PASS.
- CI offline y guards de plataforma sobre el SHA de PR: PASS.
- CI post-merge sobre `74de6f03231849ffda3c5d558aaad4c7af7c31a7`: NOT VERIFIED.
- Runtime Wix autenticado, RBAC real, persistencia CMS/read-back y E2E TPV/reservas: NOT RUN / BLOCKED según los gates descritos en el baseline histórico inferior.
- SharePoint app-only preflight GET-only, destino físico `Ejecuciones/YYYY/MM`, ACL efectiva, read-back y conciliación: NOT RUN / BLOCKED. No crear carpetas ni reutilizar `QA_Annotations` sin aprobación.
- Publicación/despliegue Wix: no ejecutado.
- Veri*Factu/producción fiscal: fuera del MVP; producción fiscal continúa bloqueada.

**Decisión: RELEASE NO-GO.** El merge cierra la integración de código y elimina la PR obsoleta; no cierra los gates Runtime, tenant, SharePoint, TPV, reservas ni fiscales.

---

# Revalidación operativa — Lote C — 2026-12-25 15:45 Europe/Madrid

Este bloque es la referencia vigente de este hito y prevalece sobre snapshots anteriores. Evidencia consultada en GitHub Actions, Wix GetSiteContext y Microsoft Graph en modo lectura.

## Baseline y CI
- `main@fd48011c8d060c6d382b5d0a5287d387886523a0`; PR #1824 CLOSED/MERGED por squash.
- Push CI del merge SHA #1824: Backend offline quality gates SUCCESS (run 51801655193); Documentation quality SUCCESS (run 51801655120).
- Backend: npm ci, dependencias críticas, npm audit y upload de informe SUCCESS; compatibilidad CommonJS VeriFactu SUCCESS; Layer 1: 61 suites / 782 PASS / 0 FAIL; Layer 2: 44 suites / 416 PASS / 0 FAIL; suite offline completa SUCCESS; tests P0 específicos SUCCESS (35 + 101 PASS); Wix Cart SDK, Transactions SDK, TPV SDK y ESLint SUCCESS. El paso "Publish required commit status" quedó SKIPPED; el job y workflow global concluyeron SUCCESS.
- PR abierta: #1821, Draft. Head `08d1482801b6cd500227960d832608cd52425dc9`; comparación viva con main: 75 ahead / 3 behind, 31 archivos (+1.960/-627). CI 3/3 SUCCESS disponible corresponde a ese head, no a una rama reconciliada sobre el main actual.
- Issue #210 sigue abierta. No se pudo verificar/configurar branch protection mediante la conexión disponible; no afirmar que los checks bloquean merges.

## Wix
- GetSiteContext actual: Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`, estado Draft, Wix Editor clásico, Velo enabled, moneda EUR y zona Europe/Madrid.
- No se publicó ni desplegó. La sincronización del código Git con el Editor Wix no está demostrada.
- Reservas: último fallo conocido `SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND`; F1/F2 Runtime no aceptadas.
- TPV: Runtime/RBAC, pagos, devoluciones, arqueo X, cierre Z, conciliación y read-back siguen NOT RUN.

## SharePoint — preflight delegado GET-only
- Sitio Graph: `MarianMadridCumplimiento`; biblioteca `MarianMadrid_RegistroFiscal`.
- Lectura actual de `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos`: aparecen `2026`, `2027` y `QA_Annotations`; no aparece `Ejecuciones`. La ruta de entrega configurada `08_Documentos/Ejecuciones/YYYY/MM` sigue sin existir. No se creó ninguna carpeta ni se reutilizó QA_Annotations.
- ACL actual de `08_Documentos`: grupo Propietarios owner; grupo Integrantes read; cuentas Admin Marian Madrid y Marian Madrid write. El acceso read de Integrantes es amplio y sigue pendiente de aprobación por finalidad. No se ha demostrado ACL efectiva por usuario ni permiso app-only.
- No se ejecutó el WebMethod Wix `runSharePointAppOnlyPreflight`, no hubo upload, read-back Graph ni avance de cursores. Se preserva `SHAREPOINT_SYNC_CONFIG.ENABLED=false` y `EXECUTION_TRACES_SYNC_ENABLED=false`.
- Mantener preservados y sin reclasificar los 11 IDs documentados: 8 `LEGACY_UNVERIFIED` y 3 `SYNTHETIC_TEST`.

## Decisión y criterios
- PASS de lote C: auditoría de baseline, PR #1824 integrada, CI post-merge exacto SUCCESS, Wix Draft revalidado y preflight físico/ACL SharePoint GET-only.
- BLOCKED: reconciliación técnica de #1821 sobre main y CI del SHA final; aprobación de destino/ACL SharePoint; app-only preflight Wix; Runtime STAFF/OWNER/Admin/Member; read-back de trazas.
- FAIL histórico no resuelto: montaje HTML de reservas simple.
- NOT RUN: pruebas Runtime de TPV y reservas; no extrapolar CI offline.
- **RELEASE NO-GO.** No activar sync, Graph upload, cron, writers, pagos/capturas reales, notificaciones, automatizaciones, jobs, despliegue Wix ni producción AEAT.

## Próxima acción
Reconciliar #1821 con main, revisar el diff completo y repetir CI sobre el SHA final. No fusionar ni activar hasta resolver privacidad/ACL, preservar los 11 IDs y completar los gates Runtime y Graph app-only.
## Reconciliación posterior al merge #1822 — 2026-12-25 14:28 UTC

Este corte posterior prevalece sobre snapshots anteriores de este documento.

- HEAD de integración documental: `bf2f445ef401888b9bd155f00375bc8634ea0316` (merge squash de #1822).
- PR #1822: CLOSED/MERGED; CI de su SHA exacto `4117e12947b7f58ec103bc261a254684e2142e83`: Documentation quality SUCCESS y Backend offline quality gates SUCCESS. El gate backend ejecutó Layer 1, Layer 2, suite completa, P0 tests, contratos Wix cart/transactions/TPV y ESLint, todos SUCCESS. npm audit y upload del informe fueron SKIPPED: no se consideran PASS.
- PR abiertas: únicamente #1821, Draft, SharePoint/trazabilidad. #1810 y #1782 cerradas sin merge como supersedidas; #1822 integrada.
- Push workflow del merge commit #1822: pendiente de conclusión en la última lectura; no atribuirle PASS hasta consultar el resultado.
- #1821 conserva bloqueos no fiscales: ruta SharePoint Ejecuciones ausente, ACL/alcance del grupo Integrantes pendiente de aprobación, app-only preflight y read-back Wix/Graph no ejecutados, y 11 IDs que deben preservarse/clasificarse.
- Reservas: último fallo conocido `SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND`; F1/F2 sin aceptación Runtime. TPV: Runtime/RBAC, pagos, devoluciones, X/Z y conciliación sin aceptación Runtime.
- Issue #210 sigue abierta; branch protection/required checks NOT VERIFIED (lectura API 403).
- Wix Draft debe mantenerse; no publicar, desplegar, activar pagos/cobros, writers, automatizaciones, notificaciones ni procesos fiscales.
- Fiscal: Veri*Factu fuera del MVP; producción AEAT permanece bloqueada.

**Dictamen:** lote documental #B integrado; release global permanece NO-GO por defectos y gates operativos no fiscales, además del bloqueo fiscal separado.

---

## Corte de auditoría vigente — 2026-12-25 14:34 Europe/Madrid

Este bloque supersede los estados dinámicos anteriores de este documento. Baseline GitHub revalidado en vivo; Runtime/tenant solo se declaran donde existe evidencia.

### GitHub / métricas
- `main@d9d1fefca23dc6f980777685799a412ce74e6e77` (commit documental #1820).
- Documentos rectores presentes: AGENTE.md, README.md, docs/INDEX.md, docs/AI-CONTEXT.md, docs/STATE-NOW.md y docs/AGENT-EXECUTION-ALGORITHM.md.
- PR abiertas verificadas: 2. #1821 (integración SharePoint/trazabilidad, Draft) y #1822 (auditoría documental, abierta). #1810 y #1782 están cerradas sin merge como supersedidas por #1821; #1814/#1817 también cerradas sin merge; #1818 integrada.
- Issues abiertas: 29; 9 títulos contienen P0 o P0/P1.
- #1821 head `08d1482801b6cd500227960d832608cd52425dc9`, base main, 75 commits ahead / 0 behind; 31 archivos, +1.960 / -627.
- CI del head #1821: Backend offline SUCCESS (run 51792412362; 189 suites / 1.584 PASS / 0 FAIL; Layer 1: 61/782 PASS; Layer 2: 44/418 PASS); Wix platform guards SUCCESS (51792412446); Documentation quality SUCCESS (51792412364). npm audit está SKIPPED en pull_request.
- Issue #210 sigue abierta. La lectura de branch protection devolvió 403; protección/required checks NOT VERIFIED, no asumir que CI bloquea merge.

### #1821 — decisión y bloqueos
- Mantener Draft. Reemplaza #1810/#1782 como rama única de integración; no fusionar las ramas supersedidas.
- Código revisado: colección TrazabilidadEjecuciones, validación e idempotencia/read-back fuerte; WebMethods con guards backend STAFF/manager; proyección CMS por allowlist, exclusión de campos restringidos y fail-closed antes de upload/cursor advance.
- `SHAREPOINT_SYNC_CONFIG.ENABLED=false` y `EXECUTION_TRACES_SYNC_ENABLED=false`; no se habilitaron writers.
- SharePoint: ruta física `08_Documentos/Ejecuciones/YYYY/MM` no existe; grupo Integrantes tiene lectura amplia pendiente de aprobación; no se ejecutó app-only preflight Wix ni Graph read-back.
- Preservar/clasificar 11 IDs existentes: 8 LEGACY_UNVERIFIED + 3 SYNTHETIC_TEST. No resetear ni borrar.
- Runtime Wix autenticado, roles, read-back y Graph siguen NOT RUN/BLOCKED.

### Wix, reservas y TPV
- Wix Draft según GetSiteContext registrado en PR #1818. Los workflows públicos Draft-aware omiten crawling y registran SKIPPED_SITE_DRAFT; eso no prueba indisponibilidad HTTP ni funcionamiento.
- Reservas: último fallo conocido `SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND`; QA-011 dual no alcanzado. No existe PASS Runtime posterior en esta revisión.
- TPV Runtime/RBAC, pagos, devoluciones, movimientos, arqueo X, cierre Z, conciliación y hardware: NOT RUN.
- Última lectura tenant consistente del 25-12 (no revalidada en esta pasada): CajaActual 0; MovimientosCaja 1 evidencia QA no proyectada; TransaccionesTPV 8 simuladas; HistoricoCierresZ 0; ControlOperativo 63.
- Veri*Factu fuera del MVP; producción fiscal y remisiones AEAT bloqueadas.

### Decisión
**RELEASE NO-GO.** No publicar, activar pagos/capturas, notificaciones, automatizaciones, jobs, Graph upload, sync, writers externos, permisos/ACL ni AEAT. El 100% de workflows CI de #1821 no es porcentaje de release.

Checklist, métricas y autoevaluación completos: [auditoría profunda y checklist de despliegue](audits/2026-12-25-deep-audit-deployment-checklist.md).

---

# Estado vigente del proyecto — corte 2026-12-25, tras merge #1807

> Este documento sustituye los snapshots acumulados anteriores. Es una fotografía verificable del repositorio y de las evidencias disponibles en el corte indicado. Antes de ejecutar cualquier tarea, revalidar HEAD, PR, checks, issues y sistemas externos. No interpretar snapshots de tenant como lecturas actuales.


## Revalidación operativa — 2026-12-25, tras merge #1819 y revisión de PR abiertas

Esta sección supersede estados dinámicos anteriores de main, PR abiertas, CI y publicación. El HEAD actual de main se revalidó en GitHub como d9d1fefca23dc6f980777685799a412ce74e6e77; las PR abiertas se reconsultaron y son #1821 y #1822.

### Plataforma y rama principal
- `main` observado: `f8b3af16a88ba9520e56dbf3df1197dcd34ae5cb` (merge documental #1819 posterior a #1818).
- Wix `GetSiteContext` registrado en la revalidación previa: **Draft**, Wix Editor clásico, Velo habilitado. No se ha publicado ni modificado el sitio en esta revisión.
- Workflows de smoke público y Bookings son manuales y Draft-aware; Bookings ya no se ejecuta en cada push a main. `SKIPPED_SITE_DRAFT` representa omisión intencional, no PASS de Runtime.
- `wix-preview-readonly-battery.yml` conserva TPV Editor `external_preview` autenticado/read-only y omite Bookings público en Draft. No se ha despachado desde esta revisión.

### Pull requests abiertas — auditoría 2026-12-25
En la revalidación posterior quedan abiertas dos PR: #1821 (Draft) y #1822 (documentación, no Draft). #1810 y #1782 están cerradas sin merge como supersedidas.

- [#1810 SharePoint](https://github.com/nachoortegazgz/marianmadridz/pull/1810): head `92244340ecd49318a1f71e84af697860bcb88d89`; comparación con main: 89 commits ahead / 3 behind; merge-base `ab9c0bf4cbb125b5e1743b1b5703c635dff577d0`. Backend offline quality SUCCESS run `51777496145`; platform guards SUCCESS run `51777496166`. No equivalen a CI sobre una integración actualizada. Bloqueo: allowlist contiene campos personales/fiscales (NIF, nombres legales, domicilio, firmas, IDs, IP y pairToken); las exclusiones son parciales y el payload de `HistoricoCierresZ` incluye snapshot/subestructuras fiscales. Falta mapping por finalidad, ACL/retención aprobados y pruebas negativas exhaustivas. La rama también importa `qaE2eAnnotationsConfig`, incompatible sin reconciliación con la sustitución realizada por #1782. `SHAREPOINT_SYNC_CONFIG.ENABLED` permanece false; no Graph upload/read-back ni cron.
- [#1782 Trazabilidad E2E](https://github.com/nachoortegazgz/marianmadridz/pull/1782): head `e7f82cf30645adbbe87b298c7c7e5a0dbaf3de1e`; comparación con main: 54 commits ahead / 3 behind; merge-base `ab9c0bf4cbb125b5e1743b1b5703c635dff577d0`. Backend offline quality SUCCESS run `51777445658`; platform guards SUCCESS run `51777445667`. La PR modifica widget TPV, bridge, controlador, WebMethods, DAL, política de borrado y rutas/proyección SharePoint. El código aplica guards de STAFF/manager, scope sintético exacto y read-back de borrado, pero falta demostrar WebMethods y permisos con identidades reales Wix Runtime; preservar los 11 IDs actuales (8 LEGACY_UNVERIFIED + 3 SYNTHETIC_TEST); y preflight Graph de ruta/ACL. También requiere reconciliar la dependencia `qaE2eAnnotationsConfig` de #1810 con `executionTracesConfig`.
- Ambas ramas divergen del main actual y sus checks disponibles son anteriores a integrar los 3 commits de main. No fusionar por `mergeable=true` ni por CI offline aislado. Se convirtieron a Draft y sus cuerpos se sustituyeron por criterios concretos de reapertura.

### Estado TPV / seguridad
- **TPV RELEASE: NO-GO.** No se ejecutaron SESSION_OPEN, ventas/cobros, devoluciones, movimientos, arqueo X, cierre Z, pruebas autenticadas Runtime, escrituras CMS, reset/borrados, Graph upload, notificaciones, automatizaciones, jobs ni AEAT.
- No se ha ejecutado Wix Editor Preview ni E2E autenticado. La batería Preview requiere dispatch manual y credencial QA válida.
- No se ha habilitado hardware. No se ha publicado Wix. Writers fiscales y comunicaciones AEAT permanecen desactivados.
- Los gates de Runtime/tenant no se sustituyen por pruebas offline. No escribir directamente a CMS para simular operaciones canónicas.

### Siguiente secuencia autorizada
1. Resolver el diseño de datos SharePoint con allowlist operacional minimizada y contrato por finalidad/ACL/retención; separar cualquier payload fiscal/laboral nominal hasta aprobación expresa.
2. Coordinar #1810/#1782 en una rama de integración única para evitar imports/configuración incompatibles; conservar colección e histórico sin pérdida.
3. Ejecutar validaciones Runtime de trazabilidad y autorización solo cuando haya mecanismo de identidad Wix y ventana de prueba controlada; verificar read-back de 11 IDs y Graph preflight read-only.
4. Actualizar CI sobre SHA final y reabrir las PR solo cuando los gates previos estén demostrados.
5. Mantener Draft y TPV RELEASE NO-GO hasta aceptación.

## Revalidación actual — 2026-12-25, tras merge #1812

Esta sección supersede cualquier estado dinámico anterior de SHA, checks, PR abiertas, publicación Wix, Runtime y TPV. Los snapshots previos se conservan como histórico.

### GitHub / CI
- Repositorio: `nachoortegazgz/marianmadridz`; `main@146c2bd13e580a1ae132d09f69c5bbeb434a3a13` (merge de PR #1812: accesibilidad de diálogo TPV).
- PR #1812 está integrada. La corrección incorpora nombre/descripción accesibles, foco inicial, confinamiento Tab/Shift+Tab, Escape y restauración del foco; el Escape queda bloqueado mientras la confirmación está ocupada.
- Checks del SHA exacto de main: Backend offline quality gates **SUCCESS**, run [51762182592](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51762182592): **187 suites / 1.560 tests PASS / 0 FAIL**, Layer 1, Layer 2, contratos Wix SDK TPV y ESLint SUCCESS. Wix platform guards **SUCCESS**, run [51762182590](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51762182590).
- Wix Published Site Test-Site Route — read-only **FAILURE**, run [51762182600](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51762182600). QA-010 falla `SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND`: HTTP 200, hosts HTML `#html1/#html2/#htmlWidgetCustomService=0`, `iframeElementCount=0`; no se intentó reservar ni hubo escrituras. QA-011 dual **NOT REACHED**. Este fallo corresponde a Bookings, no constituye una prueba de TPV.
- PR abiertas observadas: [#1810](https://github.com/nachoortegazgz/marianmadridz/pull/1810) (SharePoint, Draft) y [#1782](https://github.com/nachoortegazgz/marianmadridz/pull/1782) (execution traces, Draft). #1782 está divergida respecto a main (53 commits ahead / 6 behind en la comparación observada); no integrar sin reconciliar base, diff y CI del SHA final.
- No se ha modificado la protección de `main`, secretos, permisos ni configuración del sitio en este lote.

### Wix / Runtime
- Lectura directa más reciente de GetSiteContext del Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`: **Draft**, Wix Editor clásico, Velo habilitado. Esta lectura prevalece sobre snapshots anteriores que indicaban Published; no se ha intentado publicar.
- El propietario informa el 2026-12-25 que ha actualizado manualmente el código del componente TPV en Wix Editor. Se registra como cambio manual comunicado, no como read-back verificado: no se dispone del HTML efectivo guardado, hash/versionado del componente ni evidencia de Preview que lo vincule a `#htmlTPV.txt` en `main@146c2bd13e580a1ae132d09f69c5bbeb434a3a13`. La lectura GetSiteContext de esta sesión devuelve **Draft**, Editor clásico y Velo activo. No se ha ejecutado un test E2E TPV autenticado en Runtime en este lote.
- CMS propio es LIVE compartido; `?rc=test-site` no aísla escrituras de CMS ni efectos de Wix Apps. El propietario autorizó el 2026-12-25 una ventana QA controlada con datos sintéticos, cliente de prueba seguro y pagos simulados, al confirmar que el sitio no tiene actividad comercial real. La autorización no habilita cobros reales, notificaciones, automatizaciones, AEAT ni escritores externos.

### TPV — lectura tenant LIVE del 2026-12-25
Consultas Wix Data API REST, `consistentRead=true`, solo lectura:
- `CajaActual`: **0 registros**. No existe aún el singleton canónico de caja.
- `MovimientosCaja`: **1 registro** inequívocamente QA/sintético (`recordNature=qa-evidence`, `environment=synthetic`, `recordSource=qa`, `projectionStatus=not-projected`, `estadoEnvioAEAT=aislado-no-enviado`). No es un movimiento comercial y no se ha proyectado.
- `TransaccionesTPV`: **8 registros**, todos `status=simulated`, `sourceType=qa`, `recordNature=qa-evidence`, asociados al mismo `testRunId/sessionId=TPV-1797976047595`. No equivalen a ventas confirmadas.
- `HistoricoCierresZ`: **0 registros**.
- `ControlOperativo`: **63 registros** leídos de forma paginada; no se encontraron controles/locks `TPV_SESSION_LOCK`, `TPV_REFUND_LOCK` o `TPV_PHYSICAL_LEDGER_LOCK`.
- El código vigente mantiene `initializeTpvCaja()` como bootstrap de singleton cerrado y a cero; no representa ni registra efectivo. `abrirSesionCaja` requiere declaración explícita de fondo inicial. La UI pre-rellena **300,00 EUR editable** solo para `INITIAL_DECLARATION` (PR #1721 integrada); el fondo no se escribe hasta una apertura explícita autorizada.
- El lock fiscal compartido, fencing/TTL y read-back de CajaActual están implementados en código y cubiertos offline. La concurrencia real, read-back y recuperación Wix Runtime siguen pendientes (issue [#525](https://github.com/nachoortegazgz/marianmadridz/issues/525)).
- La autorización MEMBER/USER server-side está en main y sus 10 pruebas offline pasan en el CI exacto. `docs/PROJECT-CANON.md` registra que el propietario confirmó el UUID STAFF `a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc` el 2026-12-24 y que `STAFF MIEMBROS ROL` es título descriptivo; el backend autoriza STAFF por ID, no por título. Sigue pendiente la lectura independiente de la asignación efectiva en tenant y la prueba Runtime de MEMBER STAFF, MEMBER PROPIETARIO, MEMBER sin rol, USER colaborador y visitante; no cambiar el guard por una comparación de títulos (issue [#1616](https://github.com/nachoortegazgz/marianmadridz/issues/1616)).
- El estado del tenant no permite aceptar apertura, venta, movimiento, devolución ni cierre Z: no hay singleton ni histórico Z. No inicializar CajaActual manualmente ni invocar SESSION_OPEN en LIVE compartido.
- Relectura Wix CMS LIVE tras la autorización (25-12-2026): CajaActual 0; MovimientosCaja 1 evidencia QA sintética no proyectada; TransaccionesTPV 8 evidencias `simulated` del mismo testRun; HistoricoCierresZ 0; ControlOperativo 63. La lectura no detecta locks TPV activos. No se hicieron escrituras.
- La herramienta Wix disponible permite consultar CMS REST, pero no invocar desde esta sesión los WebMethods Velo de TPV con una identidad Wix autenticada. No se ejecutaron SESSION_OPEN, SALE_REGISTER/SALE_COLLECT_PAYMENT, REFUND, CASH_MOVEMENT, TICKET_X ni TICKET_Z; no sustituirlos por escrituras directas a CMS, que eludirían guards, locks, idempotencia y read-back.
- Brechas de alcance: la UI permite pagos parciales secuenciales (un parcial por operación), no varios medios en un único envío; devoluciones TPV solo para ventas originalmente pagadas con un único pago EFECTIVO; `TPV_RUNTIME_POLICY.HARDWARE_ENABLED=false` y no hay integración de cajón/periférico validada. El widget muestra `authenticatedOperatorId` y nombre cuando el backend los resuelve, pero falta verificación Runtime de login/roles. Accesibilidad modal de #1812 está cubierta por CI offline, no por una prueba de lector/teclado sobre el widget montado en Wix.

### Decisión de release y siguiente lote
- **RELEASE TPV: NO-GO.** No habilitar cobros/capturas reales, notificaciones, automatizaciones, jobs, writers fiscales/contables ni remisiones AEAT.
- P0: obtener aislamiento de escritura demostrado o ventana QA controlada; validar identidades STAFF/PROPIETARIO/no autorizado en Wix Runtime; ejecutar apertura con fondo declarado y read-back; validar ventas y pagos secuenciales; devoluciones en efectivo; movimientos; Ticket X; segundo recuento y Cierre Z; histórico de solo lectura y conciliación.
- Probar concurrencia, idempotencia, timeout incierto, lock expirado, liberación y recuperación mediante los WebMethods canónicos, nunca escribiendo directamente en CMS.
- Mantener `HistoricoCierresZ` como histórico de solo lectura y `tpvCierres.web.js` como único responsable del cierre Z.
- La corrección de accesibilidad #1812 está integrada y CI verde, pero requiere comprobación de teclado/lector de pantalla en el widget servido por Wix.
- No cerrar #525 ni declarar TPV desplegable hasta obtener evidencia Runtime sobre el SHA efectivamente sincronizado, persistencia, lectura posterior, concurrencia y conciliación.

## 1. Baseline GitHub y CI

- Repositorio: `nachoortegazgz/marianmadridz`; rama principal: `main`.
- HEAD de main observado: `b896228ab3098c4e6dafb923d7604d5db16effa8` (merge #1808; incorpora el snapshot reconciliado tras #1805 y #1807).
- HEAD funcional de referencia previo: `7d4ae228673f39851751e24cbdb775de96be02fb`. Los merges #1805/#1807 son documentales; no prueban cambios funcionales Wix.
- CI de referencia de `main@818630040240493dc2ce79f8a86f248d501a35ed` (head anterior al merge documental #1808):
  - Backend offline quality gates: **SUCCESS**, run [51757420049](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51757420049); Layer 1, Layer 2, suite offline completa, P0, SDK y ESLint SUCCESS.
  - Documentation quality: **SUCCESS**, run [51757420015](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51757420015).
  - Wix Published Site Test-Site Route — read-only availability: **FAILURE**, run [51757419968](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51757419968). QA-010 falla con `SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND`: HTTP 200, hosts `#html1/#html2/#htmlWidgetCustomService` = 0 e `iframeElementCount=0`; QA-011 dual NOT REACHED. No se intentó reservar ni se invocaron escrituras de negocio.
- Los gates offline/documentales están verdes; la validación Runtime read-only más reciente sigue pendiente. El fallo anterior del run [51737859029](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51737859029) queda supersedido como evidencia más reciente por el run 51757419968; ambos reproducen el mismo código de error.
- GitHub API indicó `protected=false` para `main` en la revalidación de las 08:20 CET. Riesgo de gobierno; issue [#210](https://github.com/nachoortegazgz/marianmadridz/issues/210) sigue abierta. No se modificó protección de rama.


## Baselines históricos y topología de datos — no confundir con estado actual

**Baseline funcional previo a barreras de seguridad verificado:** `b4c6b495c49b4bcf462686b06608d0c91e8d7220` (referencia histórica de funcionalidad, no SHA actual ni evidencia Runtime). La topología confirmada es la misma colección física `MovimientosCaja`. No hay dos colecciones físicas ni una caja unificada. Sandbox/Live no se deben inferir a partir del nombre de la colección: comprobar el data plane real.

Release comercial permanece **NO-GO**. La publicación del sitio no implica aceptación comercial ni autorización para cobros reales, escritores fiscales, sincronización externa o automatizaciones.

## 2. Estado Wix publicado y Runtime

- Wix Site ID: `188bed94-177c-4bc9-a9f0-35080d874f3e`.
- Lectura Wix registrada en [REALITY.md](../REALITY.md): sitio **Published**, Editor clásico, Velo activo; URL primaria [marianmadrid.es](https://www.marianmadrid.es/), 9 páginas estáticas y 2 dinámicas publicadas.
- La publicación del sitio está verificada; la sincronización del SHA Git con el código cargado en Wix Editor **NO está verificada**.
- Último run read-only de main: [51757419968](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51757419968). La ruta simple responde HTTP 200, pero QA-010 falla con `SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND`: hosts `#html1`, `#html2`, `#htmlWidgetCustomService` = 0; `iframeElementCount=0`; selectores internos del calendario = 0. QA-011 dual **NOT REACHED**. No hubo intento de reserva, requests de creación ni escrituras de negocio.
- Causa raíz exacta **no aislada**. No cambiar selectores para forzar PASS. La investigación debe comparar el host `#html1`, el contenido de `#html1.txt`, la configuración del Editor y el componente efectivamente servido/publicado.
- El workflow read-only no acredita por sí mismo el estado de workflows escritores ni la contención de efectos externos. No ejecutar workflows de escritura como alternativa.

## 3. Entorno y seguridad de pruebas

- Destino solicitado para comprobaciones: `https://www.marianmadrid.es/?rc=test-site`.
- CMS propio: solo LIVE; las colecciones se comparten con Published. `rc=test-site` **no es sandbox de escritura**.
- El propietario declaró Payments en TEST/simulado; no equivale a una verificación independiente del proveedor ni autoriza capturas/cobros reales.
- No hacer escrituras CMS, reservas, pagos, notificaciones, automatizaciones, jobs, writers externos, uploads Graph ni remisiones AEAT sin entorno aislado/contención demostrada, gates, autorización específica, trazabilidad, read-back y conciliación.
- No se ha realizado una nueva lectura autenticada de Wix CMS, Bookings, Members, Payments, Render o SharePoint en este corte. Los valores citados a continuación son snapshots fechados, no estado actual.

## 4. Reservas F1/F2

- Contrato de negocio: F1 es visible, comercializable y pagada por el flujo aprobado; F2 es auxiliar, no reservable por clientes, creada por backend tras F1, mismo recurso e inicio `F1.end + exposiciónDuracion`. No sustituir por Bookings multi-service.
- La página Calendario de reservas 2 referencia `#html1`; el repositorio contiene `#html1.txt` con los selectores esperados. La configuración/montaje real en Wix Editor no está acreditada.
- Disponibilidad simple/dual Runtime no aceptada. No se ha demostrado ciclo F1/F2, cancelación, reprogramación ni read-back en entorno aislado.
- Issues relacionadas: [#1792](https://github.com/nachoortegazgz/marianmadridz/issues/1792), [#523](https://github.com/nachoortegazgz/marianmadridz/issues/523), [#1204](https://github.com/nachoortegazgz/marianmadridz/issues/1204), [#1210](https://github.com/nachoortegazgz/marianmadridz/issues/1210), [#1212](https://github.com/nachoortegazgz/marianmadridz/issues/1212).

## 5. TPV, caja y conciliación

- MVP requerido: efectivo, tarjeta externa, Bizum, pagos mixtos secuenciales, devoluciones en efectivo, movimientos, arqueo X, cierre Z e histórico. Fondo de referencia de apertura: **300 EUR**.
- Roles: `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`; autorización en backend mediante el guard canónico. No añadir guards paralelos ni confiar en la visibilidad de página.
- Los WebMethods TPV usan `Permissions.Anyone` como transporte y guards backend para STAFF/manager; no describirlo como gating nativo SiteMember. La prueba Runtime Member/no-Member y la validación efectiva de roles siguen pendientes.
- `tpvCierres.web.js` es el único responsable de cierre Z; `HistoricoCierresZ` es histórico de solo lectura. En discrepancia de arqueo prevalece el segundo recuento. Movimientos contabilizados y cierres finalizados son append-only.
- Snapshot Wix read-only de 2026-12-24 (no reconsultado): `CajaActual=0`; `MovimientosCaja=1` (25 EUR sintético, `not-projected`); `TransaccionesTPV=8` simuladas; `HistoricoCierresZ=0`.
- Existen anomalías históricas pendientes de clasificación individual: 19 reservas nativas CANCELED/PAID sin proyección CitasF2; pedido POS #10018 por 204,50 EUR, PAID/APPROVED, Cash, sin fila correspondiente en TransaccionesTPV. No borrar, migrar, reembolsar, reproyectar ni crear asientos por heurística.
- Snapshot de webhooks: 2 claims `FAILED_RETRYABLE` (`BOOKING_CREATED` y `BOOKING_CANCELED`), attempts=1/version=2. No replayar sin logs correlacionados y análisis de efectos parciales.
- Issues relevantes: [#525](https://github.com/nachoortegazgz/marianmadridz/issues/525), [#416](https://github.com/nachoortegazgz/marianmadridz/issues/416), [#1616](https://github.com/nachoortegazgz/marianmadridz/issues/1616), [#290](https://github.com/nachoortegazgz/marianmadridz/issues/290), [#972](https://github.com/nachoortegazgz/marianmadridz/issues/972).

## 6. Trazabilidad QA / CMS

- En `main`, la transición a `TrazabilidadEjecuciones` sigue sin integrarse; está propuesta en PR #1782.
- Snapshot tenant anterior: `QAE2ESimulaciones` devolvió 404; `TrazabilidadEjecuciones` devolvió 11 registros (8 `LEGACY_UNVERIFIED`, 3 `SYNTHETIC_TEST`). No es lectura actual y no autoriza mutaciones.
- PR [#1782](https://github.com/nachoortegazgz/marianmadridz/pull/1782) permanece OPEN / DRAFT; head `09d40af35c5a0895132abf87e8ffed1c97c6b0e6`, 26 archivos (629 adiciones / 544 eliminaciones originales, más correcciones de validación). Modifica TPV UI/runner, DAL/policies, SharePoint y trazabilidad. Wix platform guards y Backend offline quality gates SUCCESS en runs [51759311140](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51759311140) y [51759311154](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51759311154); no existe evidencia Runtime del WebMethod ni read-back real. No integrar hasta revisar compatibilidad completa y completar prueba Runtime autorizada sin escrituras de negocio ni efectos externos.

## 7. Fiscalidad y Microsoft 365

- Veri*Factu/producción fiscal fuera del MVP. Mantener `TEST_EXTERNAL`; comunicaciones externas y escrituras fiscales deshabilitadas; producción no aprobada.
- Issue [#1792](https://github.com/nachoortegazgz/marianmadridz/issues/1792) mantiene decisiones pendientes: procedencia/naturaleza de factura original F2, motivo legal R1–R5, modalidad S/I y conciliación acumulada de devoluciones. No cambiar XSD, QR ni código oficial AEAT.
- SharePoint/Graph: sincronización deshabilitada; ACL, upload y read-back Graph no ejecutados en este corte. Wix/Graph es writer operativo aprobado por contrato; Power Automate se limita a alertas/conciliación. No activar writers/jobs.
- Issues relevantes: [#173](https://github.com/nachoortegazgz/marianmadridz/issues/173), [#223](https://github.com/nachoortegazgz/marianmadridz/issues/223), [#415](https://github.com/nachoortegazgz/marianmadridz/issues/415), [#441](https://github.com/nachoortegazgz/marianmadridz/issues/441).

## 8. Pull requests y merges verificados

| PR | Estado observado | Evidencia y decisión |
|---|---|---|
| [#1805](https://github.com/nachoortegazgz/marianmadridz/pull/1805) | MERGED | Consolidación documental; integrada antes de #1807. |
| [#1807](https://github.com/nachoortegazgz/marianmadridz/pull/1807) | MERGED | Guía de prompting; merge commit `818630040240493dc2ce79f8a86f248d501a35ed`. |
| [#1808](https://github.com/nachoortegazgz/marianmadridz/pull/1808) | MERGED | Reconciliación de `STATE-NOW.md`; merge commit `b896228ab3098c4e6dafb923d7604d5db16effa8`. |
| [#1809](https://github.com/nachoortegazgz/marianmadridz/pull/1809) | OPEN en este corte | Actualización del snapshot tras #1808 y revisión de #1782; este documento registra su contenido. |
| [#1799](https://github.com/nachoortegazgz/marianmadridz/pull/1799) | CLOSED / SUPERSEDED | Protocolo autocorrector incorporado en #1805. |
| [#1806](https://github.com/nachoortegazgz/marianmadridz/pull/1806) | CLOSED / SUPERSEDED | Contenido recreado y fusionado en #1807. |
| [#1782](https://github.com/nachoortegazgz/marianmadridz/pull/1782) | OPEN / DRAFT | PR funcional pendiente. Requiere validación Runtime/read-back; no fusionar todavía. |

La autorización de revisión y fusión se aplicó a las PR documentales con checks completos. No se ha desplegado Wix ni se han ejecutado escrituras de negocio o efectos externos.

## 9. Backlog prioritario derivado de evidencia

1. **P0 — Bookings:** inspeccionar Wix Editor y componente HTML `#html1`; comparar artefacto versionado/servido; corregir causa raíz y repetir el runner read-only simple/dual. No enviar reservas.
2. **P0 — Integridad financiera:** clasificar cada reserva CANCELED/PAID, pedido POS #10018 y claims fallidos con fuentes autoritativas; preservar datos y no ejecutar compensaciones/replays.
3. **P0 — Caja y autorización:** resolver serialización/CAS de CajaActual y probar guards por identidad en entorno aislado; no inicializar ni escribir LIVE durante esta fase.
4. **P0 — Fiscal:** cerrar decisiones y pruebas de issue #1792 manteniendo los writers y comunicaciones desactivados.
5. **P1 — Entorno de prueba:** conseguir entorno Wix realmente no productivo y contención de automatizaciones/notificaciones antes de cualquier E2E con escrituras.
6. **P1 — Trazabilidad:** completar revisión de PR #1782, resolver compatibilidad de consumidores y demostrar WebMethod/read-back en Runtime autorizado antes de retirar Draft o integrar.
7. **P1 — M365:** validar ACL, ruta y read-back Graph con aprobación específica; mantener sync OFF.
8. **P1 — Gobierno GitHub:** resolver issue #210 y establecer protección/checks obligatorios de main mediante autorización del propietario.

## 10. Criterio de release

**RELEASE: NO-GO.** El sitio está publicado y los gates offline/documentales pasan, pero el runtime read-only de reservas falla y no hay aceptación E2E de reservas, TPV/caja, conciliación financiera, roles Runtime, AEAT producción ni SharePoint Graph. No confundir publicación técnica con aceptación del producto.

## 11. Regla de actualización

Actualizar este documento solo tras revalidar fuente y SHA. Registrar para cada afirmación: sistema propietario, fecha/hora, referencia exacta, entorno y nivel de evidencia. Mover snapshots antiguos a histórico o conservarlos en Git; nunca apilar addenda contradictorios. Las lecturas antiguas de tenant deben conservar su fecha y no presentarse como estado actual.

---

# TPV — actualización de continuidad y siguiente fase — 2026-12-26

Esta actualización documenta el avance del lote TPV en PR #1831 y separa los resultados CI de la aceptación Wix Runtime. No sustituye una lectura nueva del tenant ni autoriza escrituras.

## Repositorio y cambios TPV
- Baseline de `main`: `858fc13ec391362269283a303823150c316af547` (consulta GitHub de 2026-12-26).
- PR #1831: `refactor(tpv): align authorization contract and module map`; rama `refactor/tpv-contract-clarity-20261226`; head auditado `a270ab2a42527ec3efe51be835653a4b82a337fd` antes de este addendum.
- Cambios de PR: corrección de comentarios contractuales en `src/backend/security.js` y mapa de responsabilidades/autoridad en `src/backend/tpv/README.md`. No altera lógica, roles, permisos, CMS ni configuración Wix.
- CI de PR #1831 en el SHA anterior al addendum: Wix platform guards SUCCESS; Documentation quality SUCCESS; Backend offline quality gates SUCCESS. El SHA final tras este addendum requiere sus propios checks; no hereda automáticamente el PASS.

## TPV — estado por nivel de evidencia
- [Verificado en código] El TPV v3 separa orquestación de ventas, persistencia/ledger, sesión y proyección de caja, cierre X/Z, devoluciones y adaptador de comercio Wix. `tpvCierres.web.js` conserva la responsabilidad única del cierre Z; `HistoricoCierresZ` es histórico, no writer.
- [Verificado en código] La autorización se aplica en backend; los WebMethods `Permissions.Anyone` son transporte, no permiso de negocio. La resolución de roles debe comprobarse en Runtime con identidades reales.
- [Ejecutado en CI] Los tres workflows de PR #1831 finalizaron SUCCESS en `a270ab2a42527ec3efe51be835653a4b82a337fd`. Esto valida el código/documentación de ese SHA, no la versión instalada en Wix.
- [Wix Runtime] Autenticación por rol, concurrencia de dos escritores, persistencia/read-back, venta, devolución, arqueo X y cierre Z: NOT ACCEPTED / NOT RUN en este corte.
- [Tenant] La última evidencia detallada de #416/#525 citada en issues es del 2026-12-24 y no debe presentarse como lectura actual. Ese corte observó `CajaActual=0`, `HistoricoCierresZ=0`, un movimiento QA sin proyectar y ocho transacciones simuladas; no se ejecutó writer.

## Bloqueos abiertos y decisión segura
- #416: no reconstruir saldo ni compensaciones a partir de snapshots antiguos. Requiere nueva lectura consistente, clasificación inequívoca de cada registro y trazabilidad fuente antes de cualquier reconciliación.
- #525: el lock/CAS y sus pruebas offline no acreditan concurrencia Wix Runtime, recuperación tras timeout ni read-back de `CajaActual`.
- #1616: falta ejecutar matriz de identidad/roles en Wix Runtime; la visibilidad de página y Preview bajo Admin no sustituyen llamadas directas a WebMethods con cada identidad.
- El runbook `PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md` define actualmente una batería Preview autenticada read-only mientras el sitio está Draft. No habilita writers económicos.

## Siguiente fase — aceptación Runtime por etapas
1. Revalidar Site Context, estado Draft, URL de Preview y SHA guardado en Wix Editor; no sincronizar ni publicar desde la PR.
2. Ejecutar únicamente el workflow Preview read-only existente, si las credenciales de sesión ya están configuradas y el workflow está disponible. Conservar informe, run ID, SHA, identidad y traceId; no subir ni rotar secretos desde esta fase.
3. Completar pruebas directas de RBAC con identidades controladas (anónimo, MEMBER STAFF, MEMBER PROPIETARIO, MEMBER sin rol y USER colaborador con/sin rol autorizado). No ejecutar operaciones manager-only salvo que la identidad/entorno estén expresamente habilitados y el caso sea read-only.
4. Revalidar por lectura consistente las colecciones TPV y conciliar únicamente registros QA inequívocos; no abrir caja, registrar venta/refund/movimiento, emitir X/Z ni ejecutar compensaciones.
5. Mantener #525 y #416 abiertos hasta disponer de pruebas Runtime autorizadas y read-back correlacionado. Las pruebas de escritura requieren un gate específico, comprobación de efectos externos y procedimiento de reset aprobado; CMS LIVE compartido no es sandbox.

## Dictamen
- Desarrollo documental/contractual TPV: propuesto en PR #1831.
- CI del SHA final `5882115aa65e1bf5512f0406b8fddb9d9f6828b7`: PASS en los tres workflows.
- Aceptación Runtime/RBAC/concurrencia/conciliación: pendiente.
- Producción, cobros reales, notificaciones, automatizaciones, writers fiscales/externos y publicación: NO AUTORIZADOS.
- RELEASE: NO-GO.


---

# Continuidad operativa — 2026-12-28 00:45 Europe/Madrid

## GitHub
- Baseline de esta actualización: `main` en `833dbfe5424173dfa51f94f8a528469fc3417eba`, squash merge de PR #1831.
- PR #1831 quedó MERGED. Su alcance fue contractual/documental: comentarios de autorización en `src/backend/security.js` y mapa de módulos/autoridad en `src/backend/tpv/README.md`; no cambió guards, roles, permisos ni lógica TPV.
- PR #1832 conserva la matriz de aceptación RBAC para sesiones independientes y llamadas directas a WebMethods. Fue rebasada sobre el nuevo main y squash-merged como `9fb200381d46a94900022b7a9a3c64f765b0e6b1`.
- RELEASE permanece NO-GO. No se publica ni se activa ningún writer.

## Runtime — evidencia asociada al SHA 855e1dc8593b63fd55e4bea94948c96c6e187f1c
- Run 52182473648, `wix-booking-preview-authenticated-readonly-runtime.yml`: workflow completed SUCCESS; los pasos de materialización de sesión y lectura de disponibilidad quedaron SKIPPED por estado Draft. No hay casos QA- ejecutados ni PASS Runtime.
- Run 52182490683, `wix-preview-sandbox-tpv.yml`: workflow completed SUCCESS; los pasos de storage state y ejecución autenticada quedaron SKIPPED por estado Draft. No acredita RBAC ni lectura TPV autenticada.
- Run 52182482078, `wix-preview-readonly-battery.yml`: FAILURE en el job TPV, paso de validación de destino. Diagnóstico literal: `PREVIEW_RUNTIME_BLOCKED: TPV must use the canonical Wix Editor external_preview host and document route.` Se pasó `https://www.marianmadrid.es/tpv?rc=test-site` como destino TPV, pero el workflow requiere la URL `external_preview/document/...` del Wix Editor. El job Bookings quedó SKIPPED por Draft. La validación falló antes de comprobar el secreto o abrir Playwright; no es evidencia de secreto ausente ni de fallo de selector.
- La corrección es de parámetros de despacho, no de código: mantener `expected_site_state=draft`, proporcionar la URL canónica `tpv_preview_url` external_preview y mantener `booking_preview_root_url=https://www.marianmadrid.es/?rc=test-site`. No usar el Test Site público como URL del job TPV Editor Preview.
- Ninguno de estos runs ejecutó reservas, ventas, pagos, escrituras CMS, devoluciones ni cierres.

## SharePoint
- [REPORTADO POR OPERADOR EN PS 5.1] Provisionadas y verificadas por read-back las carpetas `05_Paquetes_Gestoria_Trimestral/2027-T1..T4`, particiones `2027/02..12` y `executionTraces/2026/12` + `executionTraces/2027/01..12` en `MarianMadrid_RegistroFiscal`. No se ha realizado verificación independiente desde este agente.
- No volver a provisionar carpetas desde este procedimiento. Sincronización global y anotaciones siguen OFF.

## Invariantes y siguiente acción
- `QA_RECORD_MARKERS_ENABLED=false`, `SHAREPOINT_SYNC_CONFIG.ENABLED=false`, `QA_ANNOTATIONS_SYNC_ENABLED=false`, `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`, `BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED=false`.
- AEAT permanece `TEST_EXTERNAL`, sin writers ni comunicaciones.
- Próximo paso Runtime: reejecutar la batería read-only con los parámetros correctos de Editor Preview y capturar artefactos asociados al SHA exacto. Después, matriz RBAC directa por identidades; no ejecutar escrituras TPV ni reservas mientras CMS LIVE compartido y los efectos externos no estén contenidos.
- Para cualquier simulacro con escritura, exigir gate separado, Payments TEST verificado, marcador QA explícito, read-back y conciliación; mantener `AeatFiscalLedger=0` y `AeatFiscalOutbox=0`.
- RELEASE: NO-GO.


## Cierre de PR y Runtime — 2026-12-28 00:55 Europe/Madrid

- [Verificado en GitHub] PR #1831 MERGED mediante squash en `833dbfe5424173dfa51f94f8a528469fc3417eba`. Checks PR: Backend offline `51933891084`, Documentation `51933891088`, Wix platform guards `51933891050`, todos SUCCESS. Checks push main: `52189399848`, `52189399860`, `52189399886`, todos SUCCESS.
- [Verificado en GitHub] PR #1832 rebasada desde el SHA anterior y MERGED mediante squash en `9fb200381d46a94900022b7a9a3c64f765b0e6b1`. Checks PR: Backend offline `52189497654` y Documentation `52189497772`, SUCCESS. Push main: Backend offline `52189684580` y Documentation `52189684582`, SUCCESS.
- [Verificado en GitHub] La única PR abierta detectada tras el cierre de #1831/#1832 es #1837, de documentación F0–F12; queda fuera del lote TPV/Runtime y no se integra en esta actualización.
- [EJECUTADO EN RUNTIME — workflow, no pruebas de negocio] Runs `52182473648` y `52182490683` finalizaron SUCCESS, pero sus pasos de sesión y lectura se omitieron por Wix Draft. No son PASS de pruebas Runtime.
- [EJECUTADO EN CI / Runtime bloqueado] Run `52182482078` falló en el preflight TPV porque recibió el Test Site público como URL del job Editor Preview. Diagnóstico literal: `PREVIEW_RUNTIME_BLOCKED: TPV must use the canonical Wix Editor external_preview host and document route.` El workflow requiere el URL canónico `external_preview/document/...`; no se alcanzó Playwright ni la validación del secreto.
- [Pendiente operador] Relanzar `wix-preview-readonly-battery.yml` con `expected_site_state=draft`, `tpv_preview_url` igual al URL completo Wix Editor `external_preview/document/...` y `booking_preview_root_url=https://www.marianmadrid.es/?rc=test-site`. No usar el Test Site público como `tpv_preview_url`.
- RELEASE: NO-GO. Sin escrituras de negocio, sin publicación y AEAT aislada.


---

## Continuidad operativa — 2026-12-28 08:27 Europe/Madrid

### Código TPV — liquidación de saldos Bookings
- [Verificado en GitHub] Base antes del cambio: `main@b4156f0cf317fd5d920e6e582e0a592bb45b4d74`.
- [Verificado en GitHub] PR #1891 MERGED mediante squash en `7183d0f00f4c54448e633d0eb0989c18cb54986c`. Añade el puente `tpvPageController.js` y el panel `#htmlTPV` para consultar reservas con saldo pendiente y registrar el pago presencial sobre el pedido Wix original.
- [Verificado en CI — SHA de PR] Backend offline quality gates SUCCESS (run `52256638585`) y Wix platform guards SUCCESS (run `52256638578`) sobre el head `1f24eb969f5aa41f02d4d0931fa26e8755145ed0`. La primera ejecución del gate de backend falló por el test nuevo resolviendo `#htmlTPV.txt` como fragmento URL (`EISDIR`); el helper se corrigió para resolver el nombre literal y la nueva ejecución terminó SUCCESS.
- [Pendiente CI post-merge] La integración GitHub no ha devuelto todavía runs `push` ni combined status para el merge SHA `7183d0f00f4c54448e633d0eb0989c18cb54986c`. No declarar CI post-merge PASS hasta obtener esa evidencia.
- [No comprobado en Runtime] No se ha sincronizado el código al Wix Editor ni ejecutado el panel con una sesión Staff real. No se han registrado pagos ni invocado escrituras Wix durante esta intervención.
- [Contrato] El UI no crea órdenes POS. La liquidación usa el pedido Wix original, exige sesión de caja abierta y confirmación explícita de efectivo recibido o pago externo aprobado. Un resultado `PAID_AWAITING_SYNC` se muestra como pendiente de conciliación y bloquea un segundo cobro. El backend mantiene autorización Staff, lock, intent idempotente, validación de pedido/booking y ledger append-only.
- [Pendiente] Aceptación Runtime: listado, saldo parcial, saldo completo, retry del mismo intent, read-back de pedido Wix, CitasF2 y MovimientosCaja; probar negativos F2, importe superior al saldo, método externo sin confirmación y sesión cerrada.

### Reconciliación de las diez correcciones del prompt de 08:xx
1. Runbook 404: referencias rectoras ya usan `PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md`; no se halló el enlace obsoleto.
2. Workflows: `secret-scan.yml` no existe; seis workflows relevantes se verificaron individualmente, pero no se obtuvo un árbol completo de `.github/workflows`, por lo que no se certifica el recuento total.
3. Particiones SharePoint: script usa DriveId explícito, `Sites.Selected` y `-Mode Audit|Apply`; admite `-Periods @('2027/01')`. Apply tenant no ejecutado.
4. `RawSourceOutbox`: retirada por decisión del propietario; CMS confirmó DELETE 200 y GET 404 WDE0025. No recrear.
5. Saldo Bookings: backend #1884 y UI #1891 integrados; Runtime pendiente.
6. Wix Automations: siete automatizaciones nativas activas constan en auditoría previa. Un guard Velo no intercepta sus acciones internas; no desactivar ni disparar sin mecanismo soportado y verificado.
7. CAS: locks distribuidos y operaciones condicionales existentes; configuración fiscal TTL 600000 ms, espera 3000 ms. La concurrencia real de todos los escritores y CajaActual singleton/read-back siguen sin probarse en Runtime.
8. RBAC: `security.js` usa identidad Bookings Staff conectada; email y MapaStaff no son autoridades de identidad. MapaStaff permanece para otros dominios; no eliminar globalmente.
9. Graph App-Only: preflight en código valida rol único `Sites.Selected`, scopes vacíos y sonda GET. No hay ejecución tenant actual que acredite grant y lectura.
10. Fiscalidad: `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false`, `PRODUCTION_APPROVED=false`; solo `TEST_EXTERNAL`. `softwareId=QA` y digest aportado no se han certificado. C3 SharePoint archiva solo fuentes `INTERNAL` verificadas como borrador interno.

### Estado de release
- Main merge SHA: `7183d0f00f4c54448e633d0eb0989c18cb54986c`.
- PR #1891: MERGED; checks de PR PASS sobre SHA exacto anterior al merge.
- Runtime Wix, conciliación tenant SharePoint, RBAC efectivo, automatizaciones y E2E: pendientes.
- No se ejecutaron cobros, notificaciones, automatizaciones, escritores Graph/SharePoint, operaciones CMS ni cambios de permisos.
- RELEASE: NO-GO.


### Corrección de Site Context Wix — 2026-12-28 08:29 Europe/Madrid
- [VERIFICADO EN API Wix — GetSiteContext] Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`: estado **Published**, Editor clásico, Velo habilitado, moneda EUR y timezone Europe/Madrid. Apps Bookings, Payments, Members Area y Stores Catalog V3 instaladas.
- Esta lectura actual corrige cualquier afirmación del corte anterior que presente el sitio como Draft. Los resultados históricos de workflows que omitieron pasos por Draft describen únicamente esos runs y no deben extrapolarse al estado actual.
- [NO COMPROBADO] La lectura de Site Context no demuestra que el código de GitHub `7183d0f00f4c54448e633d0eb0989c18cb54986c` esté sincronizado en Wix Editor ni que el widget TPV o los WebMethods se hayan ejecutado en Runtime. No se ha publicado ni sincronizado código desde este agente.


### Revalidación actual de Wix Automations — 2026-12-28 08:31 Europe/Madrid
- [VERIFICADO EN API Wix — Automations V2] Query Automations devolvió 162 registros en dos páginas; Get Automation se completó para los 162 IDs únicos (0 lecturas fallidas). Estado: **10 ACTIVE / 152 INACTIVE**; los 10 ACTIVE son PREINSTALLED. Esta lectura sustituye la cifra histórica de siete ACTIVE del 17-12.
- Los diez ACTIVE son: `Notify customer when you save their card details`, `Notify me when a new visitor arrives on my site`, `Send an email to proceed with a task`, `Aria Assistant send wix notification`, `Send email confirmation to site members`, `Send subscription confirmation email`, `AI needs you to reply notification`, `cms items limit warning email`, `Notify me when someone submits a contact form` y `Send site members a reset password email`.
- Seis ACTIVE declaran `disableStatusChange=true`; dos declaran `readonly=true` (Aria Assistant y CMS items limit warning). No se cambió estado/configuración ni se disparó ningún trigger.
- Ninguno de los diez triggers ACTIVE es de Bookings, order payment o checkout. Los triggers de reservas consultados están INACTIVE en esta lectura. Persisten posibles side effects de miembros, formularios, chat y CMS si se producen sus propios triggers.
- No se implementa un guard Velo para interceptar acciones internas Wix Automations: no existe evidencia de que `events.js` pueda suprimirlas ni filtrar el destinatario. QA debe evitar los triggers activos o usar una contención soportada y verificada por Wix. Sin notificaciones ejecutadas.


### Evidencia CI post-merge — 2026-12-28 08:34 Europe/Madrid
- [VERIFICADO EN GitHub Actions] Main SHA `e65a720845bcab1a2cffe9e8d115f155330f554a`, que contiene #1891 y #1893: Backend offline quality gates (push main) run `52257612953` SUCCESS; Documentation quality run `52257612964` SUCCESS.
- Esta evidencia actualiza el corte anterior que indicaba que los workflows post-merge aún no habían aparecido. Es CI sobre el SHA exacto de main; no demuestra Runtime Wix, sincronización en Editor, permisos efectivos, pagos, reservas ni E2E.


## Addendum TPV — revisión de integración y autorización (2026-12-28)

**Baseline main verificada para esta corrección:** `a5f35723aaacf24b821bd3e4a0d2ee691c680eac`. PR #1927 integrada mediante merge commit `43201c678c457b5a72a66e9d432f61cd065e2e51`; el código no está sincronizado ni desplegado en Wix Editor.

### Alcance autorizado y límites

El propietario ordenó preparar anotaciones en colecciones LIVE y biblioteca real, eliminar lógica paralela QA y utilizar código operativo para simulacros realistas, con AEAT bloqueado y pagos simulados. No especificó qué escrituras operativas TPV autoriza (apertura/cierre de caja, ventas, pagos, movimientos, Ticket X/Z o devoluciones); esta instrucción no se interpreta como autorización para ejecutar ese lote. La petición sí autoriza preparar anotaciones, pero el registro/campo concreto y el writer aprobado deben determinarse sin alterar estado transaccional. No se han ejecutado escrituras TPV. No se autoriza sincronizar/publicar Wix ni modificar ACL.

### Baseline Wix CMS LIVE — lectura previa, sin escrituras

- `TransaccionesTPV`: 8; los cinco más recientes consultados tenían `status=simulated` y no mostraban marcador. No modificar.
- `MovimientosCaja`: 1 registro descriptivo de simulacro sin marcador en los campos consultados. No modificar.
- `CajaActual`: 0 registros.
- `ControlOperativo`: 150; filtro `TPV_AUDIT_EVENT`: 0.
- `HistoricoCierresZ`: 0; histórico read-only.
- `QAE2ESimulaciones`: `WDE0025`; la colección no existe. No recrearla.

Estos conteos son la lectura documentada del corte de 2026-12-28, no una lectura nueva posterior a los merges. GetSiteContext Published no demuestra que el SHA de GitHub esté cargado en Wix.

### Corrección de marcadores y estado técnico

PR #1911 integró la eliminación de generación automática de marcadores TPV. Esta PR fija `PRUEBA-AAAAMMDD-XXXXXXX` como formato canónico de nuevas escrituras, mantiene `QA-` para lectura histórica y rechaza `QA-` en nuevas operaciones. `QA_RECORD_MARKERS_ENABLED=false` permanece. El flujo de pagos mixtos sigue siendo secuencial (un cobro por petición); no se cambia a un batch atómico.

### SharePoint P0

La raíz de `MarianMadrid_RegistroFiscal` y el subárbol RAW bajo 06 exponen permisos incompatibles con la custodia requerida (Visitantes=read e Integrantes=write). No modificar ACL sin autorización; no subir nuevas evidencias ni habilitar writers hasta corrección y read-back. El artefacto histórico PREPARED se preserva; el read-back delegado no demuestra el writer app-only Wix.

### Riesgos P1 y exclusiones

- Issue #1918: tender offline de reservas puede quedar clasificado como `WIX_PAYMENTS`; se requiere mapear pagos por transacción y fail-closed ante tender mixto/no identificable.
- La afirmación Developer Preview de `orderTransactions.addPayments` aplica al módulo Velo `wix-ecom-backend`, no a la dependencia `@wix/ecom` usada en este repositorio. La referencia SDK oficial no lo marca como preview. La API solo añade registros, no cobra fondos, y el estado del pedido se recalcula asíncronamente.
- No se ejecutan cobros reales, devoluciones de tarjeta, notificaciones, automatizaciones, jobs, writers externos ni remisiones AEAT. No se sincroniza/publica Wix.

**Release: NO-GO.** Runtime Wix autenticado, persistencia/read-back TPV, conciliación E2E y writer app-only siguen pendientes.

## Actualización posterior a PR #1911 — 2026-12-28 09:16 Europe/Madrid

### Integración Git y CI post-merge

- [VERIFICADO EN GitHub] PR [#1911](https://github.com/nachoortegazgz/marianmadridz/pull/1911) está **MERGED**. Head revisado: `59c404d4929eded8d91050e10711def36eb9dbd5`; merge commit: `7fe4e86147f38d41759eda227f56762bd2fa1f7f`.
- [VERIFICADO EN GitHub] Rama `main` avanzó después al SHA `4d8de67b7483e2fc858d7e3203963a29bb04ec22`; incorpora la integración y la actualización documental posterior.
- [EJECUTADO EN CI — SHA main exacto] Backend offline quality gates (push main) run [52264327498](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52264327498): SUCCESS.
- [EJECUTADO EN CI — SHA main exacto] Documentation quality run [52264327641](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52264327641): SUCCESS.
- No se detectaron PR abiertas en el repositorio en la consulta posterior a la integración.

### Estado de la campaña TPV manual LIVE

- La PR #1911 integra el cambio de marcadores explícitos y anotación del widget. El flag `QA_RECORD_MARKERS_ENABLED=false` sigue siendo el contrato: no generar etiquetas QA automáticamente en operaciones ordinarias.
- El archivo de campaña ya preparado en la biblioteca real SharePoint mantiene estado **PREPARED_CI_PASS_RUNTIME_NOT_EXECUTED**. No cambiarlo a ejecutado: no hay evidencia de invocación de WebMethods TPV en Runtime ni read-back transaccional posterior.
- La referencia de este documento y del runbook que indicaba que la PR estaba pendiente de crear/mergear queda supersedida por esta actualización. El runbook debe leerse con este estado posterior al merge.

### Bloqueo y siguiente acción segura

- [NO AUTORIZADO EN ESTE corte] Sincronizar cambios GitHub con Wix Editor o publicar el sitio. El merge Git no equivale a despliegue Wix. Se requiere autorización expresa separada para ese efecto.
- [NOT RUN] Runtime TPV: lectura inicial de sesión/caja; apertura; ventas sintéticas; pagos offline; movimientos; ticket X; primer y segundo conteo Z; read-back de cada escritura; reconstrucción/conciliación de ledger y CajaActual.
- [BLOQUEADO POR CONTRATO] No probar devolución en efectivo mientras el backend exija confirmar una entrega física real y ejecutar el reembolso nativo Wix. No liquidar reservas reales.
- Mantener bloqueados pagos reales/PSP, AEAT/SIF/Veri*Factu, notificaciones, automatizaciones, jobs y writers externos. No modificar ni borrar registros históricos.

**Estado TPV:** PR #1911 integrada y CI post-merge PASS; Wix Runtime y E2E manual NO EJECUTADOS. **RELEASE: NO-GO.**


## Addendum de marcador sintético — 2026-12-28

- Nuevas escrituras sintéticas: `PRUEBA-AAAAMMDD-XXXXXXX`; las nuevas escrituras rechazan el prefijo legado `QA-`.
- Los marcadores `QA-` históricos siguen reconocibles para lectura y conciliación. No se clasifican registros por fecha, estado, importe o entorno.
- El widget TPV acepta `PRUEBA-` como entrada nueva; `QA_RECORD_MARKERS_ENABLED=false` sigue desactivando la generación automática.
- La raíz de SharePoint `MarianMadrid_RegistroFiscal` y el subárbol RAW 06 presentan ACL P0. No modificar ACL ni habilitar writers sin autorización y read-back.


## Actualización — auditoría P0 Booking/SharePoint (2026-12-28)

- PR [#1930](https://github.com/nachoortegazgz/marianmadridz/pull/1930) integrada en `eb6cd1afa986268af8fb16ae2fb0816447f2bc9e`: preflight SharePoint limitado a DTO allowlisted y logs minimizados. Backend quality gates y platform guards SUCCESS en el SHA de PR.
- PR [#1933](https://github.com/nachoortegazgz/marianmadridz/pull/1933) integrada en `e9074bd07c64ec20484d2efe9c440bdf4e745483`: fencing de transacciones Booking por `ownerLeaseId`, propietario de ejecución, trace, expiración y CAS; cron reclama un lease nuevo antes de completar. Backend quality gates y platform guards SUCCESS en el SHA de PR.
- La PR #1927 también se integró en `43201c678c457b5a72a66e9d432f61cd065e2e51` tras los checks requeridos SUCCESS.
- [EJECUTADO EN CI — SHA main exacto] Tras ambos merges, Backend offline quality gates (push main) run [52270120204](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52270120204): SUCCESS; Wix platform guards [52270120195](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52270120195): SUCCESS. SHA: `e9074bd07c64ec20484d2efe9c440bdf4e745483`.
- No se ejecutó Wix Preview/Runtime ni se sincronizó/publicó Wix. Los resultados CI acreditan exclusivamente los tests/guards ejecutados sobre los SHA indicados.
- Estado de los hallazgos 2 y 8: no reproducidos/falsos positivos según inspección de helpers y contrato de caja; no aplicar parches que conviertan timeouts en NOT_CREATED ni dupliquen devoluciones.
- Permanecen abiertos: reconciliación CAS TPV (#12), E2E de recuperación de pedidos/pagos/reembolsos (#9–#11) y campaña Runtime (#14). El cambio ESLint (#13) sigue diferido por incompatibilidad previa del plugin Wix.
- **Release: NO-GO** hasta completar Runtime autenticado, read-back, conciliación y aceptación. Fiscal producción, cobros reales, notificaciones y writers externos siguen bloqueados.
- Detalle y matriz de 14 hallazgos: [auditoría de correcciones P0](audits/2026-12-28-auditoria-correcciones-p0-bookings-sharepoint.md).


## Actualización — reconciliación de pedidos con líneas personalizadas (2026-12-28)

- PR [#1939](https://github.com/nachoortegazgz/marianmadridz/pull/1939) integrada en `48cf715a411c9bc7c598c5d6ed3d3272951085c3`.
- `reconcileUnmarkedOrderCreatedEvents()` acepta líneas sin `catalogReference` únicamente cuando Wix marca explícitamente `customLineItem === true`; las líneas de catálogo incompletas y las custom con referencia parcial siguen en revisión manual.
- Las líneas custom no se incluyen en `catalogAppIds`; no se añaden escrituras de stock, caja, ledger ni pagos.
- CI de PR sobre SHA `05b8733e121f23a5177e4ecee30435159d5b4271`: Backend quality gates SUCCESS (run [52270929865](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52270929865)); platform guards SUCCESS (run [52270929801](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52270929801)).
- [EJECUTADO EN CI — SHA main exacto] Post-merge Backend offline quality gates run [52271197868](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52271197868): SUCCESS; Wix platform guards [52271197944](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52271197944): SUCCESS. SHA: `48cf715a411c9bc7c598c5d6ed3d3272951085c3`.
- No se ejecutó read-back del pedido existente en Wix ni se cerró ninguna alerta productiva. La corrección es código + pruebas offline; la reconciliación real sigue pendiente.

## 2026-12-28 — Reservas: complementos nativos Wix Bookings V2

- **Integración:** PR #1949 fusionada en main mediante merge commit `736774f5d7302baed56fd77ed04f5b76855e7059`.
- **CI sobre el SHA de la PR** `4bce138f8a2f70652202c0e1bf6398f04dc7f817`: Layer 1, 62 suites / 825 PASS / 0 FAIL; Layer 2, 43 suites / 414 PASS / 0 FAIL; suite consolidada, 197 suites / 1.660 PASS / 0 FAIL. Documentation quality y Wix platform guards SUCCESS.
- **CI post-merge sobre main** `736774f5d7302baed56fd77ed04f5b76855e7059`: Backend quality gates, Documentation quality y Wix platform guards SUCCESS.
- Wix Bookings V2: el adaptador usa `services.listAddOnGroupsByServiceId` y `addOnGroupsDetails`; Writer V2 recibe `bookedAddOns` con `id`, `groupId` y `quantity` cuando procede.
- La consulta del catálogo publicado encontró 94 servicios sin `addOnGroups` ni `addOnDetails`. No hay complementos nativos configurados para mostrar; no se han creado ni alterado servicios, grupos, add-ons, precios ni duraciones.
- El MVP solo expone `chargeUnit=ONCE`; PER_HOUR/PER_DAY se omiten y registran hasta disponer de contrato de cálculo compatible. Se evita subestimar el importe.
- F1 consulta disponibilidad con `customerChoices.addOnIds`; el endDate devuelto por Wix incorpora la duración adicional y se utiliza para calcular F2 = F1.end + exposición. El test contractual de esta relación se añade en la PR de seguimiento actual.
- Retirados el probe webhook QA y su test/harness aislado. Se conserva el marcador explícito `PRUEBA` y la serialización pública segura `_toPublicError`.
- **Pendiente:** test de regresión F1/F2 con add-on de duración (PR de seguimiento), verificación del export `listAddOnGroupsByServiceId` en la versión fijada `@wix/bookings@1.0.1704` (issue #1931), Preview/Runtime con grupo real, checkout, depósito, persistencia y read-back.
- No se ha publicado Wix ni cambiado permisos, datos productivos, cobros reales, notificaciones, automatizaciones, jobs, writers externos ni AEAT.
- Release de reservas: **NO-GO** hasta verificar la API en la versión/tenant real y completar E2E/read-back autorizados.

## 2026-12-28 — Capa 0: error handler de identidad

- Auditoría estática detectó que `security.web.js` invocaba `_toPublicError` desde `_handleSecurityError` sin importarlo desde `backend/responseUtils`. La ruta de error podía fallar con `ReferenceError` al gestionar un error de acceso.
- La rama `fix/security-web-public-error-import-20261228` añade el import explícito y un contrato de regresión en `security.staff-guard.contract.test.mjs`.
- PR #1951 pendiente de CI e integración; no se declara corrección integrada hasta verificar el SHA final.
- No se ha modificado la política de autorización, roles, permisos Wix ni el comportamiento de éxito.


## 2026-12-28 — Capa reservas: contrato público de complementos

- Auditoría estática detectó que `_toPublicService` eliminaba del DTO público los metadatos de Add-On Groups requeridos por `#html1` (`groupId`, prompt/límite, unidad, duración y cantidad). El widget descartaba opciones sin `groupId`; por tanto, el flujo de complementos no funcionaba aunque el catálogo tuviera grupos.
- PR #1971 integrada en `main`, squash SHA `18b150a51ccb7cd81e2ddecda9147bfe42d559ec`: amplía el allowlist con validación estricta y regresiones backend/widget. Mantiene solo `chargeUnit=ONCE`; no introduce prorrateos no verificados.
- Read-only Wix Bookings Services V2: 94 servicios, ninguno con `addOnGroups` ni `addOnDetails`. La interfaz debe mostrar el estado vacío «Este servicio no tiene complementos configurados» mientras el propietario no configure grupos reales.
- CI post-merge SUCCESS sobre `18b150a51ccb7cd81e2ddecda9147bfe42d559ec`: Layer 1 62 suites / 828 PASS; Layer 2 43 suites / 419 PASS; suite completa 198 suites / 1.676 PASS / 0 FAIL; npm audit, SDK checks, ESLint, Documentation quality y Wix platform guards SUCCESS. Run: `https://github.com/nachoortegazgz/marianmadridz/actions/runs/52284907939`.
- No se crearon ni editaron servicios, grupos, complementos, precios, políticas o reservas. Runtime, grupo real, checkout, persistencia y read-back siguen pendientes.
- El release de reservas continúa **NO-GO** por el bloqueo independiente del checkout Bookings de prueba y la validación Runtime F1/F2.


# Addendum — decisión de cutover y límites de purga (2026-12-28)

**Main de referencia:** `dc8bb468bb0ce3c382852dc4c3cc2352ed156a22`. PR [#2005](https://github.com/nachoortegazgz/marianmadridz/pull/2005) integrada mediante squash; workflows `SharePoint PowerShell syntax` (run `52313576784`) y `Backend offline quality gates` (run `52313576831`) completados SUCCESS.

**Decisión de release: NO-GO — cutover no aprobado por evidencia técnica.** La orden de preparar GO no sustituye los gates de aceptación Runtime documentados en este archivo. Siguen sin acreditarse sincronización del SHA a Wix Editor, acceso TPV autenticado, persistencia/read-back y conciliación transaccional, matriz Runtime de identidad/roles, aceptación de Bookings F1/F2 y validación efectiva de la integración SharePoint app-only/ACL. No se debe declarar un MVP productivo certificado mientras permanezcan abiertos estos criterios.

## Banderas de seguridad

- El gate global `FISCAL_EXTERNAL_INTEGRATION_READ_ONLY` fue retirado en PR #2100; la separación AEAT permanece en los flags AEAT específicos.
- `AEAT_TPV_FISCAL_WRITES_ENABLED = false` se conserva.
- `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED = false` se conserva; el único entorno permitido continúa siendo `TEST_EXTERNAL`.
- `CMS_DRAFT_MAINTENANCE_ENABLED` no existe en el código vigente. El mantenimiento Draft anterior fue retirado; no recrear el interruptor ni habilitar un bypass de hooks como parte del cutover.
- No se cambia `internalConfig.js`, no se publica Wix y no se habilitan writers externos, notificaciones, automatizaciones ni pagos reales.

## Purga de datos QA — límites de contrato

No se añade una purga directa para `TransaccionesTPV` ni `CitasF2`: las políticas y hooks vigentes deniegan REMOVE en esas colecciones. No se debe eludir esa protección mediante scripts con acceso elevado. La colección `TrazabilidadEjecuciones` es append-only salvo la vía ya existente `cleanupSyntheticExecutionTraces`, que exige rol manager y valida conjuntamente `executionId`, `sourceMarker`, `recordNature=SYNTHETIC_TEST`, `environment=RUNTIME` e identidad determinista del registro. Las trazas operativas y legacy no son elegibles.

No se ha ejecutado ni se ha preparado una eliminación de registros CMS. `CAJA_PRINCIPAL`, `CajaActual` y los catálogos comerciales permanecen intactos. Una futura herramienta de mantenimiento debe invocar exclusivamente las vías de dominio autorizadas; no debe implementar `bulkRemove`, `removeById` genérico ni bypass de hooks.

**Resultado de esta PR:** documentación de la decisión y de los límites; no activa producción ni realiza escrituras o eliminaciones.


## 2026-12-28 — consolidación de la directiva de limpieza y preparación MVP

- Baseline de la intervención: `3146933201513a8d5bb2fcd9d55a48507d2a9282`; rama `feat/dev-cleanup-and-mvp-readiness`.
- **Purga CMS:** no se habilita borrado directo en `TransaccionesTPV` ni `CitasF2`. La evidencia de código/documentación vigente indica que REMOVE está denegado en estas colecciones; además, Test Site comparte CMS con Published. No se clasifica como sintético un registro por prefijo, fecha o importe aislados. Para `TrazabilidadEjecuciones` se conserva exclusivamente `cleanupSyntheticExecutionTraces`, manager-only, con validación de identidad, marcador, naturaleza sintética y entorno Runtime. No se ejecutó ninguna eliminación CMS.
- **TPV / HTTP 403:** `src/public/tpvPageController.js` no contiene bypass por query param; las operaciones siguen delegando autorización a WebMethods y controles server-side. `?rc=test-site` no cambia identidad ni permisos. Un 403 debe resolverse verificando permisos de página y la matriz USER/MEMBER/Bookings Staff en Runtime, no relajando guards.
- **SharePoint 429:** `sharePointGraphRetry.js` ya implementaba reintentos para 429/5xx y refresco único de token 401. Se detectó que el `Retry-After` del servidor quedaba truncado por `maxDelayMs`; esta intervención separa la espera indicada por Graph del backoff exponencial y añade regresión para 62 segundos.
- **Particiones 2027/01:** no se declara aprovisionamiento físico completado sin lectura posterior de las diez rutas del Drive canónico. La evidencia histórica disponible indica 0/10 en una inspección anterior y una operación de carpeta sin selección explícita del Drive fallida; no repetir escrituras con conectores ambiguos. La verificación debe usar el Drive canónico y read-back por ruta.
- **Release:** `NO-GO` se mantiene. No se habilitan writers fiscales/externos, pagos, notificaciones, automatizaciones ni publicación Wix. Los cambios de esta rama son código/tests/documentación; no realizan operaciones CMS ni SharePoint.


## 2026-12-28 — cierre de lote GitHub: Business Coach y error TPV Export

**Baseline de integración:** main incorpora los siguientes squash merges:

- PR [#2034](https://github.com/nachoortegazgz/marianmadridz/pull/2034), merge commit `256b06cc7a36f8a726b6ff3dc3ecbc7338dc4a1f`: integra Marian Madrid Business Coach en `#htmlAdmin`, sus WebMethods de lectura, RSS oficial BOE/AEAT, agregados TPV brutos con filtros de pago/ledger/conciliación y exclusión explícita de PRUEBA, tests unitarios y mapa de datos. CI del head `f3047011a9a780f2567b75ee640ec10297fc70fb`: Backend offline quality gates SUCCESS (run 52330938757), Wix platform guards SUCCESS (52330938770), Documentation quality SUCCESS (52330938745).
- PR [#2035](https://github.com/nachoortegazgz/marianmadridz/pull/2035), merge commit `bd24af12275322c72ea5e8621868180a598e2529`: corrige `no-undef queryTpvRecords` en `src/backend/tpv/tpvExport.web.js` añadiendo el import canónico desde `backend/tpv/tpvRepository`. CI del head `6f465bf61a19431e8ab2ac3f9101850eb092a27d`: Backend offline quality gates SUCCESS (run 52339564155) y Wix platform guards SUCCESS (run 52339564238).
- PR #2031 se cerró como duplicada/superada por #2034; PR #2033 se cerró por redundancia documental: el contenido de auditoría ya está en este STATE-NOW y su rama antigua tenía conflictos. No se integraron copias paralelas.

### Estado de verificación y límites

- [VERIFICADO EN GITHUB] Ambos PR de código están MERGED y los checks de sus heads exactos finalizaron SUCCESS.
- [EN CURSO AL CIERRE DE ESTA ACTUALIZACIÓN] Los workflows post-merge de main para el SHA `bd24af12275322c72ea5e8621868180a598e2529` se observaron en ejecución: Backend offline quality gates run 52340989595 IN_PROGRESS y Wix platform guards run 52340990067 PENDING. No declarar CI post-merge PASS hasta consultar su conclusión.
- [NO EJECUTADO] Wix Editor lint/Preview, Runtime autenticado, persistencia/read-back, E2E TPV/Bookings, conciliación tenant y publicación. La integración GitHub no sincroniza ni publica Wix.
- No se modificaron secretos, roles/ACL, configuración sensible, CMS LIVE, cobros, notificaciones, automatizaciones, jobs, writers externos, SharePoint ni remisiones AEAT.

### Decisión de release

**RELEASE: NO-GO** hasta completar aceptación Runtime y conciliación documentadas en los contratos. Mantener AEAT/Veri*Factu en `TEST_EXTERNAL` y producción fiscal bloqueada; mantener writers externos, cron y automatizaciones cerrados. El cambio Business Coach es código integrado y CI offline, no aceptación funcional en Wix.

### Deuda y backlog

La consulta GitHub del cierre devolvió 32 issues abiertos. No se cerraron incidencias de Runtime, fiscalidad, seguridad, reservas, pagos, ACL o conciliación por el mero hecho de integrar código. Permanecen como backlog de aceptación los issues P0/P1/P2 activos; deben cerrarse únicamente con evidencia del criterio específico. El bloqueo P1 de protección de `main` (#210) sigue abierto: la API del repositorio no acredita branch protection ni required checks, por lo que la política de merge no queda técnicamente impuesta.

## Business Coach — actualidad automática (2026-12-28)

- El Radar oficial de `#htmlAdmin` actualiza al abrir y cada 60 minutos mientras el widget está visible; al volver a primer plano consulta si el intervalo venció.
- Las noticias ordinarias caducan a los 14 días (7 días si carecen de fecha fiable). Las marcadas como importantes se conservan hasta marcarlas como vistas.
- Estado local en `localStorage`, por navegador/dispositivo; no se sincroniza entre miembros. No hay job ni refresco cuando el widget está cerrado.
- El widget y la política están integrados en `main`; este lote añade el test contractual de retención. Runtime Wix y E2E siguen pendientes.


## Reanudación de correcciones pendientes — 2026-12-28 (baseline verificada)

### Fuente y sincronización
- HEAD de `main`: `5026e97ccd971cf31de2b0e4aed47346429b89e6`.
- PR #2058 integrada: protección contractual TPV y resolución de la comprobación de `@wix/ecom`. Los checks Backend offline quality gates y Wix platform guards finalizaron SUCCESS en el SHA de la PR; no equivalen a aceptación Runtime.
- PR #2060 integrada: backlog de auditoría online RES-01–RES-14 incorporado a `docs/audits/2026-12-28-reservas-online-auditoria-pendientes.md`, `docs/INDEX.md` y este estado.
- PR #2059 quedó sustituida y cerrada; no mantenerla como rama de integración.
- PR #2052 sigue abierta, con base divergida y `mergeable=false`; su evidencia documental no se considera integrada ni actual. No fusionar hasta resincronizarla y validar de nuevo su contenido.
- La búsqueda GitHub de esta intervención devuelve 32 issues abiertas. La lista exacta puede cambiar; consultar GitHub antes de cada lote.

### Wix tenant — lectura actual
- GetSiteContext del sitio `188bed94-177c-4bc9-a9f0-35080d874f3e` devuelve **Draft**, Editor clásico, Velo activo, EUR y Europe/Madrid. Esta lectura directa prevalece sobre snapshots anteriores que describían Published.
- Wix Bookings, Wix Payments, Wix Stores V3 y Members Area constan instalados.
- No se ha consultado ni ejecutado un checkout, evento, cron, automation, writer ni cambio de configuración en esta intervención.
- No inferir aislamiento CMS a partir de `?rc=test-site`; la evidencia histórica del proyecto indica que las colecciones CMS propias comparten LIVE.
- La lectura actual no demuestra que ningún SHA de GitHub esté sincronizado en Wix Editor.

### P0 — estado real y acción admisible

| Issue | Estado sustentado por evidencia | Bloqueo / acción siguiente |
|---|---|---|
| #520 Automatizaciones Wix | Inventario documentado en iteración previa: 11 ACTIVE, 7 PREINSTALLED protegidas y 4 APPLICATION. No se ha repetido ahora la consulta completa ni inspeccionado las instrucciones/historial de los agentes. | Mantener E2E que pueda disparar efectos externos bloqueado. Obtener lectura soportada de detalle/historial de Agent Maker y clasificar los 4 flujos modificables; no alterar las 7 preinstaladas protegidas. |
| #525 CajaActual CAS | Implementación #528 y hardening posterior integrados; pruebas offline registradas. | Runtime de concurrencia/read-back/fencing no ejecutado. CMS LIVE no debe recibir operaciones económicas de prueba. |
| #1204 checkout tardío | La documentación Wix consultada en la issue establece que eliminar el carrito no prueba invalidación de un intento de pago en curso. | Falta entorno Bookings no productivo soportado; fail-closed ante estado ambiguo. |
| #1210 ciclo F2 | No hay prueba de que F2 pase a CONFIRMED tras el pago único F1. No usar confirmación manual prohibida para checkout eCommerce. | Requiere checkout Bookings de prueba y lectura nativa antes/después; sin ello no liberar reservas duales. |
| #1212 entorno Bookings | Wix Help Center indica que Test Purchase no admite servicios Wix Bookings. | Obtener confirmación oficial de Wix de alternativa soportada o decisión del propietario sobre rediseño. No publicar ni ejecutar pagos reales para probar. |
| #416 compensaciones/caja | Existen compensaciones históricas pendientes y snapshots sintéticos; el estado actual debe revalidarse read-only antes de actuar. | No reintentar cron ni crear movimientos/asientos/refunds. Requiere conciliación autoritativa por IDs y gate fiscal explícito. |
| #290 claims webhooks | Claim con lease/CAS/fencing e idempotencia está implementado y cuenta con pruebas offline registradas. | No se ha demostrado delivery/replay/recuperación entre instancias en Runtime Wix. |
| #441 webhook POS | Clasificación por canal y exclusión de POS integradas en código; conciliación histórica se remite a #416. | Falta Runtime E2E y recuperación histórica controlada; no ejecutar writer fiscal. |
| #1640 release NO-GO | Es el backlog de gates B1–B4/C1–C4, no una tarea única de código. | Resolver por gates independientes y aprobación explícita para permisos, SharePoint, jobs, flags, publicación y cutover. |

### P1/P2 y deuda restante
- #173 SharePoint QA Graph: falta validación de ACL efectiva, upload/read-back con canario PRUEBA y cleanup exacto; no activar sync general ni cron.
- #1616 autorización TPV: guard y precedencia de roles están integrados con pruebas offline; falta matriz Runtime de MEMBER STAFF, MEMBER PROPIETARIO, miembro sin rol, USER colaborador y no autenticado.
- #291 retirada CMS condicional: implementación y tests offline integrados; Runtime CMS condicional no validado.
- #261 permisos de ledgers: lectura histórica de permisos PRIVILEGED; falta probar escritores elevados y Content Manager con identidades controladas. No cambiar ACL.
- #1918 tender offline/mixto: correcciones integradas; falta read-after-write/retry incierto y conciliación end-to-end sin cobro real.
- #523 CitasF2: handler y reconciliación implementados; divergencias históricas requieren lectura correlacionada actual y Runtime, sin mutar proyecciones a ciegas.
- #522 flags de pago de servicios: mapper usa capacidades nativas; queda decisión de negocio para restricciones IN_PERSON de servicios ocultos y E2E interno.
- #210 protección de main: la política de branch protection/required checks no se ha verificado ni configurado.
- #1931 actualización SDK: deuda P2; no hacer upgrade masivo sin changelog, compatibilidad Editor clásico, instalación reproducible y suite completa.
- Los demás issues abiertos se mantienen en el backlog; no cerrar por implementación parcial o evidencia histórica.

### Resultado de esta iteración
- Revalidación GitHub y Wix realizada; estado documental actualizado.
- No hay cambios funcionales seguros adicionales que puedan aceptarse sin ejecución Runtime, decisión de negocio o autorización de efectos externos. En particular, no se puede convertir un bloqueo de entorno Bookings en PASS con mocks, testMode de Stores o checkout manual.
- No ejecutado: tests locales/offline en este entorno, CI nuevo para esta actualización documental, Wix Preview/Runtime/E2E, escrituras CMS, Graph upload, cron, automatizaciones, cobros, notificaciones, fiscalidad o publicación.
- **RELEASE NO-GO** se mantiene. AEAT/Veri*Factu sigue en TEST_EXTERNAL; producción fiscal y writers externos permanecen bloqueados.


## Cart V2 — trazabilidad de carritos huérfanos (2026-12-28)

- PR de seguimiento pendiente: Cart V2 persiste el cartId en writerIntent F1 antes de calcular checkout, marca CHECKOUT_READY al obtener URL y CLEANUP_REQUIRED cuando falla deleteCart. La evidencia queda en ControlOperativo mediante updateBookingWriterIntent.
- No se activa un job ni se cancela booking por un error de cleanup. Falta un reconciliador explícito, lectura del estado del carrito/pedido y prueba Runtime de pago tardío.
- No se ejecutan cobros ni cambios de datos productivos; CI offline no acredita comportamiento del tenant.


## Checkout — revalidación de reserva nativa (2026-12-28)

- PR #2070 (RES-21/RES-27) fusionada en `f4fdc0402e46701b4325019e65aa7162e01afc1d`. CI del SHA final `c1d0006084711e9ddfef599fc9dc2493ce4d0396`: Layer 1 62/841, Layer 2 42/417, suite 197/1.688, 0 fallos; Wix platform guards y Documentation quality PASS.
- Cart V2 solo continúa si la reserva nativa existe, sigue en CREATED, selectedPaymentOption ONLINE, paymentStatus NOT_PAID/UNDEFINED, no ha empezado y mantiene revision, servicio, contacto y slot; se vuelve a leer antes de devolver la URL.
- La matriz de estado nativa reserva/pago se ajusta a la documentación Wix: todos los paymentStatus son válidos para todos los booking status. Las reglas internas CitasF2 deben definirse aparte si procede.
- Runtime Wix y checkout real siguen sin verificarse.


## Estado consolidado RES-15–RES-28 (2026-12-28)

- main actual al iniciar este lote: 815d18d154822a9c000001b37d4a7df6c994b5e3.
- PR #2066, #2068, #2067, #2069 y #2070 están fusionadas; no quedan PRs abiertas en la comprobación de esta fecha.
- Corregidos en código: RES-15 (ventana pública y onlineBooking nativo), RES-16 (DTO de disponibilidad y resolver público), RES-18 (consumo CAS y concurrencia), RES-19 (cartId/lifecycle durable y CLEANUP_REQUIRED), RES-20 (subtotal Cart V2 contra servicio + add-ons), RES-21 (preflight y relectura nativa), RES-22 (referencia pública sin bookingId nativo), RES-26 (revision estricta), RES-28 (merge conservador).
- RES-27: se descarta la matriz propuesta para estados nativos; Wix admite todos los paymentStatus para todos los booking status. No se aplica una restricción que contradiga el contrato oficial.
- Parciales/pendientes: RES-15 rate limit anónimo individual/IP; RES-17 transporte del token fuera de query, productor guest e invalidación al cancelar; RES-19 reconciliador operativo de CLEANUP_REQUIRED; RES-23 idempotencia de sesión/URL; RES-24 monitorización y recuperación de locks; RES-25 respuesta tardía tras pérdida de lease; RES-27 reglas internas de CitasF2 si se requiere matriz propia.
- CI offline final por lote: PR #2067 197 suites/1.684 tests/0 fallos; PR #2069 197/1.686/0; PR #2070 197/1.688/0. Wix platform guards y Documentation quality PASS en sus SHA finales.
- RELEASE reservas sigue NO-GO hasta Preview/Runtime/E2E autenticado, lectura posterior de Wix Bookings/Order, conciliación F1/F2 y aceptación TPV. No se publicó ni se ejecutaron cobros.


## Seguridad de disponibilidad y tokens de confirmación — RES-16/RES-17 (2026-12-28)

- Rama de implementación: `fix/res16-res17-public-booking-surface-20261228`, basada en main `318d968f0b49c281ffe3f332e61a7d2f1dda8ec6`.
- RES-16 en esta rama: retirado el webMethod público `resolveStaffForSlot` (sin consumidores encontrados en el repositorio); se mantiene el resolver interno para la saga. Los webMethods públicos de disponibilidad ignoran el filtro de resourceId y proyectan un DTO allowlist sin identificadores/nombres de staff ni objetos nativos de recursos.
- RES-17 en esta rama: tokens nuevos CSPRNG de 32 bytes, base64url, almacenamiento SHA-256, propósito `BOOKING_DISPLAY`, comprobación ACTIVE/TTL y errores públicos uniformes. Compatibilidad legacy limitada a UUID v4 previamente hasheados.
- Pruebas añadidas: DTO público sin IDs, token 256-bit y hash persistido sin bearer, y 20 consumidores concurrentes con un solo éxito. CI PASS sobre SHA `e73146eae031ce0704c1699f663b032df07285b1`: Layer 1 62/842, Layer 2 42/417, suite completa 197/1.689/0; Wix platform guards y Markdown local links PASS.
- Pendiente RES-17: la página de confirmación todavía admite token por query; no se localizó productor anónimo ni llamada frontend a `generateDisplayToken`. No afirmar que el transporte es seguro hasta migrar a un canal sin query y validar el retorno real de checkout. Falta invalidación proactiva al cancelar.
- No hay cambios en Wix Runtime/tenant, publicaciones, pagos, jobs ni datos productivos.


## RES-20 / RES-22 — lote siguiente en rama (2026-12-28)

- PR #2077 fusionada en `ff50a13c5e24bbe1a25e57b18c02f51bba23fdc0`.
- RES-20: el backend pasa el importe completo esperado desde el snapshot nativo de servicio + add-ons; bloquea checkout si el snapshot requiere reconciliación; compara el subtotal Cart V2 en céntimos, rechaza descuentos/cupones/entrega/fees no contemplados y permite impuestos calculados por Wix. El total calculado debe seguir coincidiendo con payNow + payLater.
- RES-22: DTO de confirmación devuelve referencia pública `MM-` + 12 hex, no el GUID nativo; la página y el widget sustituyen ID F1 por referencia y omiten ID F2. Se conserva `totalAmount` porque forma parte del ticket de confirmación.
- CI PASS en SHA de PR `d8717583e761aba0f941b6ecd990fc3a67bd47fb`: Layer 1 62/849, Layer 2 42/417, suite completa 197/1.696/0; Wix platform guards y Documentation quality PASS. El merge commit de main es `ff50a13c5e24bbe1a25e57b18c02f51bba23fdc0`.
- RELEASE reservas sigue NO-GO hasta Preview/Runtime/E2E autenticado, lectura posterior de Wix Bookings/Order, conciliación F1/F2 y aceptación TPV. No se publicó ni se ejecutaron cobros.


## Reconciliación tras merge RES-20/RES-22 (2026-12-28)

- Main verificado: `ff50a13c5e24bbe1a25e57b18c02f51bba23fdc0` (PR #2077).
- El PR #2079 era una duplicación creada durante la actualización de la rama; se cerró como supersedido. Ningún cambio de #2079 fue integrado.
- La integración conserva como padre el commit anterior de main `a1969f8e1ce10d25ba2e451771c78ca22b5d6416`, que incluía las actualizaciones de documentación de SharePoint. No se sobrescribió ese cambio.
- CI del head de PR #2077 `d8717583e761aba0f941b6ecd990fc3a67bd47fb`: Layer 1 62/849, Layer 2 42/417, suite 197/1.696/0; Wix platform guards y Documentation quality PASS. No se afirma que el merge commit haya sido ejecutado de nuevo por CI.


## Reconciliación documental Wix → SharePoint y tenant (2026-12-28)

- **Tenant Wix:** GetSiteContext directo devuelve Marian Madrid **Published**, Wix Editor clásico, Velo habilitado, EUR y Europe/Madrid. La observación corrige el snapshot Draft del encabezado; no prueba que el SHA de GitHub esté sincronizado con Wix ni que se haya publicado código nuevo.
- **Autoridad:** Wix Bookings/eCommerce/Stores y CMS propio conservan la autoridad transaccional. SharePoint es destino documental/evidencial derivado; nunca confirma ni revierte operaciones Wix.
- **Diseño externo:** el repositorio contiene el runner incremental Wix → Microsoft Graph, writer con creación sin sobrescritura, read-back/hash, minimización allowlisted, lock/CAS y cron horario configurado en código. Esto acredita implementación versionada, no activación ni ejecución efectiva en el tenant.
- **Aceptación externa NOT RUN:** no se acredita grant app-only `Sites.Selected: write`, upload desde Velo Runtime, read-back SHA-256 desde Graph, conciliación de watermark ni recuperación/replay E2E. No activar ni ejecutar el job/cron, writers Graph o sincronización general sin gate y autorización.
- **QA:** no crear bibliotecas, colecciones ni árboles QA paralelos. Cualquier canario futuro debe usar la biblioteca canónica, identificarse explícitamente como `PRUEBA` y permitir cleanup exacto verificado.
- **Power Automate:** limitar a alertas y conciliación auxiliar; no convertirlo en writer de artefactos fuente ni autoridad transaccional.
- **Fiscalidad:** no modificar módulos AEAT/Veri*Factu ni habilitar producción fiscal; conservar aislamiento `TEST_EXTERNAL`.
- **Decisión:** la capa externa está implementada parcialmente en código/documentación, pero su aceptación Runtime/tenant/E2E permanece **NOT RUN**. RELEASE global continúa **NO-GO** por los gates de reservas, TPV, persistencia, permisos y conciliación descritos en este documento.


## 2026-12-29 — Disponibilidad y fianzas de reservas

- HEAD de `main`: `a0d2abf29ead704c1621324ed20bf7a4dff6daf1`; PR #2104 fusionada. CI del SHA merge: Backend offline quality gates run `52406269809` SUCCESS y Wix platform guards run `52406269843` SUCCESS. CI del head PR también SUCCESS.
- PR #2104 muestra en `#html1.txt` el importe de fianza online recibido del backend y el saldo pendiente en salón. Incluye contrato offline y corrige el fixture dual para usar fecha local `Europe/Madrid`.
- Ventana pública: mañana a hoy +15, en `Europe/Madrid`. La vista es mensual y requiere navegación de mes si la ventana cruza el límite. La consulta de días usa `availabilityTimeSlots.listAvailabilityTimeSlots` con `timeSlotsPerDay:1`; no usa `availabilityCalendar.queryAvailability`. `DAYS_CACHE` tiene TTL 5 min.
- Limitación: los días de calendario para servicios duales se marcan por disponibilidad F1; la consulta posterior certifica F1+F2. Puede haber días marcados sin pareja dual disponible. Pendiente evaluar filtrado dual sin multiplicar consultas Wix ni exceder rate limits.
- Lectura Wix Bookings V2 read-only: 94 servicios, 7 con precio >100 EUR. Los siete tienen `deposit=false`; los siete tienen online/inPerson true y pago total anticipado desactivado. Pack Novia Completo tiene además `pricingPlan=true`, incompatible con la política actual. Tabla, importes del 30 % y acción Dashboard en [auditoría fechada](audits/2026-12-29-bookings-deposit-availability.md).
- No se modificó configuración de Wix Bookings ni CMS. El propietario debe introducir un importe fijo por servicio equivalente al 30 % en los seis servicios compatibles (Wix Bookings no admite depósitos porcentuales automáticos; [documentación oficial](https://support.wix.com/es/article/solicitud-de-wix-bookings-dep%C3%B3sitos-basados-en-porcentajes)) y decidir si Pack Novia desactiva pricing plan o queda fuera del canal online. Después debe hacerse read-back de Bookings V2.
- `#html1.txt` requiere pegado manual en Wix Editor clásico; el merge Git no prueba sincronización. No se ejecutó Runtime/E2E ni se publicaron cambios. Último fallo Runtime documentado: `SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND` (2026-12-24), no revalidado.
- **RELEASE reservas permanece NO-GO** hasta verificación de montaje Runtime, matriz autenticada simple/dual y conciliación F1/F2. No se ejecutaron cobros ni efectos externos.


## 2026-12-29 — Revalidación read-only del tenant y disponibilidad dual

- Baseline GitHub al inicio: `05b2fde1f8e537d3dd27b459033ac5a918618971`. CI de ese SHA: Backend offline quality gates run `52407220832` SUCCESS; Documentation quality run `52407220572` SUCCESS.
- GetSiteContext devuelve Marian Madrid **Published**, Editor clásico, Velo habilitado, EUR y Europe/Madrid. Esto no demuestra que el contenido de Git esté sincronizado con Wix Editor.
- Lectura Wix Bookings V2 + CMS: 94 servicios nativos, 95 registros CMS y 24 servicios F1 duales. Matriz completa 24/24 PASS en existencia de F1/F2, visibilidad, canales de pago, duración enlazada, aritmética de duración total y conjuntos de recursos staff compartidos.
- F2 tiene `hidden=true`, `payment.options.online=false`, `NO_FEE` y `clientHidden=true`. Wix devuelve `onlineBooking.enabled=true` también en F2, pero la definición oficial de `hidden` la excluye de páginas/widgets Bookings; el backend público bloquea `clientHidden=true`. No habilitar la reserva directa de F2.
- Disponibilidad nativa de Balayage Signature en ventana `2026-12-30` a `2027-01-13` Europe/Madrid: 10/15 días con disponibilidad F1; en los 10 se verificó al menos una pareja F1/F2 con el mismo staff y gap exacto de 40 minutos. El corte histórico al 31-12 no se reproduce en Bookings V2 en esta lectura. En 30-12 hubo 64 parejas válidas y 11 inicios al espaciar 30 min.
- Wix availability permite cursor hasta 1.000 resultados. El flujo de calendario usa `timeSlotsPerDay=1` para 15 días; el endpoint de slots consulta un día por llamada. Las consultas diarias observadas quedan por debajo de 1.000; no se justifica una modificación de paginación.
- Los siete servicios >100 EUR siguen sin depósito configurado; seis no tienen pricing plan y Pack Novia Completo sí. La configuración de importes fijos del 30 % y la decisión sobre pricing plan siguen pendientes de Wix Dashboard; no se modificó.
- `#html1.txt` en Git incluye el desglose de fianza tras PR #2104, pero no se sincronizó con el Editor clásico. No se pudo comprobar el montaje del iframe ni ejecutar Runtime/Playwright/E2E autenticado. La lectura web del crawler no ejecuta el widget.
- No se crearon/cancelaron reservas, no se realizaron cobros ni se cambiaron servicios, CMS, políticas o publicación. RELEASE de reservas continúa **NO-GO** hasta sincronización de widget, configuración de fianzas y E2E autenticado con conciliación F1/F2.


## 2026-12-29 — Corrección del caso simple del runner de reservas

- El workflow manual read-only de Bookings usaba por defecto `Corte Clásico` (19 EUR). La lectura nativa actual confirma `payment.options.pricingPlan=true`; la política fail-closed de `_mapServiceToDTO` deshabilita ambos canales cuando el servicio tiene pricing plan. El fixture simple no era elegible: era un defecto del runner, no una razón para relajar el backend.
- PR #2113 cambia el default a `Corte de Autor + Styling` (39 EUR), verificado en Wix como servicio visible, simple (`allowCombine=false)), sin depósito ni pricing plan, con pago presencial y tres recursos staff.
- Read-back Bookings V2 del nuevo servicio: 10 días con disponibilidad en la ventana 2026-12-30 a 2027-01-13, Europe/Madrid; 10 slots de marcador, sin paginación.
- RED: PR #2113 head inicial `6f8c839486dcb8899ad5946688f8884ff86e547a`, run Backend `52408916543` FAILURE esperado porque el workflow seguía con la ruta antigua. GREEN: head final `bc853be79e523285de4cfbfdf1bab16b7036455f`, Backend `52409133182` SUCCESS y Wix platform guards `52409133244` SUCCESS. PR #2113 fusionada por squash, merge SHA `356724d2f5be56b3ef39b875f53f9c4f84528a5e`.
- El HEAD de main consultado después fue `c3aeb19f96e70ba8c49c53ed0150a86ff966b102` (incluye un cambio TPV independiente); Backend run `52409380540` SUCCESS y Wix platform guards run `52409380515` SUCCESS.
- El workflow `.github/workflows/wix-booking-preview-readonly-runtime.yml` sigue siendo manual (`workflow_dispatch`), anónimo y read-only. No se lanzó en esta sesión; no hay una acción de despacho GitHub disponible en la integración. No crea reservas, no envía formularios y no realiza pagos.
- La ruta HTML `#html1` continúa pendiente de sincronización/inspección en Wix Editor clásico. El merge del fichero `#html1.txt` no acredita el montaje Runtime. RELEASE reservas continúa **NO-GO** hasta ejecución del workflow read-only, verificación del widget y E2E autenticado/conciliación autorizados.

## 2026-12-29 — Cierre de seguimiento de reservas y TPV

- HEAD de `main` al abrir este lote: `1d6847e1dd57ade72177d2a1938e1b48a76bd7ab`. Tras el addendum documental PR #2131, HEAD de `main`: `6fb5f5862ee867b10cba4d6163a828d454d18b36`.
- PRs integradas en este lote: #2113 (ruta simple elegible del runner read-only), #2117 (documentación), #2120 (exportación Z CSV), #2118 (controles manager por acceso), #2123 (saldos TPV de reservas NOT_PAID/PARTIALLY_PAID) y #2129 (contrato nativo de depósito parcial). Los SHA y run IDs se recogen en `docs/audits/2026-12-29-reservations-followup-closeout.md`.
- PR #2111 y #2121 cerradas como duplicadas/superadas por #2123; #2124 cerrada como superada por #2129; #2122 cerrada sin cambios productivos porque la hipótesis online-only contradice el contrato oficial Wix.
- Wix Bookings V2 read-only actualizado: 94 servicios; 7 con precio >100 EUR; los 7 tienen `deposit=false`, importe de depósito nulo, online e in-person habilitados y `fullUpfrontPaymentAllowed=false`. Seis no tienen pricing plan; Pack Novia Completo (290 EUR) sí. La causa del bloqueo >100 EUR es la configuración nativa de depósitos ausente, no un defecto del mapper. Wix exige `inPerson=true` cuando el depósito es inferior al total. Los importes fijos equivalentes al 30 % y la decisión sobre Pack Novia requieren acción del propietario en Dashboard; no se modificó configuración.
- Ventana pública verificada en código: mañana a hoy +15 en Europe/Madrid; la UI es mensual y navega de mes; método real `availabilityTimeSlots.listAvailabilityTimeSlots`, no `availabilityCalendar.queryAvailability`. La lectura nativa de Corte de Autor + Styling devolvió 10 días con slots en la ventana 2026-12-30 a 2027-01-13; no se prometen 15 días con disponibilidad.
- No se eliminó código legacy sin prueba de que esté muerto. Se confirmó que `bookingPolicyConfig.js` tiene consumidor, el cleanup de `DUAL_CACHE` protege posibles registros históricos y el mapeo de la página legacy Wix no está probado. No se encontraron llamadas ejecutables a las APIs de disponibilidad legacy citadas en la auditoría.
- PR #2131 integró el informe de seguimiento y el índice. CI de la PR: Backend offline quality gates `52411438324` SUCCESS; Documentation quality `52411438332` SUCCESS. Push CI del merge SHA `6fb5f5862ee867b10cba4d6163a828d454d18b36`: Documentation quality `52411656448` SUCCESS; Backend offline quality gates `52411656467` en ejecución al actualizar esta línea.
- No se ejecutó el workflow manual read-only por falta de acción de dispatch en la integración disponible. No se inspeccionó el iframe real `#html1`, no se pegó el fichero en Wix Editor clásico, ni se ejecutó Runtime/E2E autenticado, checkout, confirmación, persistencia/lectura posterior o conciliación.
- No se hicieron escrituras CMS, cambios Dashboard, reservas, cancelaciones, cobros, notificaciones, automatizaciones, jobs, SharePoint writers, remisiones AEAT ni publicación. **RELEASE reservas permanece NO-GO** hasta configuración de depósitos autorizada, sincronización de `#html1` y aceptación Runtime/E2E aislada.

## 2026-12-29 — Corrección del contrato nativo de depósitos Wix

- La configuración de los seis servicios con depósito fijo del 30 % quedó guardada en Wix Bookings V2 y se verificó mediante GET individual: `online=true`, `inPerson=false`, `deposit=true`, `pricingPlan=false`, `fullUpfrontPaymentAllowed=false`. Se conservaron los precios y depósitos exactos.
- Se intentó restaurar `inPerson=true` con Update Service para permitir el saldo presencial. Wix rechazó la mutación con HTTP 400 `INVALID_PAYMENT_OPTIONS`: cuando `deposit=true`, la API exige `online=true` e `inPerson=false` (request ID `1798505593.33019558154211515`). No se aplicó ningún cambio con esa petición.
- La validación en vivo contradice el texto narrativo del artículo oficial About Service Payments, que recomienda permitir pago presencial para depósitos parciales. Para el tenant actual prevalece el contrato efectivamente validado por el endpoint; el código no debe rechazar la combinación que Wix acepta.
- RED demostrado en PR #2147, SHA `f15bf1560a18364e07b5a3bc7d62e06a9ad53ab9`: Backend offline quality gates falló en Layer 1 con `case 4 online` (99/100 en `reservas.web.test.mjs`), exactamente porque el mapper exigía `inPerson=true`.
- El parche cambia el mapper para validar depósitos solo con `online=true` + `inPerson=false`, depósito fijo exacto del 30 % en céntimos, EUR, sin pricing plan y sin pago total anticipado. `inPersonPayment` continúa deshabilitado para estos servicios; el canal online publica la señal y el saldo queda sujeto a la conciliación `payNow`/`payLater` de Cart V2 y al cobro presencial por TPV.
- La corrección no demuestra checkout real, cobro ni conciliación Runtime. No se creó ninguna reserva ni se ejecutó ningún pago. `#html1` no se considera sincronizado en Wix Editor clásico hasta verificación manual.
- RELEASE reservas sigue **NO-GO** hasta verificar el flujo en Runtime/E2E autorizado, persistencia/read-back y conciliación F1/F2. AEAT/Veri*Factu permanece intacto y bloqueado en producción.

## Cierre de integración — depósito parcial Bookings V2 (2026-12-29)

- PR #2147 fusionada por squash en `d768e93d3c58f22b45526ab6522a5a173e9a03a9`; `main` quedó en ese SHA.
- CI del SHA final de `main`: Backend offline quality gates run `52421439198` SUCCESS (Layer 1, Layer 2, suite completa, tests P0, verificadores SDK y ESLint); Wix platform guards run `52421439274` SUCCESS; Documentation quality run `52421439191` SUCCESS.
- La PR pasó el mismo conjunto de checks en su SHA final `641e530d97c122ad07e9e69608efe70cff5303e9` antes de fusionarse.
- La lectura final de Wix Bookings V2 confirmó los seis servicios, precios, depósitos fijos del 30 %, `online=true`, `inPerson=false`, `deposit=true`, `pricingPlan=false` y `fullUpfrontPaymentAllowed=false` (6/6 PASS).
- El resultado acredita integración Git, CI offline y read-back de configuración Wix. No acredita creación de reserva, checkout, cobro, Runtime/E2E, montaje de `#html1`, persistencia ni conciliación F1/F2. RELEASE reservas continúa **NO-GO** hasta esas pruebas.


## 2026-12-29 — Estilo y proporciones de componentes HTML

- PR #2149 fusionada en `34e5a0f857d0dd9cdcf5f4971ad7a4f201ee165f`.
- Los cinco componentes versionados (`#html1.txt`, `#html2.txt`, `#htmlTPV.txt`, `#htmlAdmin.txt`, `#htmlWidgetCustomService.txt`) declaran Avenir Light con fallback Avenir Next/Avenir/sans-serif y visualización en mayúsculas.
- `#html1.txt` ajusta proporciones de cabecera y columnas reserva/resumen, espaciado de paneles e imagen resumen, manteniendo el apilado responsive.
- Verificación de diff: los cinco `body` y los cinco scripts inline permanecen idénticos a la base; solo se añadieron bloques CSS en `head`. Se añadieron tests contractuales para tipografía y proporciones.
- CI del SHA de PR `b02919991f461e839eb5c72e4835ddd993b7613a`: Backend offline quality gates run `52435629904` SUCCESS; Wix platform guards run `52435629882` SUCCESS.
- CI post-merge del SHA exacto de `main`: Backend offline quality gates run `52435812670` SUCCESS; Wix platform guards run `52435812716` SUCCESS.
- **Pendiente manual:** copiar los cinco artefactos completos al contenido de sus respectivos componentes HTML en Wix Editor clásico. GitHub no sincroniza estos widgets; no se ha modificado ni publicado Wix.
- La fuente Avenir Light no se ha embebido: su uso exacto depende de que esté instalada en el dispositivo. Para uniformidad entre plataformas se necesita webfont con licencia.
- No se ha comprobado el renderizado Runtime ni el montaje de `#html1`; la última evidencia documentada registraba `iframeElementCount=0`. La aceptación de reservas sigue **NO-GO**.
- No se alteraron scripts, backend, datos, pagos, permisos, TPV ni AEAT/Veri*Factu.


## 2026-12-29 — Limpieza de CSS obsoleto en widgets HTML

- PR #2152 consolida el layout responsive de `#html1` dentro de `mm-viewport-layout` y elimina el override separado de proporciones.
- Se retiran reglas antiguas de posicionamiento de la cuadrícula interior que fijaban el calendario en la segunda columna tras cambiar la rejilla a una sola columna; podían crear una columna implícita.
- Se eliminan solicitudes de Google Fonts no usadas en `#html1`, `#html2` y `#htmlWidgetCustomService`.
- Auditoría estática de selectores: cero candidatos sin referencias en HTML/JS; no se borraron reglas con uso no demostrado.
- Comparación de contenido: cuerpos y scripts inline de los cinco widgets sin cambios. Tests nuevos cubren el layout consolidado y las fuentes remotas retiradas.
- La sincronización manual de los cinco componentes al Wix Editor clásico y su validación visual Runtime siguen pendientes. No se ha publicado ni alterado la configuración productiva.


## Cierre de limpieza visual HTML — integración Git y evidencia Runtime pendiente (2026-12-29)

- PR #2152 fusionada en `main` como `b9ad5770adfbc25655a2ac03de0ed4556bdcde52`; PR #2149 mantiene los cambios de tipografía/proporciones originales.
- CI de PR #2152: Backend offline quality gates, Wix platform guards y Documentation quality SUCCESS en el SHA final `4e607e2490354967e941bb9202535b75810eaf9d`.
- CI post-merge del SHA exacto de `main`: Backend run `52440047515` SUCCESS; Wix platform guards `52440047452` SUCCESS; Documentation quality `52440047332` SUCCESS.
- Los cinco cuerpos HTML y scripts inline siguen idénticos respecto de la base; se eliminaron únicamente overrides CSS obsoletos y cargas remotas de fuentes no usadas.
- Wix `GetSiteContext` confirma el sitio Published, Editor clásico y Velo Enabled. No hay cambio Wix asociado a este merge.
- Wix Help Center documenta que el código de un HTML embed existente se actualiza manualmente en el Editor: seleccionar el elemento, **Enter Code**, pegar HTML y **Apply**. No se encontró endpoint REST soportado para actualizar el código del iframe de página; el API Custom Embeds no es equivalente.
- **Pendiente para completar el objetivo visible:** copiar los cinco ficheros versionados a los elementos correspondientes en Wix Editor clásico y comprobar el renderizado en Preview/Runtime. Hasta entonces, el cambio está consolidado en Git, no en la web publicada. No publicar sin aceptación visual.


## 2026-12-29 — Integración PR2/PR3 y consolidación de lectores/exportaciones

**Baseline Git verificado:** `main` en squash SHA `aded1a04170e674bd324caa369934fb51612c9c0`. La secuencia incluye PR #2154 (squash `c1d81a3e504ad80341993c62c7b8563d7958fc84`) y PR #2157 (squash `aded1a04170e674bd324caa369934fb51612c9c0`).

### PR2 — TPV, cierres Z y lectores
- `CajaActual.bizumAmount` es el acumulador de Bizum; no se mezcla con `otherAmount`.
- La fuente de cierres Z para la exportación documental es `MovimientosCaja`, filtrada por `movementType=TPV_TICKET_Z` y `payloadFiscal.logicalCollection=TPV_LOGICAL_TICKET_Z`. `HistoricoCierresZ` permanece histórico de solo lectura.
- `readMovementField` conserva la semántica de null cuando `taxValuesNotApplicable=true` y resuelve los campos físicos declarados NIF/IRPF. TPV export y SharePoint sync consumen el helper canónico.
- Eliminada la rama de inserción inalcanzable de `HistoricoCierresZ`; la política de escritura continúa denegando esa colección.
- PR #2154, head final `87ec28b723f4414a71fe44d5fa9cf91dc8ee588e`; Backend offline quality gates run 52463666585 SUCCESS; Wix platform guards run 52463666492 SUCCESS. Squash `c1d81a3e504ad80341993c62c7b8563d7958fc84`.

### PR3 — paginación y CSV fiscal
- `readExecutionTraces` permite hasta 100 páginas de 100 registros (10.000 máximo); `cleanupSyntheticExecutionTraces` conserva su límite independiente de 20 páginas. Ambos fallan cerrado si el DAL indica más páginas.
- `getLibroRegistroFacturasExpedidasCsv` queda conectado como acción `FISCAL_BOOK_CSV` en la página de administración y como `FISCAL_BOOK_EXPORT` en el controlador TPV. El contenido CSV se genera en el agregador fiscal canónico; no se añaden writers fiscales.
- PR #2157, head final `7be6937042259af9f2f2d80b3edd796fa325ebcc`; Backend offline quality gates run 52463985476 SUCCESS; Wix platform guards run 52463985513 SUCCESS. Squash `aded1a04170e674bd324caa369934fb51612c9c0`.

### Gates y límites
- Ambos lotes superaron CI offline en el SHA exacto de cada PR. Los workflows post-merge iniciales del SHA de main fueron cancelados y se solicitaron reejecuciones de sus jobs; el resultado final de esas reejecuciones se registra por separado cuando termine.
- No se ejecutó ni se acredita Wix Runtime, Preview/Test Site, E2E autenticado, lectura/escritura real CMS, sincronización manual de componentes HTML, SharePoint Graph, cobros, notificaciones ni remisiones AEAT.
- AEAT permanece `TEST_EXTERNAL`; `AEAT_TPV_FISCAL_WRITES_ENABLED=false`; producción fiscal bloqueada. SharePoint sync permanece deshabilitado. No se modificaron secretos ni permisos.
- **RELEASE: NO-GO** hasta completar aceptación Runtime/E2E, persistencia/read-back, conciliación y validación de interfaces en Wix Editor clásico.

Detalle y evidencias: [auditoría de integración PR2/PR3](audits/2026-12-29-pr2-pr3-integration.md).


## 2026-12-29 — Corrección del discriminador físico de cierres Z

- PR #2162 integrada por squash: `a88502ba765b48c37c55c794fa00cac7f3218acc`. Head probado: `faae80aee0d174154f1312b2fade9e6a18214c6f`.
- Corrección: el filtro de `MovimientosCaja.movementType` usa el discriminador físico `TPV_TICKET_Z`, junto con `payloadFiscal.logicalCollection=TPV_LOGICAL_TICKET_Z`. El valor `CIERRE` no es el discriminador persistido de ese ledger; la prueba contractual se alinea con el esquema físico real.
- Backend offline quality gates run 52465219954 SUCCESS; Wix platform guards run 52465219938 SUCCESS en el SHA exacto de PR.
- La sincronización SharePoint sigue deshabilitada; el cambio corrige el filtro en código y tests, no ejecuta uploads ni valida Graph/ACL Runtime.
- PR #2159 (recuperación interna de cobro pendiente) y PR #2165 (auditoría documental) continúan abiertas en la última lectura; no forman parte del merge PR #2162.
- RELEASE continúa **NO-GO** por aceptación Runtime/E2E pendiente.


## 2026-12-29 — Integración final de lectores TPV

- Baseline de código al iniciar esta actualización: `main@d4f5a3a4c83a19f2beb59148126ffee7c58b21d1`.
- PR #2169 integrada por squash `14b2b7b5397ac81046f7f82abe73c1bfd6527815`; head probado `0f4f9cc5f431d7ce71a0d39c029040bb09ada350`. Backend offline quality gates run 52466199951 SUCCESS; Wix platform guards run 52466199940 SUCCESS.
- `tpvRepository.js` ahora consume `readMovementField` para el discriminador físico, timestamp, hash, NIF e IRPF; preserva null fiscal si `taxValuesNotApplicable=true`. La prueba contractual `TPV-REPOSITORY-READERS-01` cubre el cableado.
- Con PR #2169 quedan cubiertos los cuatro lectores objetivo: `tpvRepository.js`, `tpvExport.web.js`, `cajas.web.js` y `sharePointSync.js`. El filtro documental de cierre usa `TPV_TICKET_Z` + `TPV_LOGICAL_TICKET_Z` (PR #2162).
- PR #2171 fue cerrada sin merge. La propuesta sucesora #2176 permanece en Draft; no se integra ni activa: `jobs.config`/cron y la recuperación automática requieren autorización explícita del propietario.
- No se ejecutó Runtime Wix, E2E autenticado, checkout/cobro real, SharePoint Graph ni remisión AEAT. **RELEASE: NO-GO.**


## 2026-12-29 — Estado de recuperación de cobros pendientes

- PR #2168 integrada por squash `5ad3e0b4c88a94b89847590b6f4abb8741bed851`: elimina el punto de entrada interno no consumido que PR #2159 había añadido. El core interactivo y el WebMethod STAFF permanecen; no se introduce recuperación automática.
- PR #2171 fue cerrada sin merge. La propuesta sucesora #2176 está en Draft y sigue sin autorización para habilitar jobs y escrituras de recuperación sobre dominios TPV. No se ha ejecutado ningún job nuevo.
- El estado de producción sigue sin cambios: no se realizan capturas/pagos externos, SharePoint sync ni remisiones AEAT. **RELEASE: NO-GO.**


## 2026-12-29 — Revisión histórica de commits y deuda de código

- Baseline inicial auditada: `main@083f7919167f74efbaf5b3dbdcece676fdc36dec`; PR #2173 se integró después en `main` mediante squash `7f06391b44ccbaee51bdba2559a0bac7b7cca41f`.
- PR #2173: Backend offline quality gates SUCCESS y Wix platform guards SUCCESS sobre head `e5e97d6a9bc4cae0155e35db06a6d439c4fba874`; reader físico extraído a módulo puro y reexportado por `data.js`.
- PR #2177 integrada por squash `2b93f4938971f636f3d755bd0370ba6b7d182a8b`. CI post-merge: Backend offline quality gates run `52467997428` SUCCESS; Wix platform guards run `52467997421` SUCCESS; Documentation quality run `52467997506` SUCCESS.
- PR #2171 está cerrada. La propuesta sucesora #2176 permanece en Draft y no se autoriza `systemActorId`, cron ni recuperación TPV automática.
- Se conservan `assertHistoricoCierresZ`/hook CMS, `latestTpvSession` (consumido por `latestOpenTpvSession`), histórico append-only y el límite de cleanup de trazas independiente del lector.
- Detalle: [auditoría histórica de commits y deuda](audits/2026-12-29-code-debt-history-review.md). RELEASE continúa **NO-GO**; no hubo escrituras externas ni aceptación Runtime.


## 2026-12-29 — actualización tras integración del reader físico

- PR #2173 integrada por squash `7f06391b44ccbaee51bdba2559a0bac7b7cca41f`; Backend offline quality gates y Wix platform guards SUCCESS en el head probado.
- PR #2177 mantiene la limpieza JSDoc/tests; checks de código SUCCESS en `881b622e5df83ca89ab4c09989e5ad4a095498af`. El commit documental posterior requiere validar su SHA final antes de merge.
- PR #2176 se mantiene Draft: job horario de recuperación TPV y bypass SYSTEM requieren autorización explícita; no integrado ni ejecutado.


## 2026-12-29 — Cierre de limpieza histórica y CI post-merge

- HEAD de `main`: `2b93f4938971f636f3d755bd0370ba6b7d182a8b`.
- PR #2173 integrada (`7f06391b44ccbaee51bdba2559a0bac7b7cca41f`): extracción del reader físico `readMovementField`; Backend offline y Wix platform guards SUCCESS sobre el head probado.
- PR #2177 integrada (`2b93f4938971f636f3d755bd0370ba6b7d182a8b`): eliminación del JSDoc huérfano, corrección de mensajes de tests y auditoría histórica de deuda.
- CI post-merge del HEAD integrado: Backend offline quality gates `52467997428` SUCCESS; Wix platform guards `52467997421` SUCCESS; Documentation quality `52467997506` SUCCESS.
- PR #2176 permanece Draft y no integrada; recuperación TPV programada, identidad SYSTEM y cron requieren autorización específica. **RELEASE: NO-GO** por aceptación Runtime/tenant/fiscal pendiente.
