# Handoff — Business Coach educativo · 2027-01-02

## Estado confirmado

- Implementación integrada en `main`: `77133db7fb441777e14aa6a64f5a146a7dd45635` vía PR #2444.
- Widget afectado: `#htmlAdmin.txt`. La navegación incluye Resumen, TOPS, Finanzas, Marketing, Actualidad, Aprende, Ideas y Fuentes; las áreas operativas Caja, Fiscal y Documentos permanecen separadas.
- UI: tarjetas didácticas con estado de fuente; gráfica de barras para comparar ventas TPV brutas de dos periodos de 30 días; seis lecciones introductorias.
- Seguridad de presentación: valores dinámicos mediante DOM `textContent` y anchuras de barra acotadas; sin `innerHTML` para los datos de la gráfica.
- CI PR head `eb1ffc361d6311b3bf67d8e64fefeb229fbe2352`: Backend, platform guards y Documentation SUCCESS.
- CI post-merge para `main@77133db7...`: pendiente en el momento de este handoff.

## Límites operativos

- El widget aún no está sincronizado ni inspeccionado en Wix Editor/Preview. El sitio continúa en Draft; no afirmar que el cambio esté visible en Runtime.
- Los TOPS son tarjetas de análisis futuro, no rankings ya calculados. No mostrar ingresos de reservas online, ventas Stores, clientes recurrentes, ocupación o campañas hasta implementar y probar sus lectores.
- No calcular margen, beneficio, punto de equilibrio, rentabilidad por hora, CAC o ROI sin costes, horas, gastos y atribución validados.
- No cambiar AEAT/Veri*Factu, caja, TPV, reservas, precios, CMS, notificaciones ni automatizaciones en este lote.

## Siguiente trabajo recomendado

1. Confirmar CI post-merge del SHA `77133db7...`.
2. Preparar lectores de reporting solo lectura: Bookings V2 con F1 como unidad comercial y F2 excluida del recuento; líneas de ventas y productos; recurrencia agregada; capacidad ofertada; costes y gastos; atribución de campañas.
3. Para cada nuevo KPI, exigir fuente, periodo, denominador, cobertura, exclusiones y prueba de privacidad antes de activarlo.
4. Cuando la ruta de sincronización GitHub → Editor esté verificada, revisar el diff exacto de `#htmlAdmin.txt` y ejecutar inspección visual autenticada en Preview; no publicar sin autorización independiente.

---
# HANDOFF OPERATIVO — 2027-01-02 · MAIN 5405216

## Baseline confirmado
- Repositorio: `nachoortegazgz/marianmadridz`, rama `main`.
- HEAD: `54052160a78ddb64f024eb9a4a11af15e9fcf110`.
- PR #2436 (plan oficial VeriFactu) y #2438 (evidencia QA PRUEBA / reschedule gate) integradas.
- PR #2440 integrada por squash en `54052160a78ddb64f024eb9a4a11af15e9fcf110`. Checks sobre el head `fefe62d90b6e843fc7ff35e8dc0c9e6b5fae283a`: Backend quality gates, platform-guards y Markdown local links SUCCESS. Incluye correlación exacta del target F1/F2, recurso y servicio, pruebas positivas/negativas y normalización de offsets Europe/Madrid.
- PR #2441 (handoff documental basado en el main anterior) queda supersedida por esta actualización basada en el main nuevo; no fusionar la rama antigua.
- Post-merge CI de `main@5405216`: Backend offline quality gates run 53244087760 SUCCESS; Wix platform guards run 53244087818 SUCCESS.
- Wix: Draft, Editor clásico, Velo activo; Bookings/Payments/Stores V3/Members/Invoices V1 instalados.
- Riesgo de catálogo: dos PATCH CMS actualizaron la familia nueva Alisado para alinearla con Bookings F1 45/F2 85; la familia legacy sigue F1 45/F2 55 y también está alineada. Draft no aísla CMS/Wix Apps, por lo que los cambios pueden ser visibles en LIVE. Falta decisión del propietario sobre coexistencia de ambas ofertas; no revertir, ocultar ni repetir sin autorización.
- CajaActual: 1 singleton CAJA_PRINCIPAL, CERRADA/ESTADO CERO (todos los importes, contadores y diferencia 0; INITIAL_STATE/NONE; sin cashMovementId). MovimientosCaja, TransaccionesTPV e HistoricoCierresZ: 0. Solo read-back; no prueba Runtime.
- RELEASE NO-GO. Runtime/E2E y aislamiento de CMS no acreditados.

## Estado de pruebas y anotaciones
- CitasF2: 22/25 filas de identidad de test exacta marcadas `recordNature=PRUEBA`; read-back 22/22 y total 25 conservado.
- Dos parejas Alisado futuras PRUEBA usan la familia nueva (F1 45/F2 85 en Bookings y CMS), pero sus reservas existentes conservan F1 50/55 y F2 55 min; F1.end→F2.start mantiene el gap de 20 min. PR #2440 corrige correlación de eventos con journal/destino exacto; no tocar slots hasta Runtime E2E y decisión del propietario sobre migrar reservas existentes.
- 19 casos CANCELED/PAID sin proyección y 19 alertas OPEN; clasificación financiera pendiente. Coincidencia exacta de email con cuenta test: 15/19 alertas marcadas `payload.data.recordNature=PRUEBA` (read-back 15/15); 4 no-test sin marcar. El marcador no demuestra ausencia de fondos ni cierra alertas. Seis pedidos POS (5 PAID, 1 FULLY_REFUNDED), cuatro pedidos y 13 reservas sin pedido no clasificados. No inferir ni crear asientos.
- Siete automatizaciones ACTIVE protegidas; dos alertas de privacidad SharePoint y dos alertas Z nocturnas abiertas.

## Próxima acción concreta
PR #2440 está integrada y la CI post-merge de main terminó SUCCESS. Próxima acción: fusionar este handoff documental cuando pasen sus tres checks y después continuar con P0 de caja/compensaciones/webhook/automatizaciones en modo read-only. Resolver aislamiento Wix antes de Runtime E2E.

## Prohibiciones vigentes
No publicar Wix, no mutar reservas F1/F2 por separado, no ejecutar cobros/capturas/devoluciones, no alterar CajaActual/ledgers, no activar automatizaciones/jobs/notificaciones, no escribir SharePoint, no remitir AEAT. El plan VeriFactu permanece documental y fail-closed.

Detalle: [STATE-NOW](STATE-NOW.md) y [cierre de sesión 2027-01-02](audits/2027-01-02-session-close.md).

---

# HANDOFF OPERATIVO — 2027-01-02 · MAIN 2ce94c3

## Reentrada verificada
- Repositorio nachoortegazgz/marianmadridz, rama main, HEAD 2ce94c30db118e473c544adf7d3c82037ea12246 (PR #2412 integrada).
- CI PR #2412: Backend, Wix platform guards y Documentation SUCCESS sobre 54902cdc8f1c5eedbd5751b2a51e64e7404d8a78.
- Wix Draft; CMS compartido; miembro QA APPROVED, roles TPV y ACL de página no verificados.
- TPV #2400 retry navegación integrado (Runtime NOT RUN); #2405 CSS responsive integrado (visual Preview NOT RUN); TPV-09 offline no equivale a Runtime.
- SharePoint lectura marian@: 2027/01 vacía, 2026/12 con 3 elementos, listas MM_Integration SIMULACRO/QA; no writer Runtime.
- AEAT fail-closed. RELEASE NO-GO. No reset CajaActual, Bookings writes, cobros, notificaciones, Graph writers, jobs ni remisiones AEAT.

## Próxima acción concreta
Operador en Wix Editor autenticado: ejecutar wix-preview-readonly-battery.yml con expected_site_state=draft; revisar artefacto, navegación TPV, ACL/roles y capturas responsive 1366×768 y 1100×640. No ejecutar workflow TPV write ni publicar.

---

# HANDOFF OPERATIVO — 2027-01-02 · MAIN 54e09f4

## Reentrada verificada
- Repositorio nachoortegazgz/marianmadridz, rama main, HEAD 54e09f413344663821cd6dfaaf788c48e19644b0.
- Grafos de trazabilidad y matriz E2E reconciliados con Wix Draft por el commit 54e09f4; auditoría live 2027-01-02 integrada.
- Wix Draft; CMS compartido; miembro QA APPROVED, roles personalizados TPV y ACL de página no verificados.
- TPV #2400 retry navegación integrado (Runtime NOT RUN), #2405 CSS responsive integrado (visual Preview NOT RUN), TPV-09 offline no equivale a Runtime.
- SharePoint lectura marian@: 2027/01 vacía, 2026/12 con 3 elementos, listas MM_Integration SIMULACRO/QA; no writer.
- AEAT fail-closed: TEST_EXTERNAL, escrituras fiscales TPV false, comunicaciones externas false, aprobación producción false.
- RELEASE NO-GO. No reset CajaActual, Bookings writes, cobros, notificaciones, Graph writers, jobs ni remisiones AEAT.

## Próxima acción concreta
Operador en Wix Editor con sesión autenticada: ejecutar wix-preview-readonly-battery.yml con expected_site_state=draft; revisar artefacto, navegación TPV, ACL/roles y capturas responsive 1366×768 y 1100×640. No ejecutar workflow TPV write ni publicar.

---

# HANDOFF OPERATIVO — 2027-01-02 · main 6f9a0bc

## Reentrada verificada
- Repositorio: `nachoortegazgz/marianmadridz`, rama `main`, HEAD `6f9a0bc973da68f214271c4159624fa914ba399f`.
- PR abiertas: 0. PR #2405 y #2406 integradas; HEAD posterior es un commit documental de identidad TPV.
- CI: PR #2406 con Backend/platform-guards/Documentation SUCCESS sobre su head; post-merge main Backend/Documentation SUCCESS. En el HEAD actual, Backend run 53216914545 y Documentation run 53216914441 SUCCESS. Platform guards no corre en push de cambios solo documentales por el filtro de paths. El commit-status endpoint del HEAD muestra solo Markdown local links=success.
- Wix MetaSite continúa Draft. CMS es compartido; no hay autorización para reset ni E2E de escritura.
- SharePoint marian@: 2027/01 vacía; 2026/12 con 3 elementos; listas MM_Integration con registros SIMULACRO/QA. ACL carpeta Integrantes read. No se alteró nada.
- AEAT sigue fail-closed en código: TEST_EXTERNAL, escrituras TPV=false, comunicaciones externas=false, PRODUCTION_APPROVED=false.

## Trabajo de código ya integrado
- A1 navegación Preview (#2400): integrado y testado offline; Runtime autenticado NOT RUN.
- A2 bootstrap canónico CajaActual: integrado; lock, singleton fijo, Date dinámico, importes cero/CERRADA y read-back. No sustituir el singleton real compartido.
- A3 TPV-09: test persistente offline con apertura real WebMethod, tres cobros secuenciales, read-back y cierre Z; no Runtime Wix.
- Responsive TPV #2405 integrado, CSS-only. Layout contractual desde 1100×640; validación visual Preview pendiente.
- Identidad/roles: código y tests contractuales ya presentes en main; asignaciones efectivas del miembro QA y ACL nativa de página siguen sin verificar.
- Issues abiertas relevantes: #525, #290, #416, #523, #520, #1210, #1204, #2254, #2236, #1616, #1918, #522 y #2255.

## Bloqueos / no expuesto
- Wix Editor: comparación byte a byte de los cinco HTML, ACL de páginas y roles TPV efectivos; la consulta de miembros no expone roles personalizados.
- Wix Preview: no hay herramienta de navegador/dispatch de workflows disponible en esta conexión; ejecutar batería read-only manualmente con sesión autenticada.
- SharePoint: ACL/índices únicos de listas, herencia de listas, append-only y version limit no expuestos por el conector.
- Entra ID global, Security Defaults, Break Glass y appRoleAssignments requieren admin@ / consola Entra.
- No ejecutar reset CajaActual, workflows TPV write, pagos, reservas, automatizaciones, notificaciones, Graph writers ni AEAT.

## Próxima acción
Operador en Wix Editor: ejecutar `wix-preview-readonly-battery.yml` con `expected_site_state=draft`; verificar navegación TPV, roles/ACL y responsive en 1366×768 y 1100×640; registrar capturas y resultado. Mantener RELEASE **NO-GO** hasta aceptación Runtime/E2E y conciliación.

Detalle y evidencia: [auditoría live 2027-01-02](audits/2027-01-02-live-revalidation-and-handoff.md) · [STATE-NOW](STATE-NOW.md).

---

# HANDOFF OPERATIVO — 2027-01-01 · MAIN cd3fbb6

## Estado verificado
- Repositorio: `nachoortegazgz/marianmadridz`, rama `main`, HEAD `cd3fbb62685803ac921e4a917ab297dd9f63888d`.
- PR #2397 (auditoría grafos), #2399 (gate AEAT fail-closed) y #2400 (navegación TPV Preview) integradas.
- PR #2399: Backend quality gates, Wix platform guards y Documentation quality SUCCESS; post-merge backend quality y platform guards SUCCESS.
- PR #2400: Backend quality gates, Wix platform guards y Documentation quality SUCCESS en el SHA probado; merge confirmado. La navegación Runtime aún no se ha repetido.
- Wix Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`: estado Draft. El CMS sigue siendo el plano compartido LIVE.
- AEAT en código main: `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false`, `PRODUCTION_APPROVED=false`, `TEST_EXTERNAL`. Módulos oficiales AEAT intactos.
- CMS: CajaActual=1 OPEN/300 EUR, environment OPERATIVO, sin PRUEBA; MovimientosCaja=1 qa-evidence/25 EUR con metadata synthetic pero sin PRUEBA estándar; TransaccionesTPV=14 simulated sin PRUEBA reconocible; CitasF2=25 sin PRUEBA reconocible; ControlOperativo=200; AeatFiscalLedger=0; AeatFiscalOutbox=0.
- Web pública: el dominio sigue sirviendo la versión publicada; Members muestra `Bobby Fitness Studio` y la página legal mantiene marcadores de plantilla/ODR retirado.

## Decisión
**RELEASE NO-GO.** No resetear CajaActual ni ejecutar E2E de escritura. El singleton está declarado OPERATIVO y el workflow TPV controlado escribe en CMS compartido. No inferir naturaleza PRUEBA por `simulated`, fecha o `qa-evidence`.

## Siguiente acción
1. Sincronizar y verificar byte a byte el código de `main` en Wix Editor (Velo), sin publicar.
2. Ejecutar `wix-preview-readonly-battery.yml` autenticado para validar la navegación TPV tras PR #2400.
3. Obtener autorización explícita y reconciliación operativa del singleton CajaActual antes de cualquier inicialización o anotación.
4. Regularizar los registros históricos con marcador PRUEBA solo si se confirma que son fixtures y mediante procedimiento que preserve original/auditoría; no reescribir ledgers a ciegas.
5. Corregir y probar la persistencia/read-back de la anotación `human_annotation` en `ControlOperativo`.
6. Tras gates de caja, cliente QA, ventana reservada, automatizaciones/notificaciones y AEAT fail-closed, ejecutar E2E controlado con anotación `PRUEBA-AAAAMMDD-XXXXXXX`.

No se ejecutaron escrituras Wix, cobros, notificaciones, automatizaciones, jobs, SharePoint Graph, remisiones AEAT ni publicación.

---

> **Snapshot histórico:** este handoff refleja el corte post PR #2310/#2308 (HEAD `bbc9f084...`). El estado actual y las decisiones posteriores están en [STATE-NOW](STATE-NOW.md) y [REALITY](../REALITY.md). En particular, la decisión de PR #2337 (default-off) fue supersedida por autorización explícita del propietario el 2027-01-01; PR #2374 eliminó el latch global y está integrada en main. Consultar STATE-NOW para aceptación Runtime.

# HANDOFF OPERATIVO — 2026-12-31 · CORTE POST PR #2310 / #2308

## Estado GitHub
- Repositorio: `nachoortegazgz/marianmadridz`, rama `main`.
- HEAD revalidado: `bbc9f084e6f1972b7db549257889d8b9f7c4374a` (merge PR #2308; incluye #2310 en padre `b1c96bafeafc5cde1f2ab941936f159f307fd3d9`).
- PR #2310 integrada; PR #2308 integrada. Búsqueda GitHub de PR abiertas: **0**.
- CI en main HEAD: Backend quality gates, platform-guards y Markdown local links **SUCCESS**. PR #2310 head y merge SHA: los tres checks **SUCCESS**.
- Estos checks son evidencia offline/estática; no acreditan Runtime Wix, ACL efectiva, despliegue, Graph ni E2E.
- Issues abiertas observadas: 32. RELEASE: **NO-GO**.

## Trabajo consolidado
- TPV #2310: ACL nativa Wix como único filtro de acceso/visibilidad de página; HTML sin gating de rol/capacidad. Guards de WebMethods permanecen en backend; precondiciones operativas de sesión/quote/importe siguen aplicando.
- TPV #2309: teclado numérico accesible, interfaz táctil modular y conciliación contractual.
- SharePoint: sincronización general autorizada por el propietario; PR #2374 eliminó el latch global y está integrada; cron horario delega en runner incremental. Se mantienen privacidad/proyección, permisos Graph, lock, idempotencia, CAS y gate independiente `EXECUTION_TRACES_SYNC_ENABLED=false`.
- No se ejecutaron cobros, devoluciones, cierres Z, sincronización Graph real, cambios ACL/secretos, automatizaciones ni publicación Wix en esta fase.

## Validación externa
- Wix Editor/Runtime, ACL efectiva por tipo de cuenta, sincronización Git→Editor, accesibilidad con lector real y E2E TPV: **NOT RUN / pendientes**.
- SharePoint app-only Runtime, ACL/grant efectiva, upload/read-back hash y conciliación E2E: **NOT RUN / pendientes**.
- No se consultó tenant en este corte; evidencias históricas mantienen su fecha y no se presentan como revalidación.
- Branch protection/required checks: no verificado; consulta previa devolvió HTTP 403.

## Pendientes críticos
- P0 #525/#416 integridad CajaActual, CAS y compensaciones; #290 claims webhook; #520 historial/efectos de automatizaciones.
- P0 #1212/#1210/#1204 checkout y lifecycle F2/Cart V2 en entorno no productivo aislado.
- P1 #1616 aceptación de roles/ACL TPV Runtime; #2254 privacidad Members; #2255 sincronización visual Wix Editor; #1918 pagos offline/mixtos.
- P1 #210 branch protection; #173 SharePoint/Graph y conciliación de documentación heredada.
- P2 #1931 SDK/lockfile y catálogo legado, sin purgas sin read-back.

## Continuidad
- Fuente de estado vivo: [STATE-NOW](STATE-NOW.md).
- Release sigue **NO-GO** hasta aceptación Runtime/E2E, read-back y conciliación.
- Siguiente lote: validación externa read-only Wix y M365 cuando la cuenta/sitio objetivo esté inequívocamente seleccionado; después pruebas E2E únicamente en entornos aislados y autorizados.

---

## Snapshot histórico del handoff 2026-12-30

# HANDOFF OPERATIVO — 2026-12-30

## Objetivo activo

Mantener el MVP profesional seguro y verificable, cerrando P0/P1 sin activar pagos, automatizaciones, writers externos, permisos sensibles ni publicación. El objetivo comercial sigue **NO-GO** hasta aceptación Runtime/E2E.

## Último SHA

- Repositorio: `nachoortegazgz/marianmadridz`, rama `main`.
- Último SHA de main: resolver en vivo desde GitHub. Baseline de aplicación validado antes del PR documental #2270: `602e89e1ee5fd1d6770a95005022a00401c40dba` (no es el HEAD actual).
- PR abiertas: consultar GitHub en vivo.
- CI post-merge: Backend quality gates SUCCESS [52858315877](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52858315877).
- Layer 1: 62 suites / 854 PASS; Layer 2: 42 suites / 431 PASS; suite offline y 114 unit tests PASS; npm ci, npm audit, validadores Wix SDK y ESLint PASS.
- NPM audit: 0 HIGH, 0 CRITICAL, 7 MODERATE. El resto se mantiene en #1931 sin overrides fuera de rango Wix.
- Wix GetSiteContext: Draft, Editor clásico, Velo enabled. El propietario confirma conexión a `origin/main` y sincronización automática; no reconectar ni desconectar.

## Trabajo realizado

1. PR #2265: Cart V2 abandonado queda fail-closed; no cancela F1/F2 por una lectura NOT_PAID puntual ante riesgo de liquidación tardía.
2. PR #2267: retirado `confirmOrDeclineBookingElevated` del flujo eCommerce; alerta deduplicada si F2 no está nativamente CONFIRMED.
3. PR #2269: `js-yaml` 4.3.3 y auditoría npm habilitada también en PR.
4. Issue #523 cerrada tras read-back 18/18 CitasF2 vs Bookings V2, cinco cancelaciones con marker y 394 reservas nativas inventariadas.
5. Issues #1204, #1210, #416, #290, #520, #2254, #2255, #210, #1616 y #2236 actualizadas con evidencia y bloqueos actuales.
6. Revalidación de flags AEAT, SharePoint, trazas y fichajes: todos los writers permanecen deshabilitados.

## Evidencias

- [PR #2265](https://github.com/nachoortegazgz/marianmadridz/pull/2265), [PR #2267](https://github.com/nachoortegazgz/marianmadridz/pull/2267), [PR #2269](https://github.com/nachoortegazgz/marianmadridz/pull/2269).
- [CI post-merge main](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52858315877).
- [Auditoría de ejecución 2026-12-30](audits/2026-12-30-execution-revalidation.md).
- Automations V2: 166 leídas; 12 ACTIVE / 154 INACTIVE; dos Agent Maker programadas siguen INACTIVE.
- Members: FullData/PublicData read=ANYONE con campos sensibles; no se leyeron registros ni valores.
- CMS: CajaActual 0; MovimientosCaja 1 sintético QA no proyectado; ControlOperativo 169; 5 compensaciones CANCEL_BOOKING COMPLETED, 0 PENDING_RECOVERY.
- WEBHOOK_CLAIM: 29; 27 COMPLETED y 2 FAILED_RETRYABLE. No replay.
- CitasF2: 18 proyecciones; 13 CONFIRMED, 5 CANCELED; 18/18 coinciden con Bookings V2. Cinco cancelaciones con marker.
- Inventario Bookings V2: 394; 379 CANCELED, 13 CONFIRMED, 2 CREATED demo=true. No se modificaron reservas.

## Tareas pendientes

- P0 #1212: conseguir checkout Bookings no productivo aceptado por Wix.
- P0 #1210: resolver lifecycle F2 online sin APIs de confirmación prohibidas; probar disponibilidad F2.
- P0 #1204: pago tardío Cart V2 y conciliación Runtime.
- P0 #525: CajaActual ausente; CAS/read-back/concurrencia requieren entorno aislado.
- P0 #416: caja/compensaciones; CajaActual ausente y trazabilidad histórica incompleta.
- P0 #290: recuperar de forma controlada los dos claims FAILED_RETRYABLE.
- P0 #520: inspeccionar run history y las 12 automatizaciones activas sin dispararlas.
- P1 #2254: privacidad de campos Members desde Dashboard.
- P1 #2255: read-back visual de cinco HTML Components y cuatro Custom Embeds.
- P1 #210: ruleset/branch protection con permisos admin.
- P1 #1616: RBAC TPV Runtime.
- P1 #2236: My Bookings F1-only.
- P2 #1931: actualización Wix SDK/i18next compatible; siete moderados actuales.
- P1 #1918: persistencia/retry/read-back Runtime de pagos offline/mixtos.
- Otros issues abiertos permanecen abiertos; consultar la lista viva de GitHub antes de repriorizar.

## Bloqueos

- Sitio Wix en Draft; no hay Runtime/E2E comercial validado.
- No se ha acreditado un checkout Bookings no productivo.
- CajaActual no existe en el tenant consultado.
- Members FullData/PublicData tienen read=ANYONE; corregir privacidad por campo en Dashboard.
- GitHub rulesets vacíos y endpoint branch protection 403.
- Las 12 automatizaciones activas no se han disparado; run history no disponible por la API consultada.
- Tres parejas duales observadas son PRESENCIAL; no prueban checkout online y no están marcadas PRUEBA.
- Las reservas/Movimientos actuales no se usarán como QA si no tienen marcador explícito PRUEBA.

## Restricciones

- AEAT/Veri*Factu intacto; entorno permitido solo TEST_EXTERNAL; fiscal writes false; PRODUCTION_APPROVED false.
- SharePoint writer y execution trace sync deshabilitados.
- Control horario writes false.
- No pagos/capturas reales, notificaciones, formularios, jobs, automatizaciones, writers externos, remisiones AEAT ni publicación.
- No cambios en ACL, permisos, secretos, datos CMS ni registros comerciales sin gate y autorización específica.
- No convertir CI/offline PASS en Runtime, tenant o E2E PASS.
- TPV: roles efectivos STAFF/PROPIETARIO aún sin Runtime; cierre Z solo por `tpvCierres.web.js`, `HistoricoCierresZ` read-only y CajaActual como snapshot único pendiente de inicialización segura.
- Dual Bookings: F1 visible; F2 oculta, vinculada, mismo recurso e inicio `F1.end + exposiciónDuracion`; no multiservice. El lifecycle online no está aceptado.

## Siguiente acción

1. Obtener de Wix una vía oficial y no productiva para Bookings checkout.
2. Resolver lifecycle F2 online soportado y verificar que bloquea disponibilidad.
3. Preparar un entorno aislado de TPV/CajaActual con registros PRUEBA explícitos; no inicializar el tenant actual.
4. Correlacionar y recuperar los dos claims fallidos sin replay ciego.
5. Propietario: corregir privacidad de campos Members en Dashboard. Administrador GitHub: habilitar ruleset/branch protection.
6. Wix Editor: verificar visualmente los cinco HTML Components y cuatro Custom Embeds; no reconectar.
7. Mantener RELEASE NO-GO hasta aceptación Runtime y conciliación extremo a extremo.
