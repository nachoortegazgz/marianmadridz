# Estado verificado de consolidación — 2026-12-25


## Revalidación GitHub posterior a PR #1804 — 2026-12-25 08:20 CET

> Addendum de precedencia. Basado en lecturas GitHub realizadas a las 08:20 CET; no equivale a una nueva lectura del tenant Wix ni de Microsoft 365.

- **Baseline GitHub:** `main@35a2c1c03a96d55cad96d4c28724c0f14ce87fb5` (commit firmado y verificado, 2026-12-25 06:14:24 UTC). Es posterior a `91a9e9174b49a912874b463c64f8e0edfa17a34a` y a `7fa368783d4c1ae6890fea4e52b19f53d9eefefc`; el compare con el SHA histórico del dossier de 17/12 arroja 629 commits de avance y 0 de retroceso. Las cifras de PR, checks y árbol del dossier de 17/12 no son estado vigente.
- **CI exacta de main@35a2c1c:** Backend offline quality gates SUCCESS ([run 51737859051](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51737859051)); Documentation quality SUCCESS ([run 51737859158](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51737859158)); Wix Published Site Test-Site Route — read-only availability FAILURE ([run 51737859029](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51737859029)). No presentar el conjunto como CI completamente verde.
- **Runtime read-only exacto de main:** run 51737859029 recibió HTTP 200 en `/booking-calendar/corte-cl%C3%A1sico`, pero QA-010 falló con `SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND`. Los hosts `#html1`, `#html2` y `#htmlWidgetCustomService` dieron 0; `iframeElementCount=0`; los selectores internos del calendario dieron 0. QA-011 dual no se alcanzó. `bookingSubmissionAttempted=false`, 0 requests de creación y `businessWritesInvoked=false`. La prueba no identifica por sí sola si la causa está en Editor, montaje o publicación del componente.
- **PR abiertas observadas:** #1805 (`docs/filtered-project-continuity-dossier`, head `6ed322a2987a745f08744390456d81651e0a6833`, checks Documentation quality y Backend offline quality gates SUCCESS en runs 51745809959 y 51745809955); #1799 (protocolo de autocorrección, no integrada); #1782 (migración de trazabilidad, OPEN/DRAFT, no integrada). No asumir que una PR abierta está desplegada o aceptada Runtime.
- **Issues prioritarias abiertas observadas:** #1792 (bloqueos fiscal/Bookings), #1640 (backlog release NO-GO), #525 (serialización/CAS de `CajaActual`), #1212 (entorno Wix no productivo para checkout) y #520 (contención de automatizaciones). #210 sigue abierto y documenta la protección de `main`.
- **Protección de rama:** la API GitHub devuelve `protected=false` y `protection.enabled=false` para `main`. Es un riesgo de gobierno vigente; no se modificó configuración ni se habilitó protección en esta intervención.
- **Tenant y datos:** no se hizo una nueva lectura autenticada de Wix CMS, Bookings, Members, Payments, Render o SharePoint en esta revalidación. Los recuentos y flags citados en `REALITY.md` y auditorías anteriores siguen siendo snapshots fechados, no valores actuales certificados.
- **Decisión:** RELEASE **NO-GO**. No se ha demostrado el montaje Runtime del widget simple, disponibilidad dual, ciclo de caja TPV, autorización Runtime, conciliación financiera, Graph read-back ni aceptación fiscal productiva. Mantener writers/cobros/notificaciones/automatizaciones y remisiones AEAT desactivados según los gates canónicos; no ejecutar escrituras en CMS LIVE compartido.

---

> Corte de verificación posterior al resultado Runtime. Prevalece sobre snapshots inferiores.

- `main` continúa en `91a9e9174b49a912874b463c64f8e0edfa17a34a`; PR #1798 es la propuesta documental actual, con checks Documentation quality y Backend offline quality gates SUCCESS en su head `2e0716e1273fb04a7448039ca730c6826519d56b` (runs 51714098653 y 51714098730). Aún no integrada.
- PR #1797 es redundante respecto de #1798; no integrar ambas. #1797 debe cerrarse como supersedida después de verificar #1798.
- Run Wix read-only [51713819500](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51713819500), sobre `main@91a9e917...`: **FAILURE** QA-010 `SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND`; `iframeElementCount=0`; `#btnConfirm`, `#heroServiceTitle`, `#calendarGrid`, `#slotsContainer` todos 0. QA-011 dual NOT REACHED. `bookingSubmissionAttempted=false`, `bookingCreateRequestsObserved=0`, `businessWritesInvoked=false`. Rutas se descubrieron por inputs explícitos; el fallo apunta a widget HTML no montado/servido en el DOM de la ruta simple, no demuestra causa raíz Editor/route/cache.
- PR #1782 sigue OPEN/DRAFT; comparación contra main: 43 commits ahead / 10 behind, 26 archivos afectados, con cambios en TPV, data access/policy, trazabilidad y SharePoint. No rebase/merge automático.
- `AGENTE.md`, `README.md`, `docs/INDEX.md`, `docs/AI-CONTEXT.md`, `docs/STATE-NOW.md` y `docs/AGENT-EXECUTION-ALGORITHM.md` existen en main. No existen `docs/ACCEPTANCE.md`, `docs/TRACEABILITY.md` ni `docs/WIX-CONTRACT.md` bajo esos nombres; no se crean alias ficticios.
- Dictamen sin cambios: **RELEASE NO-GO**. No se validan reservas F1/F2, TPV, conciliación financiera, AEAT producción ni SharePoint Graph Runtime.

---
# Reconciliación posterior al merge — 2026-12-25

> **Este addendum prevalece sobre todos los snapshots anteriores de este documento.** Baseline: `main@91a9e9174b49a912874b463c64f8e0edfa17a34a` al iniciar esta actualización; merge documental PR #1795: `91a9e9174b49a912874b463c64f8e0edfa17a34a`.

- **Workflow escritor Bookings:** `.github/workflows/wix-booking-preview-runtime.yml` fue convertido en DISABLED fail-closed por el commit `1ad643d4ce454beec29d2b1b1efa18c78aa02fc2`. La ejecución manual termina antes de checkout, secretos, Playwright, APIs Wix o escrituras externas. Esto es un control de seguridad PASS estático/CI; no valida reservas Runtime.
- **CI sobre el SHA de merge documental:** Backend offline quality gates SUCCESS (run [51713819442](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51713819442)); Documentation quality SUCCESS (run [51713819452](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51713819452)); Wix Published Site Test-Site Route — read-only availability **FAILURE** (run [51713819500](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51713819500), SHA exacto `91a9e917...`): QA-010 `SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND`, `iframeElementCount=0`; QA-011 dual NOT REACHED. El runner no intentó enviar reserva, observó 0 requests de creación y 0 escrituras de negocio.
- **PR #1795:** MERGED mediante squash. Merge SHA `91a9e9174b49a912874b463c64f8e0edfa17a34a`. PR #1794 se cerró como supersedida, sin merge.
- **PR #1782:** permanece OPEN/DRAFT, head `2212f2b3093904acab3800b93202f034711f4b12`; no integrada. Requiere rebase y revisión completa de cambios TPV, autorización, SharePoint y preservación de trazas históricas; Runtime WebMethod/read-back no ejecutado.
- **Wix tenant:** último inventario citado en la auditoría anterior es una lectura histórica de solo lectura, no una reconsulta posterior al merge. No inferir estado actual ni efectuar escrituras. CMS Test Site comparte LIVE; no es sandbox de escrituras.
- **Reservas:** disponibilidad simple/dual Runtime no aceptada; el runner read-only anterior falló inspección del componente HTML. No se ha ejecutado creación de reserva ni read-back F1/F2 en entorno aislado.
- **TPV/caja:** no aceptado Runtime; CajaActual, cierres Z, devoluciones, RBAC y persistencia/read-back requieren pruebas aisladas. Las 19 alertas de canceladas/pagadas permanecen pendientes de conciliación manual con registros autoritativos; no cerrar ni compensar automáticamente.
- **AEAT:** mantener `TEST_EXTERNAL`; `AEAT_TPV_FISCAL_WRITES_ENABLED=false` y `PRODUCTION_APPROVED=false` según último código/configuración leída. Issue #1792 mantiene cuatro decisiones pendientes (procedencia F2 original, motivo R1–R5, modalidad S/I y conciliación acumulada de devoluciones). No modificar artefactos oficiales ni activar producción.
- **SharePoint:** sync deshabilitada; ACL, upload y read-back Graph no ejecutados. No activar writers/jobs.
- **Dictamen:** auditoría/documentación integrada; producto NO ACEPTADO; **RELEASE NO-GO**. No publicar ni activar pagos, notificaciones, automatizaciones, writers externos o remisiones fiscales.

Detalle: [checklist de auditoría y aceptación](audits/2026-12-25-deep-audit-deployment-checklist.md).

---

# Estado consolidado — 2026-12-25 — prevalece sobre snapshots inferiores

> Corte GitHub: `main@767feb1adfd8a1348aeccc2dd80643ad05f25079`. Este addendum reconcilia el estado de la auditoría con el HEAD observado después de la primera pasada. No representa aceptación funcional ni sincronización con Wix Editor.

- **CI del HEAD actual:** Backend offline quality gates SUCCESS (run [51712259174](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51712259174)); Wix platform guards SUCCESS (run [51712259095](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51712259095)); Wix Published Site Test-Site Route — read-only availability FAILURE en la inspección de disponibilidad simple/dual (run [51712259138](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51712259138)). El runner read-only bloquea creación de reservas; el fallo no demuestra un ciclo de reserva.
- **Entorno:** el workflow read-only etiqueta correctamente Test Site como sitio publicado con CMS LIVE compartido; `rc=test-site` no aísla CMS. El workflow escritor histórico `.github/workflows/wix-booking-preview-runtime.yml` permanece en el repositorio y no se ha demostrado fail-closed. No despacharlo.
- **PR #1782:** OPEN/DRAFT, migración de anotaciones QA a `TrazabilidadEjecuciones`; 43 commits ahead y 8 behind respecto del main observado en la comparación. Backend quality gates y platform guards SUCCESS en su head histórico, pero WebMethod/read-back Runtime NOT RUN. El diff también toca `#htmlTPV.txt`, políticas de acceso, runner TPV y SharePoint; no fusionar como un cambio puramente mecánico ni inferir aceptación TPV. Requiere rebase/revisión integral y Runtime autorizado.
- **PR #1795:** documentación de auditoría; head `cdabb00433b5d3ef5f5019596d2c86e03bf411e3`; checks Documentation quality y Backend offline quality gates SUCCESS en ese head. La PR sigue Draft y no integrada al momento de este corte. Su base original es anterior al main actual; requiere reconciliar base antes de integrar.
- **Tenant Wix (lecturas read-only de auditoría):** `QAE2ESimulaciones` 404; `TrazabilidadEjecuciones` 11 registros (8 LEGACY_UNVERIFIED, 3 SYNTHETIC_TEST), sin mutaciones. `CajaActual` 0; `MovimientosCaja` 1 not-projected; `TransaccionesTPV` 8 simuladas QA; `HistoricoCierresZ` 0; `ControlOperativo` 63, 20 alertas OPEN, incluidas 19 de revisión financiera de reservas canceladas y pagadas. Son lecturas fechadas de la auditoría, no una consulta nueva en este corte.
- **AEAT:** writers fiscales desactivados y producción no aprobada; mantener TEST_EXTERNAL. Issue #1792 mantiene pendientes procedencia de F2 original, evidencia del motivo R1–R5, modalidad S/I y conciliación de devoluciones acumuladas.
- **SharePoint:** sync deshabilitada; ACL, upload y read-back Graph NOT RUN.
- **Dictamen:** auditoría/documentación ACCEPTED WITH BLOCKERS; producto y despliegue NOT ACCEPTED / RELEASE NO-GO. No hay autorización implícita para pagos, notificaciones, automatizaciones, writers externos, remisiones AEAT o escrituras de negocio.

Referencia de detalle y checklist: [auditoría profunda y checklist de despliegue](audits/2026-12-25-deep-audit-deployment-checklist.md).

---

# Addendum de auditoría vigente — 2026-12-25

> **Prevalece sobre las fotografías históricas inferiores de este documento.** Evidencia de doble pasada en main@ab083a875f28139534c406160e3e8316285f9dda y lecturas consistentes Wix del 2026-12-25. Ver [auditoría profunda y checklist de despliegue](audits/2026-12-25-deep-audit-deployment-checklist.md).

- Sitio Wix: Published, Editor clásico, Velo activo. La sincronización del SHA Git con el código del Editor no está verificada.
- main observado: ab083a875f28139534c406160e3e8316285f9dda. CI backend, platform guards y AEAT XML PASS; Booking Preview Runtime FAILURE en run 51710688862 por SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND; cero intentos de reserva y cero escrituras.
- PRs abiertas en el cierre de auditoría: #1782 Draft (migración de trazabilidad; head 2212f2b3093904acab3800b93202f034711f4b12, base antigua f6e72035cb84c1749cfffb5b6f20184cb6015c33; Runtime WebMethod/read-back NOT RUN) y #1794 Draft (solo documentación de auditoría; checks CI de la PR NOT RUN).
- Wix CMS: QAE2ESimulaciones devuelve 404; TrazabilidadEjecuciones existe con 11 registros: 8 LEGACY_UNVERIFIED y 3 SYNTHETIC_TEST. No se alteraron. main todavía contiene consumidores de QAE2ESimulaciones; la migración de PR #1782 no está integrada.
- TPV tenant: CajaActual 0; MovimientosCaja 1 not-projected; TransaccionesTPV 8 simuladas QA; HistoricoCierresZ 0; ControlOperativo 63 con 20 alertas OPEN, incluidas 19 CANCELED_PAID_BOOKING_FINANCIAL_REVIEW_REQUIRED. No hay aceptación Runtime de TPV/caja.
- AEAT: AEAT_TPV_FISCAL_WRITES_ENABLED=false y PRODUCTION_APPROVED=false. Ledger/Outbox 0. Issue #1792 mantiene abiertos procedencia de F2 original, motivo R1–R5, modalidad S/I y conciliación acumulada de devoluciones.
- Booking write workflow: .github/workflows/wix-booking-preview-runtime.yml continúa exponiendo workflow_dispatch y runner sandbox-write; la variable de notificaciones YES está fijada en el workflow. No ejecutar: rc=test-site comparte CMS LIVE y no demuestra aislamiento.
- SharePoint sync permanece deshabilitado; Graph ACL/upload/read-back NOT RUN.
- **RELEASE: NO-GO.** No publicar, fusionar ni activar escrituras, notificaciones, automatizaciones, writers externos o producción fiscal. El checklist actualizado y los gates están en la auditoría enlazada.

---

# Estado vigente — reservas online — 2026-12-24

## Avance TPV — PR #1781 (propuesta abierta, no integrada)

- Baseline de la rama objetivo: `main@f6e72035cb84c1749cfffb5b6f20184cb6015c33`.
- Rama: `fix/tpv-audit-export-session-filter`; cambio de código `f8a9cc7b6a83348e9068b11ce3f6ca7600b7c709`; documentación en HEAD de rama `5d7cccaead5298c6af310ea7ae7603867d667eb0` (esta actualización genera un nuevo SHA).
- Cambio: la exportación de auditoría filtra en CMS por `payload.sessionId` o `payload.entityId`, junto con `TPV_AUDIT_EVENT`, y conserva la paginación por `processedAt + _id`.
- Prueba: contrato `tpv.native-reconciliation.contract.test.mjs` ampliado.
- CI del HEAD documental `5d7cccaead5298c6af310ea7ae7603867d667eb0`: Backend quality gates SUCCESS (run `51685963223`), Wix platform guards SUCCESS (run `51685963208`) y Markdown local links SUCCESS (run `51685963326`). Runtime Wix de la exportación: NOT RUN.
- Lectura tenant Wix el 2026-12-25: `QAE2ESimulaciones` existe, revisión 2, permisos CMS Read/Insert/Update/Remove=ADMIN e itemRead/itemInsert/itemUpdate/itemRemove=PRIVILEGED. Query CMS consistente: 11 registros; 3 cumplen el esquema actual `SYNTHETIC_TEST/WIX_LIVE_CMS` y 8 pertenecen a la evidencia histórica protegida `TPV-1797976047595` con esquema antiguo. No se modificaron datos.
- Verificación adicional Wix Data API read-only: WQL sobre la propiedad anidada `payload.eventType` de `ControlOperativo` devolvió 5/5 filas solicitadas; confirma que el filtro de propiedades anidadas en `payload` funciona en esa colección. Consulta específica `controlType=TPV_AUDIT_EVENT`: 0 filas; no hay muestra TPV para Runtime/E2E. No se modificó ningún dato.
- Estado: PR #1781 abierta, no fusionada ni desplegada. Runtime Wix para exportación sigue pendiente.

## Directiva vigente del propietario — anotaciones CMS de prueba

- Las anotaciones sintéticas de QA en `QAE2ESimulaciones` pueden utilizarse mediante el WebMethod dedicado `createQaE2eAnnotation` y su contrato vigente. No aplicar el bloqueo genérico de “sin escrituras CMS” a este flujo.
- Esta autorización se limita a anotaciones de prueba conformes, identificadas por `testRunId`, `qaMarker`, `SYNTHETIC_TEST` y el SHA ejecutado; no habilita CRUD general ni escrituras en colecciones de negocio.
- No confundir `QA_RECORD_MARKERS_ENABLED` (prefijado de registros de negocio) con el writer dedicado de anotaciones E2E.


> **Baseline funcional verificada:** `673b118e7ac855ed45a61a91df3a873060a7358b` (corrección de disponibilidad dual Bookings, PR #1760). **Última base documental verificada antes de esta actualización:** `3e0524e202b2a68c3a648391c25e7c9dc20c1ef9`; la reconciliación de `STATE-NOW.md` se integró después mediante PR #1763 en `7173c22e5a58a56743254a15fea1bce81c0afac5`. Backend quality gates y Markdown local links pasaron en el SHA de PR #1763; CI no acredita Wix Runtime. Este bloque prevalece sobre snapshots inferiores e históricos.


## Revalidación independiente de reservas — 2026-12-24 — `main@f6e72035cb84c1749cfffb5b6f20184cb6015c33`

> Este bloque posterior prevalece sobre las lecturas históricas inferiores de este documento. Evidencia read-only de GitHub y Wix; no hubo escrituras.

- GetSiteContext actual: sitio **Published**, Wix Editor clásico, Velo activo, EUR y Europe/Madrid. Publicado no significa que el HEAD Git esté sincronizado con el Editor.
- `main` HEAD verificado: `f6e72035cb84c1749cfffb5b6f20184cb6015c33`; 0 PR abiertas.
- CI exacto: Backend offline quality gates SUCCESS (run 51670259749); Wix platform guards SUCCESS (51670259757); Wix Booking Preview Runtime read-only FAILURE (run 51670259753). Playwright falla con `SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND`; QA-011 dual no se alcanza. El runner confirma 0 intentos de envío, 0 requests de creación y 0 escrituras de negocio. No acredita que el widget esté instalado/sincronizado en Editor.
- Balayage F1: visible, online, 40 min, 99 EUR. F2: oculta, online deshabilitado, NO_FEE, 50 min. F1 11:00–11:40 y F2 12:20–13:10 del 29-12 comparten ANDREA STAFF y gap de 40 min; F2 no reservable por clientes es el estado esperado.
- Disponibilidad nativa F1: 26-12=65 slots; 29-12=125; 31-12=125; 01-01, 08-01, 09-01 y 15-01=0. Nativo genera slots cada 5 min; el backend versionado filtra a 30 min, pero Runtime no se ha verificado.
- Histórico dual Balayage: 45 F1 y 11 F2 desde 2026-01-01; 9 coincidencias temporales F1/F2 cumplen mismo recurso y gap de 40 min. Dos secuencias candidatas presentan gaps 0 y 15 min, pero los cuatro bookings nativos llevan tag INDIVIDUAL y no exponen pairToken; no se pueden certificar como parejas duales. No se alteraron.
- La reserva de prueba del 29-12 a las 11:00 figura CANCELED / UNDEFINED, no activa; no hay F2 asociada en esa fecha.
- CMS `CitasF2`: 3 items, todos SIMPLE; 0 DUAL_F1/DUAL_F2 y 0 coincidencias por bookingId con los 11 F2 nativos. `docs/ESQUEMA_CMS.md` declara 12 items: snapshot histórico desactualizado.
- `ControlOperativo`: 63 items, 20 alertas; 19 reservas nativas CANCELED/PAID correlacionan exactamente con 19 alertas OPEN `CANCELED_PAID_BOOKING_FINANCIAL_REVIEW_REQUIRED`. No se cerraron alertas ni se hicieron devoluciones/compensaciones.
- **Estado reservas: NO-GO.** Pendiente conciliación financiera de 19 alertas, revisión de 2 parejas históricas, conciliación de proyecciones CitasF2, corrección del HtmlComponent en Preview/Editor y diagnóstico de disponibilidad nativa en enero. No ejecutar escrituras E2E en CMS LIVE compartido.

Detalle, IDs técnicos y criterios: `docs/audits/2026-12-24-bookings-online-runtime-findings.md`.

## Wix y configuración efectiva leída

- **Sitio:** GetSiteContext devuelve **Draft**, Wix Editor clásico, Velo activo, EUR y Europe/Madrid. No prueba sincronización de GitHub con Editor ni la versión publicada que sirve el dominio.
- **Catálogo dual:** lectura Wix de 48 fichas Bookings V2 completada: 24/24 F1 con allowCombine=true, visibles y online; 24/24 F2 existentes, ocultas, no online y sin cobro nativo; 24/24 duraciones catálogo/native alineadas; 24/24 pares con los mismos tres recursos y policy; 0 discrepancias en la matriz leída. Una consulta posterior de eventos WORKING_HOURS sí quedó bloqueada por error 428; esto no invalida la lectura de las 48 fichas ni acredita la causa del calendario sin disponibilidad.
- **Balayage Signature:** `allowCombine=true`, F1 40 min, exposición 40 min, F2 50 min, total 130 min, 99 EUR. Bookings F1 40 min, visible/online; F2 50 min, oculta/no online y `NO_FEE`. `linkedPhases` coincide con el ID nativo F2. La antigua anotación de desalineación de 50/40 min queda corregida por la lectura consistente más reciente.
- **Slot nativo de prueba:** 29-12-2026 F1 11:00–11:40 es bookable; F2 12:20–13:10 aparece no bookable solo por `bookOnlineDisabled=true`, con `tooEarlyToBook=false`, `tooLateToBook=false` y el mismo recurso ANDREA STAFF. El backend contempla esta excepción para F2 interna.
- **Disponibilidad enero:** Wix nativo devuelve 65 franjas el 26-12 desde 08:30 y 125 el 31-12 desde 09:00; 0 franjas en 01-01, 08-01, 09-01 y 15-01. El corte de enero también existe en la disponibilidad nativa; no se puede resolver solo cambiando el widget. Causa exacta de agenda/horarios pendiente de lectura de eventos.
- **Granularidad:** Wix nativo devuelve inicios cada cinco minutos. El backend versionado filtra a 30 minutos entre inicios. El widget observado seguía mostrando cinco minutos; la versión de código cargada en Editor/Runtime no está acreditada.
- **Policy:** ventana máxima 21.600 min, margen mínimo 480 min, cancelación 1.440 min; reprogramación nativa deshabilitada; penalización deshabilitada y guardado de tarjeta deshabilitado. Existe una ventana de 10 EUR dentro del objeto de penalización, pero `cancellationFeePolicy.enabled=false`; no activar cobros ni inferir cobro efectivo.
- **Staff:** los nombres nativos son MARIAN MADRID, ANDREA STAFF y ALBA STAFF. El sufijo STAFF viene de los datos nativos Wix; no cambiar nombres sin aprobación/lectura de identidad.
- **Agenda:** la lectura de eventos `WORKING_HOURS` devolvió error de token 428; no se obtuvo la definición de las agendas ni se reintentó sin corregir la precondición.

## Código integrado y aceptación pendiente

- PR #1758 integrada en `50e1e34e076aba52a391b6abdf489ea8a3cceede`; PR #1760 integrada en `673b118e7ac855ed45a61a91df3a873060a7358b`; PR #1757 cerrada por duplicidad.
- Parche integrado en src/pages/Calendario de reservas 2.q39h6.js: para currentService.allowCombine=true, _sanitizeSlotsForWidget() descarta slots sin F2; si el backend devuelve solo F1, el widget recibe DUAL_AVAILABILITY_INCOMPLETE en lugar de mostrar una hora incompleta. Los servicios simples mantienen el comportamiento anterior.
- Test contractual integrado en src/backend/tests/calendar.dual-booking-response.contract.test.mjs. CI SUCCESS sobre el HEAD PR a901ba36d10d46570376fc356ba9294e62c04056: Backend offline quality gates (run 51559267903), Wix platform guards (51559268104) y Documentation quality (51559267875). El merge SHA 673b118e7ac855ed45a61a91df3a873060a7358b tiene backend quality gates en curso (run 51560502180), platform guards SUCCESS (51560502308) y documentación SUCCESS (51560502143). No se ha ejecutado Preview/Runtime.
- Informe ampliado: `docs/audits/2026-12-24-bookings-online-runtime-findings.md`.

## Seguridad y aceptación

- No se crearon/cancelaron reservas adicionales.
- No se modificaron CMS LIVE, Bookings, horarios, políticas, pagos, permisos, notificaciones ni publicación Wix.
- No se habilitó F2 para reserva directa ni reprogramación nativa individual.
- **Release: NO-GO.** Falta Preview/Runtime aislado del WebMethod y widget, verificación de versión sincronizada en Editor y decisión aprobada sobre horarios nativos de enero. La disponibilidad nativa no existe en las fechas de enero consultadas; no editar agendas sin autorización. No realizar E2E con escrituras sobre CMS LIVE compartido.


## TPV MVP — estado de aceptación vigente

- **Decisión:** NO-GO operativo. Código TPV v3 y gates offline están versionados; Wix Runtime autenticado, perfiles reales, persistencia/read-back, idempotencia/concurrencia, venta, devolución, Ticket X y Cierre Z no están validados en tenant.
- **Alcance comercial:** efectivo, tarjeta externa y Bizum externo; parciales secuenciales; devoluciones solo efectivo; X/Z. Tarjeta/Bizum son confirmaciones externas, no capturas realizadas por Wix.
- **Seguridad:** WebMethods Permissions.Anyone es transporte, no autorización de negocio; backend valida identidad y rol Wix. STAFF opera caja ordinaria; PROPIETARIO/Admin operaciones manager-only. No duplicar controles nativos ni confiar en datos del cliente.
- **AEAT:** TEST_EXTERNAL, PRODUCTION_APPROVED=false, AEAT_TPV_FISCAL_WRITES_ENABLED=false; writer fiscal diferido/deshabilitado. No modificar código oficial AEAT/SIF, activar writers, firmar, generar QR productivo ni remitir.
- **Datos tenant:** el último inventario documentado no se ha repetido tras el merge: CajaActual=0, MovimientosCaja=1 sintético no proyectado, TransaccionesTPV=8 simuladas y ControlOperativo=63 con alertas/claims pendientes. No abrir caja ni ejecutar escrituras contra CMS LIVE compartido sin nueva lectura y conciliación.
- **UI:** #htmlTPV.txt y código Velo requieren confirmación de sincronización/read-back en Wix Editor; no se ha acreditado la revisión instalada.
- **Criterio de liberación:** no declarar GO hasta disponer de entorno no productivo verdaderamente aislado, identidad de prueba, contención de notificaciones/jobs, batería Runtime/E2E y conciliación por IDs. Test Site ?rc=test-site comparte CMS LIVE y no sirve como sandbox de escrituras.

---

# Snapshot histórico — evidencia comunicada por el propietario — 2026-12-24

## Corte histórico previo a la revalidación directa del tenant

> Addendum posterior al corte anterior. Referencia viva comprobada: `refs/heads/main` → `7dcc8f4eca81d903a45d1791ada15caee1860bd3`. El SHA `915401796081cdbe79299c884ce9798bfc360505` citado en el corte anterior es la base/merge-base, no el HEAD actual de `main`.

- **GitHub:** PR de auditoría en preparación desde el HEAD actual. El informe está en `docs/audits/2026-12-24-bookings-online-runtime-findings.md`.
- **Nueva evidencia de reservas:** el propietario comunica que completó y canceló una reserva real de prueba online el 2026-12-24, pago presencial/offline, sin cobro. Esto contradice el corte anterior que decía que no se habían ejecutado reservas; el dato histórico se conserva como corte anterior y no se presenta como estado actual.
- **Alcance de la evidencia:** acredita solo el flujo simple F1 observado de creación y cancelación. No acredita F2, tratamiento dual completo, reprogramación, checkout online, read-back independiente ni sincronización del SHA GitHub al Wix Editor. Detalles y defectos observados están en la auditoría enlazada.
- **Discrepancias prioritarias comunicadas:** calendario visible truncado al 31-12 pese a ventana de 15 días; slots cada 5 minutos pese a que el código versionado aplica 30 minutos; `nestedSlots` vacío en Balayage Signature; reprogramación desactivada para los 24 servicios duales; texto de depósito incoherente con cobros desactivados; horarios y nombres de staff por conciliar.
- **Ruta dual inspeccionada estáticamente:** `Calendario de reservas 2` decide entre disponibilidad dual/simple con `currentService.allowCombine`; el backend vuelve a decidir si consulta F2 con `ServiciosCatalogo.allowCombine`. Hipótesis prioritaria: comprobar `allowCombine`, `linkedPhases` y duraciones LIVE frente a la booking policy nativa. No se ha leído CMS LIVE. El widget permite actualmente un DTO `slotF2=null`; endurecerlo requiere pruebas de contrato antes de cambiar código.
- **Certeza:** los hallazgos de comportamiento se etiquetan `RUNTIME WIX — COMUNICADO POR PROPIETARIO; NO REPRODUCIDO INDEPENDIENTEMENTE`. El HEAD GitHub se consultó directamente; la sincronización de código y configuración efectiva del tenant no se han vuelto a leer en esta intervención.
- **Seguridad:** no se crearon/cancelaron más reservas; no se modificaron Bookings, CMS LIVE, catálogo, horarios, políticas, pagos, notificaciones, permisos ni configuración Wix. La cita cancelada se conserva como evidencia y no se trata como clienta.
- **Release:** permanece **NO-GO** hasta resolver los bloqueantes y acreditar los criterios Runtime/E2E aplicables.

---

# Snapshot histórico — cierre C3 y CMS ordinario — 2026-12-24

 > Corte anterior a la revalidación de reservas del 24-12 y a PR #1758. Se conserva solo como evidencia histórica; no gobierna el estado actual.

- **GitHub:** `main` en `915401796081cdbe79299c884ce9798bfc360505`; 0 PR abiertas en este corte. PR #1751–#1754 integradas.
- **CI:** `main@491f2f4` Backend offline, Wix platform guards y Documentation quality SUCCESS (51550458712, 51550458795, 51550458740). PR #1753 backend/platform SUCCESS (51550747681, 51550747779); PR #1754 backend/docs SUCCESS (51550811152, 51550811203). No se observó run push separado para el merge SHA 9154017.
- **Wix:** GetSiteContext confirma Published, Editor clásico y Velo activo. No acredita qué revisión está sincronizada con Editor ni el comportamiento Runtime.
- **CMS propio:** DAL ordinario, validaciones y hooks; sin mantenimiento Draft, CRUD paralelo ni bypass. CMS propio LIVE compartido; `?rc=test-site` no aísla datos.
- **Tenant read-only documentado:** CajaActual 0; MovimientosCaja 1 sintético `not-projected`; TransaccionesTPV 8 simuladas; QAE2ESimulaciones 11; ControlOperativo 63. Incluye 19 alertas de reserva cancelada pagada, 1 de reconciliación de pedido y 2 claims fallidas (`BOOKING_CREATED` / `BOOKING_CANCELED`). No se modificaron ni reintentaron.
- **TPV/UI:** las correcciones ESLint y los hooks huérfanos de catálogo están integrados en Git. `#htmlTPV.txt` y `#htmlWidgetCustomService.txt` requieren pegado/sincronización manual en Editor; no verificado.
- **SharePoint C3:** PR #1753 cubre HTTP 412 con read-back SHA-256 y fallo cerrado si falta la carpeta mensual. La ruta física `05_Paquetes_Gestoria_Trimestral/2026/T4` sigue 404; `2026-T4` es distinta. No se crean carpetas automáticamente; no uploads ni cursor avanzado. `SHAREPOINT_SYNC_CONFIG.ENABLED=false`.
- **AEAT:** `TEST_EXTERNAL`, `PRODUCTION_APPROVED=false`, escrituras fiscales y comunicaciones externas desactivadas. No se tocaron módulos AEAT.
- **Runtime / Editor:** E2E autenticado, permisos efectivos, WebMethods, read-back Runtime y sincronización Editor NOT RUN. No se ejecutaron escrituras CMS, reservas, pagos ni notificaciones.
- **Release:** **NO-GO**. El CI y las pruebas offline no equivalen a aceptación Runtime ni publicación/sincronización Wix.


---

# Snapshot anterior — main@61969a1250ca75e99cc85c4ccb246fbdf4769c38

> Este corte prevalece sobre snapshots y handoffs anteriores del mismo documento. Baseline consultada directamente en GitHub: `main@61969a1250ca75e99cc85c4ccb246fbdf4769c38`.

- **GitHub:** rama `main` en `61969a1250ca75e99cc85c4ccb246fbdf4769c38`; 0 PR abiertas; 28 issues abiertas. La consulta de workflows para este SHA devuelve Backend offline quality gates SUCCESS (run 51539269001) y Documentation quality SUCCESS (run 51539269035). No se obtuvo evidencia de Wix platform guards ni Runtime E2E para este SHA; no etiquetarlos PASS.
- **Documentación:** los metadatos/primer bloque del documento anterior referían a `3c0a9eb3353b20a574cb1bd545b8a5e8fcd9a81a`, no al HEAD consultado. El histórico que sigue se conserva como evidencia fechada y no gobierna el estado actual.
- **Wix:** GetSiteContext consultado en esta intervención confirma sitio Published, Wix Editor clásico, Velo activo, EUR y Europe/Madrid. Esto no demuestra qué revisión de código está sincronizada con el Editor ni valida el Runtime de páginas, widgets o WebMethods.
- **Widget Servicio 2:** `#htmlWidgetCustomService.txt` en Git emite `messageId` y `requestId` iguales; la página de servicio carga el servicio y construye la ruta del calendario. La corrección de correlación está integrada. La navegación real hasta calendario, el handshake Runtime y la versión instalada en Wix siguen NOT RUN.
- **Smoke web público read-only:** la portada y `/reserva-online` responden y exponen navegación/catálogo; `Leer más` de Balayage resuelve `/service-page/balayage-signature-degradado-natural` y un CTA de reserva resuelve `/booking-calendar/babylights-mechas-naturales`. La extracción HTML del servicio/calendario solo devolvió navegación y pie de página; no ejecuta ni verifica el widget JavaScript, disponibilidad ni interacción. Es evidencia de resolución de rutas, no PASS funcional.
- **TPV/caja:** el código integrado incluye el lock común de CajaActual y el bootstrap canónico mediante `SESSION_OPEN`; no se debe insertar directamente en CMS ni inicializar mediante lectura. La evidencia tenant más reciente conservada en este documento (08:23 Europe/Madrid, 2026-12-24, lectura read-only) reportó `CajaActual=0`, `MovimientosCaja=1` sintético `not-projected`, `TransaccionesTPV=8` simuladas y `HistoricoCierresZ=0`. No se repitió esa consulta en este corte; se conserva como evidencia fechada, no como lectura actual. Apertura de referencia 300 EUR, concurrencia real, read-back, Ticket X y cierre Z siguen sin aceptación Runtime.
- **Autorización TPV:** código de autorización server-side y permisos deben verificarse con perfiles reales. Issue #1616 permanece abierta; CI offline no acredita la asignación efectiva de roles ni el acceso Runtime.
- **Reservas:** la integración F1/F2, checkout Cart V2, ciclo nativo de F2, expiración y pago tardío no tienen aceptación E2E. Wix Help Center consultado/documentado en #1212 indica que no se puede completar compra de prueba para servicios Wix Bookings. Test Site usa CMS LIVE compartido; no es aislamiento. No realizar pagos ni reservas de negocio como prueba.
- **Automatizaciones:** no se ejecutó ni modificó ninguna en esta intervención. La última evidencia documentada indica 7 automatizaciones PREINSTALLED ACTIVE con potencial de email/notificación; revalidar inventario antes de cualquier QA que pueda disparar eventos. No sortear protecciones nativas Wix.
- **Webhooks y compensaciones:** claims atómicos están implementados en código, pero el ciclo de eventos y recuperación requiere Runtime/read-back. Issues #290, #416 y #441 continúan abiertas. No reintentar compensaciones históricas ni fabricar ledger/movimientos.
- **SharePoint:** `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; no se ejecutó Graph upload/read-back, no se avanzaron cursores ni se cambiaron ACL. La sincronización documental no es requisito para operar TPV/reservas, pero la entrega C3 permanece deshabilitada hasta aprobación y validación.
- **Fiscalidad:** AEAT/SIF/Veri*Factu fuera del MVP; mantener exclusivamente `TEST_EXTERNAL`. No cambiar builders oficiales, habilitar producción fiscal ni enviar remisiones.
- **Release:** **NO-GO**. No se publicaron cambios Wix ni se modificaron datos, permisos, secretos, automatizaciones, pagos, reservas, SharePoint o configuración fiscal en esta intervención.

## Revalidación tenant Wix LIVE — 2026-12-24 (lectura actual de esta intervención)

Consulta Wix Data API REST con `consistentRead=true`, campos allowlisted, sin escrituras:

- `CajaActual=0`; `HistoricoCierresZ=0`.
- `MovimientosCaja=1`: registro sintético QA, 25 EUR, `projectionStatus=not-projected`, `estadoEnvioAEAT=aislado-no-enviado`.
- `TransaccionesTPV=8`: todos `simulated`, `sourceType=qa`, `recordNature=qa-evidence`, mismo `sessionId=TPV-1797976047595`, `requiresReconciliation=false`.
- `QAE2ESimulaciones=11`: 3 anotaciones sintéticas nuevas (dos PASS y una BLOCKED) y 8 evidencias QA heredadas protegidas. No se modificó ni eliminó ninguna.
- `ControlOperativo=63`: 37 `WEBHOOK_EVENT/COMPLETED`, 1 `WEBHOOK_CLAIM/COMPLETED`, 2 `WEBHOOK_CLAIM/FAILED_RETRYABLE`, 20 `ALERT/OPEN` y 3 `RATE_LIMIT/ACTIVE`.
- Las dos claims fallidas corresponden a `BOOKING_CANCELED` y `BOOKING_CREATED`, ambas con `attempts=1`, `version=2`, `lastErrorCode=HANDLER_FAILED`; no se reintentaron. Requieren diagnóstico con logs/lectura de origen antes de recuperación.
- Las 20 alertas abiertas corresponden a 19 `CANCELED_PAID_BOOKING_FINANCIAL_REVIEW_REQUIRED` y una `ORDER_CREATED_RECONCILIATION_REQUIRED`. Son alertas operativas de conciliación, no órdenes para ejecutar reembolsos, movimientos o cambios automáticos. No se cerraron ni alteraron.

**Impacto operativo:** no abrir caja ni procesar ventas/cierres hasta inicialización canónica autorizada y conciliación. Las alertas de reservas canceladas con estado pagado requieren revisión financiera por pedido; no inferir reembolso ni estado de F2. La claim `BOOKING_CREATED` fallida no debe reintentarse a ciegas; comprobar primero si el evento ya dejó efectos parciales. La claim `BOOKING_CANCELED` fallida requiere reconciliar Bookings nativo y CitasF2 antes de cualquier reentrega. No se invocaron cron, webhook, WebMethod de escritura ni operación de caja.

## Bloqueantes de salida verificables

1. Verificar/sincronizar en Wix Editor los cinco componentes HTML y código Velo del SHA aprobado; después probar navegación Servicio 2 → Calendario 2 en Runtime.
2. Conseguir un entorno soportado que permita validar Bookings sin cobros reales; demostrar F1/F2, Cart V2, expiración y pagos tardíos sin usar el CMS LIVE compartido como sandbox.
3. Ejecutar validación de autorización TPV por perfiles; abrir caja mediante el WebMethod canónico solo en entorno y con autorización de escritura seguros; verificar 300 EUR, read-back, concurrencia, arqueo X y cierre Z con segundo recuento.
4. Auditar automatizaciones activas y efectos antes de cualquier prueba que dispare eventos; mantener intactas las automatizaciones protegidas por Wix.
5. Ejecutar pruebas Runtime de webhooks/claims y recuperación; conciliar compensaciones sin modificar históricos a ciegas.
6. Mantener SharePoint writers, jobs, notificaciones, cobros reales y producción fiscal cerrados hasta sus aprobaciones específicas.

**Criterio GO:** todos los P0 aplicables superados con evidencia Runtime/tenant y read-back correlacionados, checks del SHA instalado, revisión humana de efectos sensibles y aceptación del propietario. Ninguna prueba offline o CI por sí sola cambia NO-GO.

---

# Estado actual — 2026-12-24

- **Base de esta actualización:** `main` @ `3c0a9eb3353b20a574cb1bd545b8a5e8fcd9a81a` (PR #1747 documental). Base funcional: `d63053884cbd16fb2a843727118cdead751c2a9f`.
- **CI:** Backend offline PASS (run `51538683196`) y Documentation quality PASS (run `51538683172`) sobre `3c0a9eb`; Wix platform guards PASS sobre el último código funcional (run `51536324955`).
- **Código:** globals ES2021 por archivo integrados; hooks huérfanos de borrado de catálogo retirados y cubiertos por test contractual.
- **Wix:** MARIAN MADRID está Draft, Editor clásico, Velo activo, EUR y Europe/Madrid según GetSiteContext actualizado el 2026-12-24 07:25. No acredita qué revisión de código está instalada ni qué código está publicado.
- **Deployment comunicado:** `6c367723-6d4e-4300-9a68-667f64f3b781`, Status Success, con diagnósticos de validación. Los arreglos están en GitHub; no se ha comprobado un deployment posterior sin diagnósticos.
- **Runtime:** E2E autenticado Test Site/Preview NOT RUN. El workflow TPV disponible es manual y read-only; no hay artefacto Runtime ni read-back asociado al SHA actual. No se leyó storage state.
- **Datos:** CMS propio LIVE compartido; `?rc=test-site` no aísla escrituras. No se ejecutaron escrituras de negocio, reservas, pagos ni notificaciones.
- **CMS QA:** consta una anotación sintética `QAE2ESimulaciones` insertada y leída por Wix Data API por ID y `testRunId`; esto no acredita WebMethod Velo ni TPV Runtime y no autoriza nuevas escrituras.
- **SharePoint:** biblioteca canónica `MarianMadrid_RegistroFiscal` comprobada por Graph. `QA_Annotations/2026/12` y `/2027/01` existen bajo `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos`; `list_folder_items` devolvió 0 hijos en ambos meses. `05_Paquetes_Gestoria_Trimestral/2026/T4` devuelve NOT FOUND (404); la ruta distinta `2026-T4` sí existe y contiene tres carpetas vacías (`Acuse_Envio_AEAT`, `Mayor_Contable`, `Resumen_IVA_IRPF`). No se creó ninguna carpeta ni se hizo upload en esta intervención. `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; sin cursor avanzado.
- **Release:** **NO-GO**. AEAT continúa en TEST_EXTERNAL, sin aprobación de producción, escrituras fiscales ni comunicaciones externas. `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- **Límite:** no se publicó ni sincronizó código en Wix; no se accedió a secretos ni storage state.
# Historial operativo anterior — 2026-12-24 (Europe/Madrid)

## Snapshot anterior — no prevalece sobre el corte superior

Este bloque es histórico; no prevalece sobre el corte operativo superior.

### Integración en GitHub

- **PR 1 — EventLog/ledger:** #1699 se integró en `c9e16ac`; la corrección obligatoria del propietario se integró en #1703, `f04d5e3`. Estado final: `MovimientosCaja.projectionStatus` nace `PENDIENTE`, se promueve a `OK` solo después de proyectar CajaActual, y `reconciliarProyecciones` reintenta todos los pendientes. El DAL y el hook append-only limitan el cambio a metadatos PENDIENTE→OK. Todos los hashes de `MovimientosCaja` usan `buildEventLogFiscalChainPayload`; no queda serializador presencial duplicado ni filtro de `TPV_LEDGER_SOURCE` en el reconciliador.
- **PR 2 — UI TPV:** #1691 integrada en `09fbe37`. `openCash` exige fondo inicial cuando no se hereda de un cierre y concepto no vacío. La UI aclara devolución solo en efectivo desde TPV, tarjeta/Bizum manual fuera del TPV y un único medio por envío. **Acción Wix pendiente:** volver a pegar `#htmlTPV.txt` en el Editor.
- **PR 3 — SharePoint Capa 3:** #1692 integrada en `f92a3b8`. Cursores separados para `MovimientosCaja` y `HistoricoCierresZ`; paginación intra-ejecución acotada por `TIME_BUDGET_MS`; `safeRev` saneado y limitado a 120 caracteres; destino de paquetes `05_Paquetes_Gestoria_Trimestral/AAAA/T{q}`. `SHAREPOINT_SYNC_CONFIG.ENABLED=false` permanece intacto.
- **CI del HEAD exacto de cada PR:** #1703 Backend offline SUCCESS run [51518518979](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51518518979), Wix platform guards SUCCESS [51518518942](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51518518942); #1691 Backend offline SUCCESS [51517814237](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51517814237); #1692 Backend offline SUCCESS [51518652031](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51518652031), Wix platform guards SUCCESS [51518651898](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51518651898).
- **Estado GitHub:** PR #1704, #1707, #1708, #1712, #1713 y #1716 son merges documentales-only. PR #1714 y #1717 son cambios funcionales integrados; `main` y HEAD funcional @ `e6cf9e85222be9e4bb1c7fc391f4006530941010`. 0 PRs abiertas; 29 issues abiertas en la última consulta.

### Límites y decisiones vigentes

- **Release:** `NO-GO`. No se publica Wix ni se habilitan cobros reales.
- **AEAT:** sellada en `TEST_EXTERNAL`; no se modificaron `aeat*.js` ni `services/aeat_validator/`.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- Cero `wix-data` directo y cero `suppressAuth`; las escrituras backend pasan por DAL/policies/hooks.
- Cero secretos o PII en logs/commits.
- No crear `InvoiceOutbox` ni `tpvInvoiceV1Adapter`. F2 simplificada se gestiona desde el ledger/ticket propio.
- El CMS del sitio es LIVE compartido; `?rc=test-site` no aísla colecciones. No ejecutar escrituras E2E de negocio en este corte.
- **Anotación CMS verificada por Wix Data API (no por WebMethod Runtime):** una fila sintética `QAE2ESimulaciones` fue insertada en el tenant y su GET por ID + consulta independiente por `testRunId` devolvieron exactamente 1. ID `QA_c41a5c2f8b164e319c2a202612240001_CMS-DATA-API-ROUNDTRIP_PASS`; `testRunId=c41a5c2f-8b16-4e31-9c2a-202612240001`; `status=PASS`; `recordNature=SYNTHETIC_TEST`; `environment=WIX_LIVE_CMS`; marcador `QA-20261224-0000001`; evidencia `recordCount=1,runtimeLayer=TENANT`. La colección queda con 11 elementos: 2 anotaciones sintéticas previas conformes, 8 filas heredadas/no conformes y esta fila nueva. No contiene PII. Este roundtrip no acredita el WebMethod Velo ni TPV E2E; no repetir escrituras CMS hasta validar Runtime/permisos/aislamiento. No borrar ni alterar filas heredadas.
- PR #1705 no se integró: su propuesta de sustituir la autorización de roles por `Permissions.Admin` y retirar el gate Draft queda fuera de esta cola hasta tener prueba Runtime de los 5 perfiles. El WebMethod Velo no se considera validado.
- `QA_Annotations/2026/12` y `QA_Annotations/2027/01`: el propietario confirma que están provisionadas en SharePoint. No se obtuvo read-back independiente de esas rutas en esta sesión; mantenerlo como confirmación del propietario, no como prueba de conector.
- En la biblioteca `MarianMadrid_RegistroFiscal`, el preflight read-only encontró `05_Paquetes_Gestoria_Trimestral/2026-T4`, pero no `05_Paquetes_Gestoria_Trimestral/2026/T4`. No sustituir una ruta por otra. La carpeta `2026/T4` debe provisionarse en la biblioteca canónica antes de un upload de paquete. No se ejecutó ningún upload ni avance de cursor.

### Campaña Runtime pendiente

Destino: https://www.marianmadrid.es/?rc=test-site

1. `bridge-smoke`.
2. Lecturas y autorización con 5 perfiles; probar aislamiento por `sessionId`.
3. Anotaciones `QAE2ESimulaciones` y operaciones sintéticas controladas, solo tras comprobar permisos/aislamiento y ausencia de efectos externos.
4. Concurrencia #525.
5. `runSharePointSyncDryRun` read-only.

**Runtime E2E:** NOT RUN en este corte. CI offline no acredita Wix Preview/Test Site. No se leyó storage state ni se ejecutaron escrituras E2E de negocio, reservas, pagos, uploads o notificaciones; la única escritura CMS fue la anotación sintética Data API descrita arriba.

---

## Directiva de entorno Wix — 2026-12-24 (confirmación del propietario)

- **Destino de pruebas:** Test Site de Wix, identificado por https://www.marianmadrid.es/?rc=test-site. No usar Editor Preview como destino de los E2E solicitados.
- **CMS:** el propietario confirma que el modo Sandbox ha sido eliminado y que las colecciones CMS de este sitio existen/operan únicamente en LIVE. No crear ni esperar colecciones Sandbox, no pedir atestación del interruptor Sandbox y no usar el recuento histórico LIVE/SANDBOX del 2026-12-22 como estado actual.
- **Pagos:** el propietario declara el sitio en modo TEST con Payments simulado. Esta declaración no equivale por sí sola a evidencia Runtime de que cada flujo/credencial/proveedor esté en test ni autoriza capturas reales.
- **Seguridad:** “LIVE seguro” es la configuración/objetivo declarado por el propietario; antes de ejecutar escrituras se deben verificar las barreras reales: test mode de Payments, ausencia de captura/transferencia real, notificaciones y automatizaciones contenidas, datos QA identificados, idempotencia, read-back y conciliación. Las colecciones CMS se tratan como LIVE y compartidas; no se atribuye aislamiento a rc=test-site.
- **TPV autenticado — workflow alineado, Runtime pendiente:** PR #1655 integra `.github/workflows/wix-preview-sandbox-tpv.yml` como ejecución manual read-only fija contra `https://www.marianmadrid.es/?rc=test-site`; elimina el modo de escritura del workflow, las atestaciones Sandbox y los secretos de cliente QA. Conserva sesiones privadas MEMBER STAFF y no-STAFF para QA-001, con borrado del storage state temporal. CI del SHA PR `136e1e32e1f431a64b920f8b4f3893d7b0f87e51`: backend quality gates y Wix platform guards PASS. El workflow no se ha despachado; no hay evidencia Runtime ni de disponibilidad del Test Site. El runner de Bookings read-only ya valida `rc=test-site`, aunque mantiene nomenclatura Preview; el workflow `wix-booking-preview-runtime.yml` de escritura quedó deshabilitado fail-closed por PR #1663. PR #1668 añade `WIX_TPV_TARGET=test-site` explícito al runner TPV y conserva read-only; CI PASS en el SHA `f075d3696e648d3a1b054b8135de32ca9439eec3`. CMS LIVE compartido, Wix Apps con efectos potenciales y Payments TEST aún no verificado.
- **Evidencia y alcance:** confirmación del propietario recibida en conversación el 2026-12-24. No se ha realizado en esta intervención una mutación tenant ni una prueba Runtime de pago o escritura CMS. Mantener el release comercial/publicación NO-GO hasta completar gates y aceptación.


## Snapshot anterior — TPV eventos Wix nativos, bridge y QA Test Site (pre-corte actual)

- **Estado de integración:** PR [#1671](https://github.com/nachoortegazgz/marianmadridz/pull/1671) abierta, no fusionada. Rama `fix/tpv-native-events-bridge-qa-readonly`; HEAD `7fd1707337a3bf1f993164806a2e4a93e01cce4b`.
- **Causa corregida en contratos:** Layer 1 detectó una aserción antigua que exigía repetir en el listener HTML la comprobación de `bridgeId`, aunque `isValidMessage()` ya valida bridgeId, messageId/requestId y nonce. La prueba ahora verifica la frontera centralizada y mantiene origen/source y nonce. Layer 2 detectó un contrato workflow antiguo que exigía la sesión no-STAFF; se actualizó para aceptar su carácter opcional y estado `SKIPPED`.
- **Código incluido:** normalización de pedidos eCommerce Velo desde `event.data.order`, `event.entity` o `event.order`; fallback de identificadores nativos `metadata.entityId` / `entityId`; eliminación de la dependencia de sobres HTTP `actionEvent` en handlers Velo. Se conservan idempotencia, filtros Bookings por `catalogReference.appId`, separación WEB/TPV, guards backend y gates fiscales. En `#htmlTPV.txt` se eliminan únicamente validaciones duplicadas del listener; `isValidMessage()`, origen/source, nonce y correlación siguen activos. La credencial no-STAFF para QA-001 es opcional; la sesión STAFF sigue siendo obligatoria y el workflow sigue read-only.
- **CI del HEAD exacto:** Backend offline quality gates SUCCESS, run [51491550579](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51491550579); Wix platform guards SUCCESS, run [51491550485](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51491550485). Layer 1: 61 suites / 767 PASS; Layer 2: 45 suites / 399 PASS; suite offline completa: 190 suites / 1.537 PASS; 0 fallos. Validadores de SDK Wix y ESLint SUCCESS. El estado commit `Backend quality gates` del HEAD `7fd1707...` está SUCCESS.
- **Runtime:** NOT RUN. El workflow manual `.github/workflows/wix-preview-sandbox-tpv.yml` no se ha despachado desde esta sesión porque la conexión disponible no expone una acción de dispatch de GitHub Actions. No se ha leído el secreto de sesión STAFF ni se ha ejecutado Playwright autenticado. La identidad no-STAFF puede omitirse sin bloquear la prueba STAFF. No se ha demostrado el comportamiento real de CajaActual, Ticket X, cierre Z ni eventos Wix en Test Site.
- **Tenant Wix:** GetSiteContext leído el 2026-12-24: Editor clásico, Velo activo, estado Draft, moneda EUR, zona Europe/Madrid, Wix Bookings instalado y Stores Catalog V3. Esta lectura de contexto no acredita que el SHA de GitHub esté sincronizado con Wix, que el Test Site esté disponible ni que el Runtime/E2E funcione.
- **Seguridad y efectos:** no se modificó `main`, no se fusionó la PR, no se publicó ni desplegó Wix, no se hicieron escrituras CMS, pagos, notificaciones, automatizaciones ni remisiones AEAT. No se redujeron guards de autorización. AEAT/SIF/Veri*Factu permanece intacto y aislado.
- **Siguiente paso verificable:** despachar manualmente el workflow read-only con `WIX_TPV_STORAGE_STATE_JSON` de una sesión STAFF autorizada. Después revisar logs y reporte anonimizado, identificar el error exacto de `CASHIER_STATE` y continuar el diagnóstico Runtime; no convertir CI offline en PASS Runtime.


## Baseline histórico e integración anterior al corte 2026-12-24
- Repositorio: `nachoortegazgz/marianmadridz`; rama objetivo `main`.
- Último baseline de código/runner en main: `339e61a9b422064d74da5c0d28b55df3d9bf01c6` (PR #1668; target TPV Test Site explícito). Última consolidación documental: `17d2a53f5025de84b95c83cc362797c9944ed2b1` (PR #1669; snapshot tenant CajaActual). Último cambio de lógica TPV/Velo: PR #1647 en `ce03e3871121941d4b02db92594187a6f4b9cc62`; PR #1655 modifica workflow y contratos, no el widget ni el backend transaccional.
- PR #1641: MERGED; Bookings Reader V2 para sincronización incremental, protección de evidencias QA y controles de mantenimiento sintético.
- PR #1642: MERGED; protección del lote QA heredado `TPV-1797976047595`.
- PR #1643: MERGED; bridge Velo de anotaciones QA E2E, sujeto a las guardas de escritura.
- PR #1644: MERGED; actualización documental posterior a la integración.
- PR #1647: MERGED mediante squash en `ce03e3871121941d4b02db92594187a6f4b9cc62`; corrección del handler `MM_CONTEXT` y regresión contractual. PR #1648: MERGED en `20333875745d114c23cd7c65ef601d1ea08b060a`; PR #1650: MERGED en `92f653e75f1ad28258a346a7476e8b5314042c10`; PR #1649: MERGED en `a302cb62a24f35426e430d2d9cb62df9e9f08304`; PR #1655: MERGED en `467251c630f9887aa442a3198abd70ecd1a5b494`; PR #1663: MERGED en `06e10fcac4e65176b460a9abf0f2cb3efc74c587`; PR #1666: MERGED en `8593116ec3c8f6049488d2eecf45d5d6e8968be7`; PR #1668: MERGED en `339e61a9b422064d74da5c0d28b55df3d9bf01c6`; PR #1669: MERGED en `17d2a53f5025de84b95c83cc362797c9944ed2b1`.
- CI del baseline de código `09675570cd82eb45bd7f3194104bdbc4209ce109`: Backend offline quality gates SUCCESS ([run 51456512086](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51456512086)); Wix platform guards SUCCESS ([run 51456512081](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51456512081)); Documentation quality SUCCESS ([run 51456512085](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51456512085)).
- PR #1641, head final `3dbddba8e80e15ff0602c6e8aef6c4319d8e0a79`: backend, platform guards y documentación SUCCESS. `sharePointSync.test.mjs` corregido para respetar el solape de 15 minutos y desactivar explícitamente Bookings Reader V2 en el test offline de proyección CitasF2.
- PR #1644, head `1c7909820bdd840466f5478d83d7df21e3ba34e4`: backend quality gates y Markdown local links SUCCESS.
- La documentación oficial de Wix confirma `extendedBookings.queryExtendedBookings`, filtros `updatedDate` y `status`, respuesta `extendedBookings[].booking` y cursor `pagingMetadata.cursors.next`: [Wix Bookings Reader V2](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-reader-v2/query-extended-bookings?apiView=SDK).

## Acceso TPV — snapshot histórico de autorización Wix
- El código integrado configura como ID STAFF `a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc` y compara exclusivamente ese dato de `currentMember.getRoles()`. El nombre del rol esperado es `STAFF MIEMBROS ROL`. **El propietario ha confirmado expresamente el UUID completo y su correspondencia con `STAFF MIEMBROS ROL`.** El valor coincide con el configurado en código. Esta confirmación satisface la fuente de autoridad del requisito; no equivale a una lectura independiente del tenant ni a una prueba Runtime de asignación efectiva.
- La identidad de token `USER` identifica al usuario Wix, pero no concede autorización por sí sola. `currentMember.getRoles()` debe confirmar STAFF (ID exacto), PROPIETARIO o Admin; fallo de consulta o ausencia de rol permitido deniega acceso. Bookings Staff es atribución opcional, no autorización. USER sin rol `Admin` no obtiene operaciones manager-only.
- `VISITOR`, `APP`, `UNKNOWN`, token inactivo y MEMBER sin el ID/rol de propietario siguen denegados.
- CI offline de la autorización está PASS en el SHA integrado de PR #1646; la confirmación del ID por el propietario está registrada; la lectura independiente del tenant y el acceso Runtime por identidad siguen NOT RUN/BLOCKED.

## Estado de aceptación y release — snapshot anterior a PR #1699/#1703/#1691/#1692
- PR #1647 integrada en `main`: commit `ce03e3871121941d4b02db92594187a6f4b9cc62`; CI backend y platform guards PASS en el head PR `17bac616664f82f81d8cfe77fd94511ede589557`. PR #1648 integrada en `main`: commit `20333875745d114c23cd7c65ef601d1ea08b060a`; backend y documentación PASS en el head PR `241ed89e1613e2ccfd142ebdb281fc1fa964d7ad`. PR #1655 integrada en `main`: commit `467251c630f9887aa442a3198abd70ecd1a5b494`; backend quality gates y Wix platform guards PASS en el head `136e1e32e1f431a64b920f8b4f3893d7b0f87e51`. PR #1668 integrada en `main`: commit `339e61a9b422064d74da5c0d28b55df3d9bf01c6`; backend quality gates, Wix platform guards y Documentation quality PASS en el head `f075d3696e648d3a1b054b8135de32ca9439eec3` (Layer 1, Layer 2, suite offline completa, P0 tests, SDK checks y ESLint). PR #1669 integrada en `main`: commit `17d2a53f5025de84b95c83cc362797c9944ed2b1`; Backend quality gates y Documentation quality PASS en el head `4fbc7d1ec7eeebad6632d22726b169a368684965`.
- `#htmlTPV.txt` en `main` ya no contiene `contextEstablished`; conserva `applyNativeWixContext(context)`. La prueba contractual impide reintroducir la variable. Esto acredita GitHub/CI, no la versión pegada en Wix ni el handshake Runtime.
- Wix Site Context consultado el 2026-12-24: Editor clásico, Velo activo, sitio en estado Draft. El estado Draft no demuestra si el sitio se publicó alguna vez. La documentación oficial Wix indica que los backend events del Test Site no se ejecutan hasta que la versión de producción se haya publicado al menos una vez ([About Test Sites](https://dev.wix.com/docs/develop-websites-sdk/test-your-site/work-with-test-sites/about-test-sites), [Test Site Considerations](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/testing-monitoring/test-sites/test-site-considerations)). No se verificó esa precondición ni la disponibilidad de `?rc=test-site`; tampoco se ejecutó el workflow manual.
- Release comercial y publicación: **NO-GO**. No se ha acreditado Runtime autenticado de TPV, reservas F1/F2, disponibilidad del Test Site, modo efectivo de Payments TEST, automatizaciones/notificaciones contenidas ni conciliación Graph upload/read-back. CMS propio se considera LIVE compartido; no existe aislamiento por `rc=test-site`.
- Caja y TPV: contratos y CI offline PASS; `CajaActual` está vacía en tenant; bootstrap, apertura 300 EUR, concurrencia, read-back y recuperación en Wix Runtime siguen pendientes.
- Reservas: lectura incremental nativa actualizada a Bookings Reader V2; el ciclo comercial dual F1/F2 continúa pendiente de aceptación Runtime.
- Anotaciones QA: el bridge Velo y las protecciones de evidencias están integrados. No se ha ejecutado escritura E2E ni read-back en Runtime.
- SharePoint: `SHAREPOINT_SYNC_CONFIG.ENABLED=false` y `QA_ANNOTATIONS_SYNC_ENABLED=false`; no se ejecutaron uploads ni se avanzaron cursores. La ruta contractual QA_Annotations no estaba provisionada en el preflight documentado.
- Automatizaciones: no se activaron workflows ni se ejecutaron notificaciones; las automatizaciones preinstaladas protegidas por Wix no se alteraron.
- Evidencias QA: se preservan `QAE2ESimulaciones` (10), `TransaccionesTPV` (8) y `MovimientosCaja` (1) observados en la lectura read-only; no se borraron ni modificaron.
- AEAT/SIF/Veri*Factu: fuera del MVP; producción fiscal y remisiones permanecen bloqueadas. Sin cambios ni comunicaciones fiscales.
- Sin cobros reales, reservas reales, publicaciones, despliegues ni escrituras tenant en estas integraciones.

## Evidencias canónicas
- [Auditoría PR #1641](audits/2026-12-23-pr-1641-documentation-reconciliation.md).
- [Auditoría de protección QA Runtime](audits/2026-12-23-TPV-QA-RUNTIME-PROTECTION.md).
- [Auditoría bridge de anotaciones QA](audits/2026-12-23-tpv-qa-annotation-runtime-bridge.md).
- Este documento es el estado operativo; las auditorías fechadas conservan el alcance histórico y no sustituyen la comprobación dinámica de GitHub/Wix.

## Snapshot histórico anterior
El contenido que sigue se conserva como referencia histórica del estado anterior a las PR #1642 y #1643. No debe utilizarse como baseline, SHA, estado de PR ni evidencia de Runtime vigente.


**Corte verificado:** 2026-12-23 · Europe/Madrid  
**Repositorio:** `nachoortegazgz/marianmadridz` · **Rama:** `main` · **HEAD:** `4b4b6c3013cd3f357fde81d01c8fdfc2e43d165c` (merge PR #1638)  
**Plataforma:** Wix Editor clásico · Velo · JavaScript SDK V2, con excepción limitada para leer roles Wix en backend mediante `wix-members-backend.currentMember.getRoles()`.  
**Sitio:** Marian Madrid · Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e` · https://www.marianmadrid.es

> Release comercial permanece **NO-GO**. También está bloqueada la publicación, la operación comercial, los cobros reales, los escritores fiscales, la sincronización externa y la activación de automatizaciones. Los cambios de código recientes están integrados en GitHub. No se ha demostrado el flujo completo en Wix Runtime ni se ha publicado esta revisión.

## 1. Repositorio y evidencia

| Elemento | Estado comprobado |
|---|---|
| HEAD main | `4b4b6c3013cd3f357fde81d01c8fdfc2e43d165c` |
| PR #1637 | MERGED; integración funcional `2a90e642b62fb6ff51247cd896934d6d24792b7e` |
| PR #1638 | MERGED; integración documental `4b4b6c3013cd3f357fde81d01c8fdfc2e43d165c` |
| PR abiertas en main antes de esta entrega | 0; la consolidación documental de este corte está propuesta en PR #1639 (abierta, sin merge) |
| Issues abiertas | 31 |
| Checks del HEAD actual | Backend quality gates SUCCESS; Markdown local links SUCCESS |
| Checks del head exacto PR #1637 `531838142dcdc788e0b215611c8295ef9b49080e` | Backend quality gates, Wix platform guards y Documentation quality SUCCESS |
| Pruebas del head de PR #1637 | Layer 1: 61 suites / 758 PASS; Layer 2: 45 suites / 397 PASS; suite completa: 189 suites / 1.525 PASS; 0 fallos |
| Despliegue Wix de este SHA | NO ACREDITADO |
| Wix Runtime / E2E autenticado | NOT RUN |

Los checks del SHA actual acreditan solo los workflows que ejecutaron. Los recuentos de Layer 1/2 y suite completa corresponden al head exacto de PR #1637, no a una nueva ejecución local del SHA de merge #1638. GitHub no acredita qué revisión está instalada en Wix.

## 2. Arquitectura y decisiones de negocio vigentes

1. **Autoridad:** Wix Apps gobierna sus entidades nativas; Wix CMS, las entidades y proyecciones propias. GitHub gobierna el código versionado. SharePoint conserva documentos/evidencias derivadas; no es ledger, autoridad transaccional ni canal de escritura de vuelta a Wix.
2. **Reservas duales:** F1 es visible, comercializable y pagada. F2 es auxiliar, no reservable por clientes y se crea desde backend después de F1. Ambas usan el mismo recurso; F2 empieza exactamente en `F1.end + exposiciónDuracion`. F1/F2 son una unidad lógica indivisible. No sustituir por Bookings multi-service ni segundo checkout.
3. **TPV MVP:** efectivo, tarjeta externa, Bizum, pagos mixtos secuenciales, devoluciones en efectivo, movimientos, arqueo X, cierre Z e histórico. Tarjeta/Bizum son confirmaciones externas anotadas por el operador; no son captura PSP ejecutada por Wix.
4. **Caja:** apertura de referencia 300 EUR. `tpvCierres.web.js` es el único responsable del cierre Z. `HistoricoCierresZ` es histórico de solo lectura. Ante discrepancia, el segundo recuento completo prevalece; si persiste, exige motivo.
5. **Acceso TPV:** visibilidad de página con roles nativos Wix `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`. Los WebMethods usan `Permissions.Anyone` solo como transporte y la autorización de negocio se resuelve en un guard backend central. MEMBER y USER consultan roles Wix server-side; STAFF se identifica por ID exacto y no obtiene operaciones manager-only. No aceptar roles del navegador ni duplicar listas de autorización.
6. **Fiscalidad:** Veri*Factu/SIF queda fuera del MVP operativo. Solo `TEST_EXTERNAL` bajo sus gates. Producción fiscal, firma, writers externos y remisiones AEAT permanecen bloqueados.
7. **Capa externa:** Wix backend → Microsoft Graph v1.0 → SharePoint es el único writer previsto. Power Automate se limita a alertas y conciliación auxiliar. No recrear RawSourceOutbox ni el pipeline RAW retirado.

**Baseline funcional previo a barreras de seguridad verificado:** `b4c6b495c49b4bcf462686b06608d0c91e8d7220` (referencia histórica de funcionalidad, no SHA actual ni evidencia Runtime). La topología confirmada es la misma colección física `MovimientosCaja`. No hay dos colecciones físicas ni una caja unificada. Sandbox/Live no se deben inferir a partir del nombre de la colección: comprobar el data plane real.

## 3. Implementación de código revisada

| Dominio | Implementación localizada en main | Aceptación |
|---|---|---|
| TPV RBAC | `security.js`, `tpvMemberRolesCore.js`; MEMBER compara subject/token con miembro actual y consulta `currentMember.getRoles()`; USER requiere rol Wix permitido; Bookings Staff solo atribuye; manager-only exige PROPIETARIO/Admin | Cambio propuesto en PR #1646; CI offline PASS en SHA `eb4c56a7da37c46f2483690088427097e49df93d`. Runtime por identidad: NOT RUN |
| Anotaciones QA CMS | `qaE2eAnnotations.web.js`, `qaE2eAnnotationsCore.js`, `dataAccess.js::insertItem/removeQaE2eAnnotation` | Refactor sin modo Draft ni bypass; CI/Runtime de la nueva rama pendientes |
| Pareja F1/F2 | `bookingSaga.js`, `bookingCore.js`, `citasManager.web.js`, journal y reconciliación dual | Reprogramación individual rechazada; operación dual exige exactamente dos bookings y recurso común. CI PASS. Writer V2 create F2/reschedule/cancelación Runtime: NOT RUN |
| Minimización Graph | `exports/sharePointSync.js`: eliminado `rawPayload`; dominios negocio emiten metadatos técnicos + SHA-256 opaco; `qaAnnotations` usa proyección allowlisted | Código y pruebas offline integrados. Ruta/ACL/upload/read-back Runtime: NOT RUN |
| Sync general SharePoint | Motor y cron existen; `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; worker cerrado. Dry-run lee fuentes y verifica Graph GET/hash sin upload, lock ni cursor | Código parcial; activación no autorizada; Runtime NOT RUN |
| TPV / caja | WebMethods, ledger, proyecciones, pagos offline secuenciales, devoluciones efectivo, arqueos y cierre Z presentes | CI offline PASS; venta/pago/read-back/conciliación/cierre E2E Runtime: NOT RUN |
| CMS Draft | Allowlist y scopes server-side durables; hooks mantienen restricciones por colección | Runtime, ciclo Draft/Published y matriz CRUD efectiva: NOT ACCEPTED |
| AEAT / C3 | Separación fiscal conservada; PR #1637 no modificó módulos AEAT ni writer fiscal C3 | Aislado y bloqueado para producción; no certificado fiscalmente |

La revisión de código de este lote se centró en PR #1637, sus productores/consumidores inmediatos y los contratos TPV/Bookings/QA/Graph. No se declara una auditoría exhaustiva de cada archivo del repositorio ni ausencia total de código muerto.

## 4. Wix y CMS — último estado tenant documentado

La última lectura documentada el 2026-12-23 identificó Wix Editor clásico, Velo activo y sitio en contexto Draft. Es evidencia fechada; no se ha repetido desde esta intervención.

- Política Bookings `bac104b4-3723-4217-a2ef-e6a9d3fe500e`: asignación documentada 48/48; F1 online 24/24; F2 oculta y `onlineBooking.enabled=false` 24/24; reprogramación nativa deshabilitada y cancelación 24h conservada. Read-back de configuración PASS; no demuestra ciclo de vida Runtime.
- Snapshot CMS histórico del 2026-12-22 (no vigente): `CajaActual=0`, `ControlOperativo=1`, `MovimientosCaja=1`, `HistoricoCierresZ=0`, `LibroAsientosContablesDetalle=0`, `AeatFiscalLedger=0`, `AeatFiscalOutbox=0`, `QAE2ESimulaciones=8`.
- **Consulta Wix Data API read-only + consistentRead del 2026-12-24:** 45 colecciones; `CajaActual` NATIVE/ADMIN-only con **0 items** (sin `CAJA_PRINCIPAL`); `MovimientosCaja` 1 registro `qa-evidence` sintético de 25 EUR, `projectionStatus=not-projected`, sin enlaces de apertura/arqueo/auditoría; `TransaccionesTPV` 8 registros `qa-evidence`, `status=simulated`, `sourceType=qa`, `requiresReconciliation=false`, EUR y un único `sessionId`; `QAE2ESimulaciones` 10 registros (2 `SYNTHETIC_TEST`, 8 `qa-evidence`); `ControlOperativo` 3 registros, 2 `RATE_LIMIT` de `TPV_READ`, sin lock TPV/FISCAL_LEDGER. No se consultaron campos PII, no se escribió ni borró nada.
- Los registros QA/sintéticos se conservan íntegros. El movimiento `not-projected` no se corrige ni elimina automáticamente. El bootstrap canónico está en código y se ejecuta dentro del flujo backend `abrirSesionCaja` tras autorización/validación; no se ha invocado Runtime, por lo que `CajaActual` continúa vacía y no existe evidencia de apertura de 300 EUR.
- Última lectura Automations V2 documentada: siete automatizaciones PREINSTALLED ACTIVE con cambio de estado bloqueado por Wix. No se han disparado ni neutralizado. Issue #520 abierta.
- No se ha verificado en esta intervención la revisión instalada, permisos efectivos, automatizaciones, ACL Graph ni estado Published.

**Snapshot histórico de aislamiento (2026-12-22):** Site Data Usage mostró entonces 16 colecciones NATIVE, 140 items LIVE / 148 SANDBOX. Este recuento está supersedido por la confirmación del propietario del 2026-12-24: CMS Sandbox eliminado y colecciones propias solo LIVE. Test Site comparte CMS con Published; las colecciones Wix App (Bookings, Orders, Payments y otras) también pueden producir efectos sobre el sitio publicado. No atribuir aislamiento a `rc=test-site`. Las escrituras E2E están BLOCKED: CMS Sandbox fue eliminado y no se debe pedir atestación de ese interruptor. La habilitación futura requiere entorno no productivo aislado o contención demostrada de datos LIVE compartidos, Wix Apps, automatizaciones/notificaciones y Payments TEST, más autorización específica. El contrato de anotaciones usa la colección NATIVE real `QAE2ESimulaciones`; no crear colecciones QA paralelas. El propietario designa la biblioteca SharePoint canónica para anotaciones y su reset controlado antes del despliegue real; ruta, ACL, upload/read-back y estado de esa biblioteca no se revalidaron en este corte.

## 5. Bloqueos de aceptación

| Prioridad | Issue | Trabajo pendiente |
|---|---:|---|
| P0 | #520 | Clasificar y contener efectos de automatizaciones Wix antes de pruebas que puedan dispararlas; no sortear bloqueos Wix |
| P0 | #525 | Probar concurrencia real de escritores `CajaActual`, recuperación y read-back Runtime |
| P0 | #1204 | Demostrar expiración Cart V2 y rechazo de pago tardío antes de cancelar una pareja |
| P0 | #1210 | Demostrar ciclo de vida nativo F2 tras pago único F1; no usar métodos de confirmación prohibidos para checkout eCommerce |
| P0 | #1212 | Obtener entorno no productivo válido para checkout Bookings con pago simulado y aislamiento real |
| P0 | #1403 | Aceptar mantenimiento CMS Draft con scopes/roles y matriz de operaciones por colección en Runtime |
| P1 | #1616 | Ejecutar pruebas Runtime de RBAC TPV tras integrar autorización por roles Wix |
| P1 | #471 / #435 | Demostrar aislamiento efectivo Sandbox/Live de CajaActual, MovimientosCaja y ControlOperativo; no asumir que Preview acredita el data plane |
| P1 | #188 | Validar área privada de cliente y acciones individuales/duales F1/F2 en Wix autenticado |
| P1 | #211 | Ejecutar campaña E2E de Bookings, Payments y agentes externos una vez satisfechas las precondiciones y sin efectos reales |
| P1 | #173 | Verificar carpeta física/ACL Graph y upload/read-back QA; después conciliar y resetear biblioteca QA |
| P1 | #523 / #522 | Reconciliar CitasF2 y flags de pago con Bookings V2 mediante lectura y eventos trazables |
| P0 futuro | #209 / #415 / #441 | Trabajo fiscal separado, fuera del MVP; producción y remisiones bloqueadas |

Los issues pueden conservar diagnósticos históricos ya corregidos. Prevalecen el código de `4b4b6c3013cd3f357fde81d01c8fdfc2e43d165c`, esta matriz y la evidencia más reciente. Issue abierta no significa que su descripción inicial siga describiendo el código actual.

## 6. Plan único de implementación y aceptación

1. **Precondiciones Runtime:** revalidar contexto Wix, identidad, roles y automatizaciones. No disparar eventos con posibles efectos externos sin contención soportada.
2. **TPV RBAC:** probar MEMBER STAFF, MEMBER PROPIETARIO, MEMBER sin rol, USER colaborador, USER Admin y anónimo. Verificar operaciones normales y manager-only.
3. **Anotaciones QA CMS:** Sandbox CMS fue eliminado; `rc=test-site` comparte CMS LIVE y no aísla escrituras. No ejecutar escrituras CMS desde Test Site por asumir aislamiento. Mantenerlas bloqueadas hasta disponer de entorno no productivo realmente aislado o contención demostrada de datos LIVE compartidos, Wix Apps, automatizaciones/notificaciones y Payments, más autorización específica. Cuando esos gates existan, usar `testRunId` UUID y marcador QA explícito en la colección NATIVE real `QAE2ESimulaciones`; no escribir Wix App collections desde una prueba de CMS. Conservar evidencias y verificar read-back/conciliación; no tocar ledgers ni filas heredadas.
4. **Entorno Bookings:** obtener y documentar un entorno no productivo que admita checkout Bookings sin fondos reales ni efectos sobre clientes. Test Purchase Flow de Stores no sustituye Bookings.
5. **F1/F2:** comprobar creación nativa, mismo recurso, GAP exacto, pago único F1, estado nativo F2, disponibilidad, reprogramación dual, cancelación emparejada, expiración y pago tardío. Ante ambigüedad, mantener pareja bloqueada y reconciliar; no rollback especulativo.
6. **TPV/caja:** venta, pagos mixtos secuenciales, devolución efectivo, ledger, apertura referencia 300 EUR, arqueo X, segundo recuento, cierre Z único, histórico read-only, concurrencia, idempotencia y read-back. Sin cargos reales.
7. **Graph QA:** usar la biblioteca SharePoint canónica (sin biblioteca QA paralela); preflight de ruta/ACL, upload de una anotación sintética allowlisted, read-back/checksum y conciliación. Mantener `QA_ANNOTATIONS_SYNC_ENABLED=false` hasta superar preflight y recibir autorización expresa. Identificar exactamente los testRunId que se resetearán antes del despliegue real. Sync general y cron siguen deshabilitados.
8. **CMS e históricos:** verificar scopes Draft en Runtime y clasificar filas heredadas sin inferir por fecha. Cualquier reset requiere identificación exacta, read-back y procedimiento aprobado.
9. **Fiscalidad:** mantener Veri*Factu, SIF productivo, C3 fiscal, certificados y remisiones AEAT fuera de este MVP.
10. **Documentación:** actualizar esta fuente única con SHA, entorno, identidad, pruebas, persistencia/read-back y bloqueadores. Actualizar contratos solo si cambia el contrato; no duplicar el estado.

## 7. Criterio de salida

No declarar GO ni publicar hasta demostrar los gates aplicables de seguridad, TPV, reservas, datos, automatizaciones, Graph, fiscalidad, operación y aceptación del propietario. CI verde, configuración tenant leída o código implementado no sustituyen E2E con persistencia y conciliación.

## 8. Documentos rectores

- [Canon](PROJECT-CANON.md) · [Directrices](PROJECT-DIRECTIVES.md) · [Contrato operativo](AI-OPERATING-CONTRACT.md)
- [Contrato TPV](TPV-UNIFIED-FLOW.md) · [Aceptación por dominio](AI-DOMAIN-ACCEPTANCE.md) · [Trazabilidad](REQUIREMENT-TRACEABILITY.md)
- [Arquitectura Wix→M365](architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md) · [Contrato QA CMS](architecture/QA-E2E-CMS-COLLECTION-CONTRACT.md)
- [Runbook Runtime](../tests/runtime/RUNTIME-TEST-PLAN.md) · [Matriz QA](../tests/runtime/QA-EXECUTION-MATRIX.md)


## 9. Corte de ejecución — 2026-12-24 (revisión PR #1674 y P0 CajaActual)

- **Baseline GitHub verificada:** `main@721815978c87aae72091c791b6948f70ab62233e`. En ese SHA, GitHub Actions `Backend offline quality gates — push — main` y `Wix platform guards` figuran `completed/success`. Esto acredita CI de ese commit, no Runtime Wix ni sincronización del Editor.
- **PR #1674** (`docs/reconcile-project-directives-20261224`, HEAD `513b19526b1bd34adceffd835601e12917edbb43`): revisión del diff documental completada. Los cambios sobre Test Site, CMS LIVE compartido, Payments TEST declarado y clasificación QA explícita son coherentes con la instrucción del propietario. Checks `Documentation quality` y `Backend offline quality gates` completados SUCCESS sobre ese HEAD. La PR permanece abierta y sin merge; no se ha fusionado por falta de autorización expresa de integración.
- **P0 CajaActual — código en main:** `obtenerEstadoCaja/CASHIER_STATE` es read-only y no crea el singleton. `SESSION_OPEN` ejecuta primero reconciliación estructural y, solo ante `TPV_CASH_REGISTER_NOT_PRESEEDED`, llama a `initializeTpvCaja(traceId)`; el inicializador usa lock de proyección, inserción del singleton canónico y read-back fuerte antes de informar éxito. Contrato documentado en `docs/TPV-UNIFIED-FLOW.md`. No se debe añadir un bootstrap silencioso a la lectura ni insertar directamente en CMS.
- **P0 CajaActual — tenant:** la última consulta Wix read-only documentada el 2026-12-24 encontró `CajaActual=0`, un registro sintético de 25 EUR en `MovimientosCaja` con `projectionStatus=not-projected` y ocho transacciones simuladas en `TransaccionesTPV`. No se han vuelto a leer los datos en este corte; se conserva como evidencia fechada, no como lectura nueva. No se modificaron ni borraron registros.
- **Aceptación pendiente:** ejecutar el flujo backend autorizado `SESSION_OPEN` con identidad STAFF válida, apertura de referencia de 300 EUR, segundo read-back de `CajaActual`, movimiento y auditoría correlacionados; probar replay e intentos concurrentes y conciliar el movimiento heredado sin proyectarlo automáticamente. No ejecutar en el Test Site compartido sin gates de efectos externos y autorización específica de escritura. Sin esa prueba, CajaActual continúa BLOCKED/NOT RUN en Runtime.
- **Límite del lote:** no se publicó Wix, no se cambió tenant/configuración, permisos, pagos, automatizaciones, notificaciones, colecciones ni datos productivos; no se invocó `SESSION_OPEN`.


---

## Reconciliación documental posterior a PR #1691, #1692 y #1699 — 2026-12-24

Este bloque prevalece sobre cualquier afirmación histórica anterior de este documento que lo contradiga. Corte de repositorio verificado: `main` en `f92a3b8eae8949a3084bc8275b8374ff55871527`.

### Integración de código y evidencias

- PR #1691: integrada; cambio de validación del modal TPV y aviso de devoluciones exclusivamente en efectivo desde TPV. SHA-256 de `#htmlTPV.txt` en la versión integrada: `ADEF267288687B92B568A1F7584C9D9CD0AA23E3D3320B20F9ECED9B23430E0C`.
- PR #1692: integrada; contrato SDK V2 de búsqueda de pedidos y ruta C3 trimestral canónica. La integración no acredita que exista la carpeta física `2026/T4` ni que se haya realizado upload/read-back.
- PR #1699: integrada; recuperación idempotente de proyecciones EventLog→CajaActual y transición CAS de estado pendiente a OK. No sustituir por PR #1686, que se cerró sin merge, ni por PR #1700, que se cerró sin merge. Se conserva el aislamiento del ledger TPV y el esquema de hash histórico presencial; no unificar ni migrar hashes históricos.
- Las carpetas QA_Annotations para `2026/12` (`01KPIOMP4PYMGK7Z4KMZHJLUXFS5WL4I2`) y `2027/01` (`01KPIOMP3PNSQRE5WWZRCJGO2K4XIR7KYP`) fueron reportadas como provisionadas. Esto no demuestra ACL efectiva, upload, checksum/read-back ni E2E.
- Se rechazan expresamente `InvoiceOutbox` y `tpvInvoiceV1Adapter`; no forman parte del MVP ni deben recrearse.

### Gates y límites que siguen vigentes

- Release/publicación: **NO-GO**.
- Veri*Factu/AEAT: aislado en `TEST_EXTERNAL`; producción fiscal y remisiones bloqueadas. No modificar `aeat*.js` ni `services/aeat_validator/`.
- `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; `QA_ANNOTATIONS_SYNC_ENABLED=false`.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`; `QA_RECORD_MARKERS_ENABLED=false`.
- No existe `CMS_DRAFT_MAINTENANCE_ENABLED` ni modo CMS Draft.
- No ejecutar cobros/capturas reales, notificaciones, automatizaciones, jobs, writers externos ni uploads SharePoint. Las anotaciones QA solo por su WebMethod específico y con datos sintéticos; no escrituras CMS de negocio durante el preflight.
- No usar `wix-data` directo ni `suppressAuth`.
- Test target declarado: `https://www.marianmadrid.es/?rc=test-site`. CMS opera en LIVE compartido; `rc=test-site` no aísla colecciones. Payments TEST es una declaración del propietario, no evidencia independiente de cada proveedor/flujo.
- No se ha acreditado que la versión integrada de `#htmlTPV.txt` esté pegada en Wix Editor. El hash anterior solo identifica el archivo versionado; la sincronización con el editor y la aceptación Runtime permanecen pendientes.

### Aceptación pendiente

1. Reconciliar CajaActual y ledger con lecturas fuertes, bootstrap singleton, apertura de referencia 300 EUR, concurrencia y recuperación en Wix Runtime; CI offline no acredita tenant.
2. Verificar el flujo de webhooks Wix nativos, filtros e idempotencia desde evento hasta proyección persistida.
3. Ejecutar E2E autenticado read-only de TPV en Test Site cuando esté disponible; las escrituras de QA requieren autorización/gates explícitos y datos PRUEBA.
4. Verificar F1/F2 en Runtime: creación auxiliar F2, mismo recurso, inicio exacto `F1.end + exposiciónDuracion`, cancelación y reprogramación dual.
5. Validar roles efectivos del tenant y pegar/verificar `#htmlTPV.txt` en Wix Editor.
6. Verificar ACL `Sites.Selected`, destino físico `2026/T4` y upload/read-back Graph únicamente tras autorización expresa. Las carpetas provisionadas no son prueba de estos pasos.

**Alcance de evidencia:** esta actualización reconcilia el estado documental con los merges y límites comunicados/verificados en el corte indicado. No afirma pruebas Runtime, E2E, tenant, SharePoint ni publicación que no se hayan ejecutado.


### Distinción de referencias GitHub en el corte documental
- HEAD de `main` al preparar esta actualización: `331c9e8184da386336dfda7ebd6798c4a60598c5` (consolidación documental posterior).
- Último HEAD funcional de referencia antes de esa consolidación documental: `f92a3b8eae8949a3084bc8275b8374ff55871527`.
- No confundir un commit documental de `main` con un cambio funcional Wix. La revisión de runtime/tenant sigue dependiendo de evidencias independientes.


## Reconciliación posterior a PR #1703 — 2026-12-24

- **PR #1703 MERGED** en `f04d5e3597eb25296d323393814963c608e203fd`; decisión expresa del propietario frente a #1699. Cambia el contrato interno de hashes: elimina el serializador interno presencial legado y verifica todos los registros con `buildEventLogFiscalChainPayload`. No altera el builder oficial AEAT en `aeatHash.js` ni los módulos fiscales oficiales.
- La misma PR elimina el filtro `.ne("recordSource", TPV_LEDGER_SOURCE)` de `reconciliarProyecciones` para reintentar todos los registros `PENDIENTE` con secuencia válida. Esto es intencional y aprobado por el propietario; no revertirlo por analogía con #1699. `updateCajaActualFromMovement` conserva la salida explícita `TPV_LEDGER_OWNED_BY_TPV_REPOSITORY` para movimientos del ledger TPV. El reconciliador completa el estado pendiente conforme al contrato aprobado; la proyección TPV sigue siendo responsabilidad del repositorio TPV.
- **HEAD funcional de referencia:** `f04d5e3597eb25296d323393814963c608e203fd` (merge #1703). El HEAD actual de `main` incluye después commits documentales #1707/#1708; no confundirlos con código funcional.
- CI de #1703 según evidencia de PR: Backend offline SUCCESS run `51518518979`; Wix platform guards SUCCESS run `51518518942`. Esta evidencia corresponde al HEAD exacto de #1703, no a Runtime Wix.
- La PR #1700 fue cerrada sin merge y no es la fuente de la integración; #1703 es la corrección aprobada e integrada. No reaplicar parches de #1699 que contradigan la decisión explícita de #1703.

**Aceptación aún pendiente:** pruebas Runtime/tenant de recuperación, locks, CajaActual y conciliación. La intención aprobada del reconciliador no sustituye la verificación E2E ni autoriza escritores productivos.


## Revalidación tenant Wix y automatizaciones — 2026-12-24 07:24 Europe/Madrid

- **GetSiteContext actual:** sitio Marian Madrid (`188bed94-177c-4bc9-a9f0-35080d874f3e`) figura **Published**, Editor clásico, Velo activo, EUR y Europe/Madrid. Esta lectura actual sustituye las menciones históricas a estado Draft como estado vigente. No demuestra por sí sola disponibilidad del Test Site, sincronización del código GitHub con el Editor ni ejecución Runtime.
- **Automations V2, consulta read-only completa:** 163 automatizaciones devueltas en 2 páginas; 7 `ACTIVE`, 156 `INACTIVE`, 0 archivadas. Consulta adicional con `configuration.status=ACTIVE` y `origin IN (USER, APPLICATION, RECIPE)` devolvió 0; las 7 activas son `PREINSTALLED`. La API documenta que la consulta incluye automatizaciones específicas del sitio y preinstaladas, limitadas a las apps instaladas en el sitio.
- **Activas y efectos identificados por configuración:** `Notify customer when you save their card details` (email disparado por guardado de tarjeta); `Send an email to proceed with a task`; `Aria Assistant send wix notification` (notificación de plataforma); `Send email confirmation to site members`; `Send subscription confirmation email`; `cms items limit warning email`; `Send site members a reset password email`. No se detectaron automatizaciones activas USER/APPLICATION/RECIPE ni triggers activos de Bookings en esta consulta. Las activas siguen siendo efectos externos potenciales según su trigger; no se dispararon ni modificaron.
- La consulta V2 no sustituye la auditoría de efectos nativos de Wix Apps ni prueba configuración de destinatarios, plantillas o entrega real; no activar eventos para probarlo.
- **Decisión de ejecución:** no desactivar automatizaciones preinstaladas ni modificar el tenant sin autorización específica. Antes de E2E, excluir casos que puedan disparar notificaciones/email de confirmación, guardado de tarjeta o flujos de miembros; solo read-only hasta que se definan los casos y barreras concretas.


## Reconciliación funcional posterior a PR #1714 y #1717 — 2026-12-24

- **HEAD actual:** `main` = `e6cf9e85222be9e4bb1c7fc391f4006530941010`.
- **PR #1714 MERGED** en `133044d9dd154d4a21e8e238412479f38cee8eb1`: `#htmlWidgetCustomService.txt` envía `messageId` y `requestId` con el mismo valor, conforme al contrato de `widgetBridge.js`; mantiene nonce, origen, bridgeId y allowlist. CI exacto Backend quality gates, platform-guards y Markdown local links SUCCESS. Runtime/Test Site no ejecutado.
- **PR #1717 MERGED** en `e6cf9e85222be9e4bb1c7fc391f4006530941010`: ESLint reconoce `BigInt`/`globalThis` como globals ES2021 readonly; `FIELD_TRACE_ID` deriva de `BOOKING_FIELDS.TRACE_ID`; `fiscalRecipient` queda disponible en catch para recuperación idempotente. CI exacto Backend quality gates, platform-guards y Markdown local links SUCCESS. Esto resuelve diagnósticos estáticos; no acredita compatibilidad Runtime Wix ni deployment real.
- PR #1715 se cerró por solapamiento documental con #1714; su trabajo fue trasladado a #1717. No reabrir #1715 ni duplicar los cambios.
- PRs abiertas: 0. Issues abiertas: 29. #435 y #471 cerradas como obsoletas por eliminación del modo Sandbox y CMS LIVE compartido; #209 reencuadrada fuera del MVP.
- No se ha sincronizado el código al Editor ni publicado/desplegado por estas PRs. Test Site Runtime y E2E continúan NOT RUN; Release NO-GO.


## Hallazgo histórico CMS Draft — SUPERADO por el refactor del 24-12-2026

El modo Draft, sus scopes, WebMethods genéricos y bypass de hooks descritos en el análisis original se han retirado en la rama `refactor/remove-cms-draft-maintenance-gates`. La nota histórica no describe el código de esta rama ni debe utilizarse como instrucción operativa. La integridad append-only y el aislamiento AEAT se mantienen.


## Revalidación tenant Wix LIVE — 2026-12-24 07:36 Europe/Madrid

Lecturas Wix Data API REST con `consistentRead=true`, solo lectura y campos allowlisted:
- `CajaActual`: **0 registros**.
- `MovimientosCaja`: 1 registro `qa-evidence`, `environment=synthetic`, `recordSource=qa`, `testRunId=TPV-1797976047595`, `projectionStatus=not-projected`, `estadoEnvioAEAT=aislado-no-enviado`. No es operación comercial ni se ha proyectado.
- `TransaccionesTPV`: 8 registros, todos `status=simulated`, `sourceType=qa`, `recordNature=qa-evidence`, mismo `sessionId=TPV-1797976047595`, `requiresReconciliation=false`.
- `HistoricoCierresZ`: 0 registros.
- `ControlOperativo`: 37 registros: 33 `WEBHOOK_EVENT/COMPLETED`, 3 `RATE_LIMIT/ACTIVE` y 1 `ALERT/OPEN`; 0 locks activos de tipos SLOT_LOCK/IDEMPOTENCY/TPV_REFUND_LOCK/TPV_SESSION_LOCK/TPV_PHYSICAL_LEDGER_LOCK.
- `QAE2ESimulaciones`: 11 anotaciones; 2 anotaciones nuevas `SYNTHETIC_TEST/WIX_LIVE_CMS` (`CMS-DATA-API-ROUNDTRIP=PASS`, `TPV-CMS-READONLY-AUDIT=PASS`, `TPV-RUNTIME-ACCEPTANCE=BLOCKED`) y 9 evidencias históricas protegidas del test-run `TPV-1797976047595`.
- No se modificó ni eliminó ningún registro. Los campos leídos no incluyen datos personales ni importes.

**Impacto:** caja principal no inicializada, sin cierre Z histórico y una única proyección de movimiento sintético sin proyectar. Los ocho registros TPV simulados no requieren reconciliación y no equivalen a ventas reales. No insertar manualmente ni abrir CajaActual desde CMS; resolver por WebMethod canónico con gate Runtime autorizado. CI offline no acredita el tenant.


## Reconciliación posterior a PR #1720 y #1721 — 2026-12-24

- **HEAD main/funcional:** `32e247623b6b329c421432bc932efef7f2954dc3`.
- PR #1720 MERGED: snapshot tenant LIVE actualizado con `CajaActual=0`, `MovimientosCaja=1` QA sintético `not-projected`, `TransaccionesTPV=8` simuladas, `HistoricoCierresZ=0`, `ControlOperativo=37` (33 webhook completados, 3 rate limit activos, 1 alerta abierta) y `QAE2ESimulaciones=11`.
- PR #1721 MERGED en `e98d4b9057a8b73201dda4e1c2cf27e667119b81`: primera apertura (`INITIAL_DECLARATION`) pre-rellena `300,00` editable; cierre Z heredado mantiene importe readonly y cierre legacy sin fondo sigue exigiendo declaración. Backend `initializeTpvCaja` solo crea singleton CERRADA a cero; no abre caja.
- **SHA-256 actual de `#htmlTPV.txt`:** `ADEF267288687B92B568A1F7584C9D9CD0AA23E3D3320B20F9ECED9B23430E0C`. El hash anterior E79D... queda obsoleto tras PR #1721.
- El archivo sigue sin sincronización/confirmación en Wix Editor; no se ha ejecutado `SESSION_OPEN`, no se ha inicializado `CajaActual` y no se ha escrito en LIVE.


## Permisos QA nativos Wix — 2026-12-24

- `createQaE2eAnnotation` y `readQaE2eAnnotations`: `Permissions.SiteMember`.
- `cleanupQaE2eAnnotations`: `Permissions.Admin`.
- Eliminados `requireTpvStaffCollaboratorAccess` y `requireTpvMarianManager` de este writer. La autorización de invocación depende de Wix; la lógica conserva solo validación del esquema, alcance de anotación sintética y protección de evidencias.


## Permisos QA nativos Wix — PR #1726 — 2026-12-24

- `createQaE2eAnnotation` y `readQaE2eAnnotations`: `Permissions.SiteMember`.
- `cleanupQaE2eAnnotations`: `Permissions.Admin`.
- PR #1726 integrada en `f42b5836652670f0e4204c33b852541d77ad6813`; Backend quality gates, platform-guards y Markdown local links SUCCESS sobre SHA `42de51a9a183025711300a7ba62331e2acab8546`.
- Eliminados los guards backend `requireTpvStaffCollaboratorAccess` y `requireTpvMarianManager` de este writer. Se conserva validación del esquema, alcance exacto de testRunId/qaMarker, protección de evidencias históricas y read-back de limpieza.
- La autorización de invocación usa permisos nativos Wix: Site Member limita a miembros autenticados; Admin limita a propietarios y colaboradores del sitio. No se han ejecutado pruebas Runtime ni se han modificado los permisos de la colección.
