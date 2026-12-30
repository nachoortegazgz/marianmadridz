# HANDOFF OPERATIVO — 2026-12-30

## Baseline al cierre

- Repositorio: `nachoortegazgz/marianmadridz`, rama `main`.
- HEAD: `602e89e1ee5fd1d6770a95005022a00401c40dba`.
- PR abiertas: 0.
- CI post-merge en ese SHA: Backend quality gates SUCCESS [52858315877](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52858315877). Layer 1 854 PASS, Layer 2 431 PASS, suite offline y 114 unit tests PASS, npm audit PASS, ESLint PASS.
- NPM audit: 0 HIGH, 0 CRITICAL, 7 MODERATE. No forzar actualización i18next fuera de rangos Wix; issue #1931.
- Wix GetSiteContext: Draft, Editor clásico, Velo habilitado. El propietario confirma GitHub `origin/main` y sincronización automática Wix Editor; no reconectar ni desconectar.

## Cambios integrados en esta intervención

1. PR #2265: reconciliador Cart V2 abandonado fail-closed; no cancela F1/F2 por una lectura puntual NOT_PAID cuando puede existir liquidación tardía. Alerta deduplicada y revisión manual.
2. PR #2267: retirado `confirmOrDeclineBookingElevated` del flujo Wix eCommerce; alerta de revisión si F2 no está nativamente CONFIRMED. No existe aún solución soportada demostrada para F2 online.
3. PR #2269: `js-yaml` 4.3.3 y auditoría npm en PR; HIGH/CRITICAL eliminadas, 7 MODERATE visibles.
4. Issue #523 cerrada tras read-back 18/18 CitasF2 vs Bookings V2, 5 cancelaciones con marker y 394 reservas nativas inventariadas.

## Bloqueos principales

- RELEASE NO-GO; no Runtime/Preview/E2E comercial validado.
- #1212: checkout Bookings no productivo no disponible/aceptado.
- #1210: F2 online puede permanecer CREATED; los métodos de confirmación de Bookings están prohibidos en checkout eCommerce.
- #1204: pago tardío Cart V2 no se ha probado en Runtime.
- #525: CajaActual tiene 0 registros; el único MovimientoCaja es sintético QA y no proyectado.
- #416: 0 PENDING_RECOVERY actual, pero CajaActual ausente y la trazabilidad de tres compensaciones fiscales históricas no se puede determinar.
- #290: 2 claims FAILED_RETRYABLE; no replay ni retry ejecutados.
- #520: 12 automatizaciones activas; las dos tareas Agent Maker programadas están INACTIVE. No disparar las restantes.
- #2254: Members FullData/PublicData read=ANYONE con campos sensibles; requiere privacidad por campo en Dashboard.
- #210: rulesets vacíos y branch-protection API 403.
- #2255: propietario confirma sincronización automática, pero falta read-back visual de cinco HTML Components y cuatro Custom Embeds.
- #1616 y #2236: RBAC TPV y My Bookings F1-only pendientes de Runtime.

## Siguiente orden de trabajo

1. Resolver el bloqueo de entorno Bookings no productivo con Wix; no generar reservas/pagos de prueba en el tenant actual.
2. Definir una vía soportada para F2 online que no invoque confirm APIs prohibidas; probar F1/F2 y disponibilidad antes de reabrir release.
3. Preparar aceptación TPV/CajaActual con un entorno aislado y registros PRUEBA explícitos; no inicializar CajaActual ni escribir CMS LIVE compartido.
4. Resolver los dos claims FAILED_RETRYABLE con trazabilidad de eventos originales y replay controlado; no reinyectar a ciegas.
5. Revisar historial de Automations y 12 activas sin disparar triggers.
6. Propietario: ajustar privacidad Members en Dashboard; administrador GitHub: habilitar ruleset/branch protection.
7. Wix Editor: read-back visual de cinco HTML Components y cuatro Custom Embeds; no usar Connect/Disconnect.
8. Mantener RELEASE NO-GO hasta aceptación Runtime y conciliación extremo a extremo.

## Invariantes de seguridad

- AEAT/Veri*Factu intacto; solo TEST_EXTERNAL; fiscal writes false; PRODUCTION_APPROVED false.
- SharePoint writer y execution trace sync deshabilitados.
- Control horario writes false.
- No pagos reales, emails, notificaciones, jobs, automatizaciones, writers externos, remisiones AEAT, cambios de ACL/secretos ni publicación.
- No usar datos de reserva actuales como QA si no están explícitamente marcados PRUEBA.
- Distinguir CI/offline de Preview, Runtime, tenant y E2E.
