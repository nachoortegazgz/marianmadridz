# HANDOFF OPERATIVO — 2026-12-31 · CORTE POST PR #2306

## Estado GitHub
- Repositorio `nachoortegazgz/marianmadridz`, rama `main`.
- HEAD verificado: `bdccc78335c834b34be36af6ce34c3b37b2526e5`.
- PR #2300, #2304 y #2306 fusionadas; PR #2305 es la única abierta al corte.
- CI exacto: Backend [52899144786](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52899144786) y Wix platform guards [52899144714](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52899144714): SUCCESS.
- RELEASE: **NO-GO**.

## Trabajo consolidado
- Reservas: 15 días futuros, máximo 3 add-ons, NO_FEE compatible con online nativo.
- Pricing Plans retirado del flujo público de reservas; la dependencia en lockfiles Wix y la validación del registro legado quedan como deuda delimitada.
- Marcadores automáticos QA retirados; la clasificación de nuevas operaciones corresponde al operador.
- TPV: contrato de pago V1, capacidades UI por rol y mejoras de accesibilidad.
- TPV sale timestamp: una sola fecha de servidor alimenta metadatos de venta y payment intents; prueba contractual integrada.

## Invariantes
- AEAT writes false; producción no aprobada; entorno fiscal TEST_EXTERNAL.
- SharePoint sync y execution trace sync deshabilitados.
- Fichajes writes deshabilitados.
- Acceso CMS por dataAccess.js con auth.elevate.
- RELEASE: **NO-GO**.

## Trabajo consolidado
- Reservas: 15 días futuros, máximo 3 add-ons, servicios NO_FEE compatibles con online nativo.
- Pricing Plans retirado del flujo público de compra/reserva. Queda la dependencia en el lock generado de Wix y el validador del tipo de catálogo legado; no borrarlos sin reconciliación del módulo instalado y read-back del registro.
- Marcadores automáticos QA retirados de runners; trazas sintéticas históricas no se borraron.
- TPV: contrato de pago V1, capacidades de UI por rol y mejoras de accesibilidad.
- No se han publicado cambios Wix ni modificado CMS/tenant en esta consolidación.

## Invariantes
- AEAT writes false; producción no aprobada; entorno fiscal TEST_EXTERNAL.
- SharePoint sync y execution trace sync deshabilitados.
- Fichajes writes deshabilitados.
- Acceso CMS por dataAccess.js con auth.elevate.
- RELEASE: **NO-GO**.

## Pendientes críticos
- #1212 / #1210 / #1204 — Bookings checkout no productivo y lifecycle F2/Cart V2.
- #416 / #525 — conciliación de CajaActual y serialización de escritores.
- #290 — recuperación segura de claims webhook.
- #520 — historial/efectos de automatizaciones.
- #2254 / #2255 — privacidad Members y verificación visual Wix Editor.
- #1616 — RBAC TPV Runtime.
- #210 — protección de main sin verificar.
- #1931 — compatibilidad de SDK/dependencias.

## Evidencia y continuidad
- Fuente de estado: [STATE-NOW](STATE-NOW.md).
- Auditoría de consolidación: [GitHub, limpieza y deuda](audits/2026-12-31-github-state-revalidation.md).
- No confundir CI offline con Runtime, tenant, E2E o publicación. Las evidencias Wix/M365 previas conservan su fecha y no se revalidaron en este corte.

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
