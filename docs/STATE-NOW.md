# ESTADO CONSOLIDADO — 2026-12-31 (post PR #2292)

**Último HEAD de `main` verificado:** `b82e90f14de7989912c5fb930a6990121fe1dd4f`.
**PR abiertas:** **0**. **Issues abiertas:** 32.
**RELEASE: NO-GO.**

## Integraciones y CI

- PR #2293 — consolidación documental y deuda: MERGED en `75a065040a33759c3993ecd241a49e50e8a68b45`. CI de PR: Backend [52895852655](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52895852655) y Documentation [52895852623](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52895852623): SUCCESS.
- PR #2292 — retirada de contratos QA obsoletos y alineación de canon/trazabilidad: MERGED en `b82e90f14de7989912c5fb930a6990121fe1dd4f`. CI de PR: Backend [52896223762](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52896223762) y Documentation [52896223743](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52896223743): SUCCESS.
- CI post-merge sobre `b82e90f14de7989912c5fb930a6990121fe1dd4f`: Backend offline quality gates [52896411754](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52896411754) y Documentation quality [52896411696](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52896411696): SUCCESS.
- Consulta GitHub API `GET /pulls?state=open`: cero PR abiertas tras ambos merges.

## Cambios consolidados

- Reservas: ventana de 15 días desde mañana, máximo 3 add-ons y pago ONLINE para `NO_FEE` solo cuando Wix lo habilita.
- Pricing Plans retirado del flujo público de reservas; permanece el soporte de identidad legado en el hook de catálogo y el módulo instalado en los lockfiles Wix, pendiente de reconciliación formal.
- Retirada de generación automática de marcadores QA y de writers CMS de anotaciones QA; la clasificación de nuevas operaciones corresponde al operador humano.
- TPV: contrato de pago V1, capacidades de UI derivadas del rol en backend, mejoras de accesibilidad y contratos Wix Apps.
- Canon, guía operativa y trazabilidad actualizados para no invocar colecciones ni writers QA retirados.

## Invariantes de código

- `AEAT_TPV_FISCAL_WRITES_ENABLED=false`.
- `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false`; único entorno permitido `TEST_EXTERNAL`.
- `SHAREPOINT_SYNC_CONFIG.ENABLED=false`.
- `EXECUTION_TRACES_SYNC_ENABLED=false`.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- CMS propio centralizado en `src/backend/dataAccess.js`, mediante `@wix/data` y `auth.elevate`.

## Alcance no demostrado

Este corte no revalida Wix Runtime, tenant CMS, Members ACL, automatizaciones, pagos, checkout, publicación, sincronización GitHub–Wix ni writer Graph app-only. La evidencia externa previa conserva su fecha y no se presenta como lectura live.

## Bloqueos prioritarios

- #1212 / #1210 / #1204: checkout Bookings no productivo y lifecycle F2/Cart V2.
- #416 / #525: CajaActual y conciliación/serialización de escritores.
- #290: recuperación de claims webhook.
- #520: historial y efectos de automatizaciones.
- #2254 / #2255: privacidad Members y verificación visual Wix Editor.
- #1616: RBAC TPV Runtime.
- #210: branch protection, no acreditada.
- #1931: actualización compatible de SDK y dependencias.

La auditoría [2026-12-31](audits/2026-12-31-github-state-revalidation.md) contiene el detalle del corte, deuda residual y criterio de no eliminación. El HEAD exacto se debe volver a consultar en GitHub antes de la siguiente intervención; este bloque registra la última evidencia verificada.
 
---

# ESTADO CONSOLIDADO — 2026-12-31 (post HEAD 7cf91d1)

**HEAD de `main`:** `7cf91d12ffbc0f9c5c18e036eff501a7c1f2afc2`.
**PR abiertas:** **0**. **Issues abiertas:** 32.
**RELEASE: NO-GO.**

## GitHub y CI verificados en este corte

- Backend offline quality gates — push main: [52893779226](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52893779226) — SUCCESS.
- Documentation quality — push main: [52893779190](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52893779190) — SUCCESS.
- Wix platform guards — push main: [52893779283](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52893779283) — SUCCESS.

Los tres workflows corresponden al SHA exacto indicado arriba. PR #2279, #2280, #2281, #2282, #2285, #2288 y #2289 constan MERGED; sus merge SHA y alcance se detallan en [la auditoría de consolidación y deuda](audits/2026-12-31-github-state-revalidation.md). La PR #2279 ya no está pendiente. No hay PR abiertas en la consulta actual.

## Cambios funcionales consolidados

- Reservas: ventana pública de 15 días desde mañana; límite compartido de 3 add-ons; soporte de pago online para servicios nativos `NO_FEE` solo cuando Wix declara `online=true`.
- Pricing Plans: retirada la compra de bonos de la página pública y del backend de reservas. Se conserva la validación del registro legado en el hook de catálogo; el módulo Wix instalado/lockfile queda como deuda de reconciliación, no se modifica a mano.
- Capa 1: retirada la generación automática de marcadores QA de los runners y el writer sintético de trazas indicado por PR #2285; las evidencias históricas no se borraron.
- TPV: contrato V1 de medios de pago y capacidades explícitas de presentación por rol; cada WebMethod mantiene su autorización backend.
- Accesibilidad TPV: nombres accesibles de controles dinámicos y contratos de teclado/nativos revisados en el último commit.

## Invariantes de código

- `AEAT_TPV_FISCAL_WRITES_ENABLED=false`.
- `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false`; único entorno permitido `TEST_EXTERNAL`.
- `SHAREPOINT_SYNC_CONFIG.ENABLED=false`.
- `EXECUTION_TRACES_SYNC_ENABLED=false`.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- CMS propio centralizado en `src/backend/dataAccess.js`, mediante `@wix/data` y `auth.elevate`.

## Alcance no demostrado

Este corte no revalida Wix Runtime, tenant CMS, Members ACL, automatizaciones, pagos, checkout, publicación, sincronización GitHub–Wix ni writer Graph app-only. La última evidencia externa documentada se conserva con su fecha en [REALITY.md](../REALITY.md) y en las auditorías enlazadas; no se presenta como lectura live.

## Bloqueos prioritarios

- #1212 / #1210 / #1204: checkout Bookings no productivo y lifecycle F2/Cart V2.
- #416 / #525: CajaActual y conciliación/serialización de escritores.
- #290: recuperación de claims webhook.
- #520: historial y efectos de automatizaciones.
- #2254 / #2255: privacidad Members y verificación visual Wix Editor.
- #1616: RBAC TPV Runtime.
- #210: branch protection, no acreditada.
- #1931: actualización compatible de SDK y dependencias.

La auditoría [2026-12-31](audits/2026-12-31-github-state-revalidation.md) contiene el detalle del corte, deuda residual y criterio de no eliminación. Este bloque supersede todos los SHA y recuentos GitHub anteriores de este documento.

---

# REVALIDACIÓN DEL ESTADO — 2026-12-31 (post TPV capabilities)

**HEAD de `main`:** `12495ad222f637987e48ce63c731685bba47663e`.

- **PR abiertas: 0** tras fusionar #2289 (documentación de estado) y #2288 (capacidades explícitas de interfaz TPV).
- **PR #2288** fusionada por squash en el HEAD actual. El backend calcula capacidades de presentación desde la identidad/rol canónico; el widget las utiliza para mostrar/habilitar controles. Cada WebMethod mantiene su autorización backend independiente.
- **CI sobre el SHA exacto de main:** Backend offline quality gates SUCCESS (run [52891456769](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52891456769)); Wix platform guards SUCCESS (run [52891456743](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52891456743)).
- **CI de PR #2288 sobre su head final** `4a99670cd425c589c5fa7ea33849373f3a0957b1`: Backend offline quality gates SUCCESS (run [52891228613](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52891228613)); Wix platform guards SUCCESS (run [52891228639](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52891228639)).
- **Issues abiertas: 32** según la lectura GitHub del corte. #520 recibió comentario de revalidación: Wix no expone públicamente un endpoint de historial de activaciones; requiere lectura manual del Activity/Run log del Dashboard. No se disparó ni reintentó ninguna automatización.
- **Protección de `main`: NO VERIFICADA.** La API de branch protection devuelve HTTP 403 a la integración; no se puede certificar ni cambiar con la conexión disponible.
- **RELEASE = NO-GO.** El CI verde acredita integración/offline, no aceptación Wix Runtime, checkout, roles reales, caja física ni aprobación fiscal.

### Invariantes preservados

- `AEAT_TPV_FISCAL_WRITES_ENABLED=false`; `PRODUCTION_APPROVED=false`; entorno permitido solo `TEST_EXTERNAL`.
- `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; `EXECUTION_TRACES_SYNC_ENABLED=false`.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- No se publicaron cambios Wix ni se modificaron pagos, CMS, reservas, caja, automatizaciones, secretos, permisos o SharePoint durante esta consolidación.

> Este bloque supersede el corte GitHub anterior del 2026-12-31 y todos los SHA/recuentos de PR/checks anteriores en este documento. La evidencia de cada sistema externo conserva su fecha; no se interpreta como una lectura live posterior.

---

# REVALIDACIÓN DEL ESTADO — 2026-12-31 (autoridad más reciente)

**HEAD de `main`:** `855dee45b0151dfb150d1a435d7b697109989865`.

- **PR abiertas: 0.** PR #2279, #2282 y #2285 fusionadas; #2284, #2286 y #2287 cerradas sin merge por duplicación/supersesión o conflicto. #2283 fue solo sincronización temporal.
- **PR #2285** consolida las correcciones de Capa 1: retirada de escrituras sintéticas de trazabilidad y marcadores QA, contratos de reservas y limpieza asociada. Merge commit = HEAD actual.
- **PR #2282** aplica el contrato de pagos TPV V1: EFECTIVO, TARJETA y BIZUM. Merge commit `961a029fa4cf6e558e4fc8cfe43bc66984e545cb`.
- **CI sobre HEAD actual:** Backend offline quality gates SUCCESS (run [52889868278](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52889868278)); Wix platform guards SUCCESS (run [52889868217](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52889868217)); Documentation quality SUCCESS (run [52889868241](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52889868241)).
- El commit tiene tres checks completados y SUCCESS: Backend quality gates, platform-guards y Markdown local links.
- **Issues abiertas: 32** según búsqueda GitHub del corte. El backlog no está cerrado por el hecho de no haber PR abiertas.
- **Protección de `main`: NO VERIFICADA.** La consulta de branch protection devuelve HTTP 403 `Resource not accessible by integration`; no se puede certificar ni cambiar el ruleset con los permisos disponibles.
- **RELEASE = NO-GO.** CI verde y PR=0 acreditan integración de código, no aceptación Wix Runtime, checkout, datos operativos ni aprobación fiscal.

### Siguiente prioridad de ejecución

1. **#416 / #525 / #290:** preservar fail-closed y completar conciliación/validación Runtime únicamente en entorno aislado; no reintentar compensaciones, no cerrar caja y no crear movimientos para justificar saldos.
2. **#1212 / #1210 / #1204:** obtener una vía oficial y aislada de prueba Bookings Cart V2; hasta entonces no probar pagos reales, no confirmar F2 manualmente y no cancelar ante liquidación ambigua.
3. **#210:** obtener sesión/token con permisos de administración para exigir PR, checks y bloqueo de force-push/borrado en `main`.
4. **#2255 / #2254 / #1616 / #2236:** completar verificaciones manuales Wix Editor/Dashboard y pruebas autenticadas Runtime sin modificar datos reales ni publicar.
5. Mantener todos los gates AEAT, SharePoint y fichajes cerrados hasta aceptación específica.

### Invariantes preservados

- `AEAT_TPV_FISCAL_WRITES_ENABLED=false`; `PRODUCTION_APPROVED=false`; entorno permitido solo `TEST_EXTERNAL`.
- `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; `EXECUTION_TRACES_SYNC_ENABLED=false`.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- No se hicieron escrituras en Wix CMS, pagos, reservas, caja, automatizaciones, SharePoint, secretos ni publicación durante esta revalidación GitHub.

> Este bloque supersede cualquier SHA, recuento de PR, resultado CI o baseline de main anterior descrito más abajo. Los estados de Wix/tenant que siguen en el cuerpo conservan su fecha y solo deben tratarse como la última evidencia de ese sistema, no como una lectura live del 2026-12-31.

---

# ESTADO OPERATIVO VIGENTE — 2026-12-31

> **main HEAD:** resolver en vivo con GitHub (`GET /repos/nachoortegazgz/marianmadridz/commits/main`); último baseline de código de aplicación validado antes del PR documental #2270: `602e89e1ee5fd1d6770a95005022a00401c40dba` (este SHA no es el HEAD actual). Corte revalidado el 2026-12-30. Evidencias: [audits/2026-12-30-execution-revalidation.md](audits/2026-12-30-execution-revalidation.md). No usar SHA ni recuentos históricos como estado vivo.

## 1. Baseline GitHub y CI

- Repositorio: `nachoortegazgz/marianmadridz`; rama operativa: `main`.
- **HEAD actual:** resolver en vivo desde GitHub; el baseline de aplicación `602e89e1ee5fd1d6770a95005022a00401c40dba` es el último SHA de código validado antes del PR documental #2270, no el HEAD actual.
- PR abiertas: consultar GitHub en vivo; no fijar un recuento histórico en este archivo.
- PR #2265 integrada: Cart V2 abandonado ya no cancela F1/F2 cuando no puede descartarse una liquidación tardía; deja alerta operativa deduplicada.
- PR #2267 integrada: se retiró `confirmOrDeclineBookingElevated` del flujo Wix eCommerce; si F2 no está nativamente CONFIRMED, se crea alerta de revisión sin falsear su estado.
- PR #2269 integrada: `js-yaml` 4.3.2 → 4.3.3 y `npm audit` se ejecuta también en PR.
- **Último CI de código de aplicación validado:** Backend quality gates SUCCESS [run 52858315877](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52858315877) sobre el baseline `602e89e...`: Layer 1 62 suites / 854 PASS; Layer 2 42 suites / 431 PASS; suite offline y 114 unit tests PASS; `npm ci`, validadores SDK Wix y ESLint PASS. El PR documental #2270 también superó Backend quality gates y Markdown local links; el post-merge de su SHA `d5a6929...` pasó [run 52859335028](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52859335028). Consultar el SHA y los checks de main en vivo antes de cualquier intervención.
- **Auditoría npm del SHA actual:** 0 HIGH, 0 CRITICAL, 7 MODERATE. El artefacto `npm-dependency-audit` del run 52858315877 confirma el recuento. Los 7 moderados proceden principalmente de `i18next 25.10.10` y dependencias Wix; la corrección 26.3.4 queda fuera de los rangos `^25.x` declarados por los SDK instalados. No forzar overrides ni downgrades; seguimiento #1931.
- Wix platform guards pasaron en las PR #2265 y #2267. No convertir CI/offline en evidencia Runtime.
- **Branch protection no acreditada:** `GET /rulesets` devuelve `[]`; `GET /branches/main/protection` devuelve HTTP 403 a la integración. Issue #210 abierta. No afirmar que main esté protegida.

## 2. Estado Wix y sincronización

- `GetSiteContext`: sitio **Draft**, Wix Editor clásico, Velo enabled, plan Premium, región Europe. No se ha publicado ni desplegado.
- El propietario confirma que Wix Editor está conectado a `nachoortegazgz/marianmadridz`, rama `origin/main`, actualizado y con sincronización automática desde GitHub. Se toma como declaración operativa del propietario; la API GetSiteContext no permite leer el repo/commit del panel ni el contenido de cada HTML Component.
- No se pulsó Connect/Disconnect ni se creó otro repositorio. Falta read-back visual de los cinco HTML Components y cuatro Custom Embeds.
- `src/velo.dependencies.json` no existe en el árbol Git. Wix documenta que lo genera al instalar el primer paquete npm; no crearlo ni editarlo manualmente.

## 3. Correcciones de código integradas

### Checkout Cart V2 — #1204
- El cron de checkout abandonado ya no cancela F1/F2 basándose en una lectura puntual `NOT_PAID`; Cart V2 no prueba que un intento de pago en curso no pueda liquidarse después.
- Se conserva detección, correlación, TTL y alerta `PAYMENT_SETTLEMENT_FINALITY_UNVERIFIED`; no se modifica la reserva nativa en estado ambiguo.
- La reconciliación de cancelaciones que Wix ya haya aplicado se conserva.
- Falta Runtime: pago tardío, read-back y conciliación end-to-end. Issue #1204 abierta.

### Lifecycle F2 online — #1210
- Se retiró la llamada a `confirmOrDeclineBookingElevated` dentro del handler de pago eCommerce porque Wix prohíbe usar Confirm Booking / Confirm Or Decline Booking en Wix eCommerce checkout.
- El backend lee el estado nativo de F2 y deja `DUAL_F2_NATIVE_LIFECYCLE_REVIEW_REQUIRED` si no está CONFIRMED.
- No se inventa una vía alternativa. F2 puede permanecer CREATED y no bloquear disponibilidad; el servicio dual online sigue NO-GO hasta una vía oficialmente soportada y prueba Runtime.
- Tres parejas duales observadas en CMS son PRESENCIAL y nativamente CONFIRMED; no prueban checkout online ni están marcadas PRUEBA. No usarlas como evidencia de QA online.

## 4. Read-back del tenant CMS y Bookings

Todas las consultas de esta sección fueron read-only, con lectura consistente y sin recuperar datos de contacto.

- `CajaActual`: **0 registros**.
- `MovimientosCaja`: 1 apunte sintético QA de 25 EUR, `recordNature=qa-evidence`, `environment=synthetic`, `recordSource=qa`, `projectionStatus=not-projected`, `estadoEnvioAEAT=aislado-no-enviado`. No es saldo comercial ni permite reconstruir la caja.
- `ControlOperativo`: 169 filas en la lectura. Cinco compensaciones, todas `CANCEL_BOOKING/COMPLETED`; cero `PENDING_RECOVERY`; no aparecen filas `FISCAL_LEDGER` en la lectura actual. Los tres registros fiscales de recuperación citados en snapshots históricos no aparecen hoy; no se puede determinar si fueron retirados, migrados o pertenecen a otra instantánea. Issue #416 abierta.
- `WEBHOOK_CLAIM`: 29 filas; 27 COMPLETED y 2 FAILED_RETRYABLE (BOOKING_CANCELED y BOOKING_CREATED, `HANDLER_FAILED`, un intento, 2026-12-24). No se reinyectaron ni reintentaron. Issue #290 abierta.
- `CitasF2`: 18 proyecciones actuales; 13 CONFIRMED y 5 CANCELED. Las 18 coinciden 1:1 con Bookings Reader V2. Las cinco CANCELED tienen su marker BOOKING_CANCELED correspondiente. Issue #523 cerrada con esta evidencia.
- Inventario nativo Bookings V2: 394 reservas; 379 CANCELED, 13 CONFIRMED y 2 CREATED con `demo=true`. Las 13 CONFIRMED están proyectadas; las dos CREATED demo no se proyectaron ni modificaron. No hay reserva activa no-demo sin proyección en la lectura.
- No se ejecutó el cron de reconciliación ni se modificaron reservas, proyecciones, pagos, ledgers o movimientos.

## 5. Automatizaciones y Members

- Automations V2: 166 registros leídos individualmente; 12 ACTIVE y 154 INACTIVE. Las dos tareas programadas Agent Maker siguen INACTIVE. Las 12 activas son 10 PREINSTALLED y 2 APPLICATION de notificación de formularios a colaboradores; siete PREINSTALLED tienen `disableStatusChange=true`. No se dispararon formularios, correos ni triggers. Issue #520 abierta para historial de ejecución y revisión del resto.
- Members: `Members/FullData` y `Members/PublicData` tienen `read=ANYONE` y contienen campos sensibles/personalizados (dirección, loginEmail, teléfono, fecha de nacimiento, alergias/medicación, check-in ID y preferencias). `PrivateMembersData` tiene `read=SITE_MEMBER_AUTHOR`. Se leyeron solo esquemas; no registros ni valores. Las ACL de colecciones Wix App son fijas; revisar privacidad de campos en Dashboard → Site Members → Manage Member Info. Issue #2254 abierta.
- No se modificaron automatizaciones restantes, perfiles, miembros, ACL ni permisos.

## 6. Gates e invariantes

Revalidados en `src/backend/internalConfig.js` y `src/backend/executionTracesConfig.js` al SHA actual:
- `AEAT_TPV_FISCAL_WRITES_ENABLED=false`.
- `PRODUCTION_APPROVED=false`; entorno permitido únicamente `TEST_EXTERNAL`.
- `SHAREPOINT_SYNC_CONFIG.ENABLED=false`.
- `EXECUTION_TRACES_SYNC_ENABLED=false`.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- Reservas: F1 es visible/comercializable y F2 auxiliar/oculta; F2 depende de F1, usa el mismo recurso e inicia en `F1.end + exposiciónDuracion`. No usar Bookings multiservice. El lifecycle online de F2 sigue pendiente (#1210).
- TPV: acceso previsto por roles `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`; verificación Runtime pendiente (#1616). `tpvCierres.web.js` es el único writer de cierre Z; `HistoricoCierresZ` es solo lectura y, ante discrepancia, prevalece el segundo recuento. CajaActual debe ser snapshot del cajón, pero hoy no existe en el tenant consultado.
- No se modificaron código AEAT, secretos, permisos, configuración sensible, datos productivos, SharePoint, jobs, automatizaciones, cobros ni publicación.
- **RELEASE = NO-GO**. No hay aceptación Runtime/Preview/E2E comercial.

## 6.1 SharePoint — anotaciones sintéticas (2026-12-31)

- Canal manual delegado de anotaciones SharePoint: **PASS**. Se creó `PRUEBA-20261231-SP-ANNOT-001.json` en la biblioteca canónica `MarianMadrid_RegistroFiscal`, carpeta `QA_Annotations/2026/12`; item `01KPIOMP3A253T7X77NVH23EEUTSZQBTNJ`.
- Fetch y listado posterior: PASS. SHA-256 del archivo local y contenido recuperado: `a78eb1ad4584d7d530d92a8ca3798b6d249e00438f4088cac5d28aec33b7952e`.
- ACL delegada observada en QA_Annotations y Ejecuciones: Marian Madrid/Admin Marian Madrid=`write`; Integrantes=`read`; Propietarios=`owner`; Contable Chester=`read`. No aparece principal de aplicación en la ACL del elemento; no equivale a verificar el grant `Sites.Selected` de Entra.
- La carpeta `Ejecuciones/2026/12` existe. El código de Wix mantiene `SHAREPOINT_SYNC_CONFIG.ENABLED=false` y `EXECUTION_TRACES_SYNC_ENABLED=false`. No se invocó el writer app-only ni el preflight Wix Runtime.
- El writer actual `executionTraces` proyecta `SYNTHETIC_TEST` y `OPERATIONAL_TRACE`; no levantar el flag sin filtro explícito de solo sintéticos `PRUEBA-`. El antiguo `QAE2ESimulaciones` está retirado; no recrearlo.
- El intento inicial por la biblioteca predeterminada se eliminó y la lectura posterior confirmó cero elementos allí; el archivo definitivo se cargó dirigido al Drive ID canónico.
- Evidencia completa: [auditoría de anotación delegada](audits/2026-12-31-sharepoint-delegated-annotation-readback.md). Issue #173 permanece abierta para writer app-only Wix, preflight Runtime y read-back SHA desde Wix.
- No se modificaron ACL, grants, secretos, jobs, cron, configuración ni datos transaccionales. AEAT intacto.

## 6.2 Contratos históricos de referencia

- **Baseline funcional previo a barreras de seguridad verificado:** `b4c6b495c49b4bcf462686b06608d0c91e8d7220`. Es una referencia histórica contractual requerida por los tests; no es HEAD actual ni evidencia de publicación/runtime.
- TPV y lectores operan sobre la **misma colección física `MovimientosCaja`**. **No hay dos colecciones físicas ni una caja unificada**; distinguir ledger físico, proyecciones y fuentes nativas por contrato.
- Release comercial permanece **NO-GO** hasta completar aceptación Runtime/E2E, conciliación y criterios del propietario.

## 7. Backlog prioritario vigente

| Prioridad | Issue | Estado / siguiente prueba necesaria |
|---|---|---|
| P0 | #1212 | No hay checkout Bookings de prueba aceptado; conseguir mecanismo no productivo oficial. |
| P0 | #1210 | Confirmación F2 online sin API prohibida; probar lifecycle y bloqueo de disponibilidad con Wix. |
| P0 | #1204 | Pago tardío Cart V2 y conciliación Runtime; código ahora fail-closed. |
| P0 | #525 | CajaActual ausente; CAS/read-back/concurrencia requieren entorno aislado. |
| P0 | #416 | Compensaciones históricas/caja; no pending actual, pero CajaActual ausente y trazabilidad histórica incompleta. |
| P0 | #290 | Dos claims FAILED_RETRYABLE; falta recuperación/concurrencia Runtime controlada. |
| P0 | #520 | Historial de runs y revisión de 12 automatizaciones activas sin dispararlas. |
| P1 | #173 | Anotación delegada SharePoint PASS; falta filtro sintético-only y aceptación del writer app-only desde Wix Runtime. |
| P1 | #2254 | Privacidad de campos Members; acción manual de Dashboard y prueba anónima. |
| P1 | #2255 | Read-back visual de cinco HTML Components y cuatro Custom Embeds; no reconectar. |
| P1 | #210 | Ruleset/branch protection; requiere permisos de administración. |
| P1 | #1616 | Prueba Runtime de STAFF, PROPIETARIO y miembro sin rol. |
| P1 | #2236 | My Bookings F1-only; validar visibilidad F2 en Runtime. |
| P2 | #1931 | Resolver 7 MODERATE i18next/Wix con actualización oficial compatible. |
| P2 | #1918 | Persistencia/retry/read-back Runtime para composición de pagos. |

## 8. Fuentes canónicas

- [AGENTE](../AGENTE.md), [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md), [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md).
- [PROJECT-CANON](PROJECT-CANON.md), [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md), [RELEASE-READINESS](RELEASE-READINESS.md), [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md).
- [Evidencia detallada de esta intervención](audits/2026-12-30-execution-revalidation.md).
- [Anotación sintética SharePoint — read-back delegado 2026-12-31](audits/2026-12-31-sharepoint-delegated-annotation-readback.md).
- Wix Bookings: [Confirm Booking](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/confirm-booking), [Confirm Or Decline Booking](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/confirm-or-decline-booking).
- NPM advisory: [GHSA-2xrw-5p2q-h55j](https://github.com/advisories/GHSA-2xrw-5p2q-h55j).

**Regla de mantenimiento:** cada intervención sustituye este corte completo por otro revalidado. No añadir snapshots antiguos debajo.
