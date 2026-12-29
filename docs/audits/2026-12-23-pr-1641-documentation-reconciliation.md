> **SNAPSHOT HISTÓRICO — 2026-12-23:** cualquier afirmación de SharePoint writer default-off/gate global en este informe quedó supersedida por PR #2223, integrada en `main@7073ab7`. El cron actual está programado y puede intentar Graph writes si se publica; este informe no acredita Runtime ni permisos. Prevalecen [STATE-NOW](../STATE-NOW.md) y [Integraciones](../integraciones/README.md).

# Auditoría de consolidación documental — 2026-12-23

## Alcance

Corte realizado sobre la rama `audit/mvp-h1-reconcile-2026-12-23` del repositorio `nachoortegazgz/marianmadridz`, PR [#1641](https://github.com/nachoortegazgz/marianmadridz/pull/1641). No se modifica `main`, no se fusiona ni se publica.

## Baseline

- Base de la PR: `main` @ `e2109539bedf04236ff7701cd4d065e1118b9188`.
- Head observado antes de esta actualización documental: `c9daa0cddc723dfe1f77428f2dc63fb0eab80e67`.
- PR abierta, no fusionada.
- Documentos obligatorios presentes en la rama: `AGENTE.md`, `README.md`, `docs/INDEX.md`, `docs/AI-CONTEXT.md`, `docs/STATE-NOW.md`, `docs/AGENT-EXECUTION-ALGORITHM.md`.

## Cambios consolidados en esta rama

- Lectura de reservas nativas migrada en `src/backend/exports/sharePointSync.js` a Bookings Reader V2 (`extendedBookings.queryExtendedBookings`).
- Filtros/orden según la tabla oficial de filtros: `updatedDate` y `status` sin prefijo; payload anidado `extendedBookings[].booking`; cursor `pagingMetadata.cursors.next`.
- Cobertura contractual para reserva modificada recientemente y paginación.
- Protección server-side de las nueve evidencias QA asociadas a `TPV-1797976047595`; no se borraron ni alteraron.
- Test de concurrencia de bootstrap CajaActual: un singleton cerrado, idempotencia y ausencia de movimientos/transacciones.
- Runner offline emite suite activa y aplica timeout individual de 120 s para diagnosticar bloqueos.

## CI — evidencia del SHA

Runs asociados por GitHub al head de PR:
- Backend quality gates: [51380330866](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51380330866) — **FAIL**.
- Wix platform guards: 51380330865 — **PASS**.
- Documentation quality: 51380330665 — **PASS**.

Detalle backend:
- Preparación, sincronización package/lockfile, sintaxis de runners, instalación de dependencias, dependencias críticas y compatibilidad CommonJS VeriFactu: PASS.
- Layer 1: 61 suites / 759 tests PASS, 0 fallos.
- Layer 2: 45 suites; 378 tests PASS; una suite fallida.
- `sharePointSync.test.mjs`: timeout individual de 120 s, `ETIMEDOUT: spawnSync ... node ETIMEDOUT`, 0 tests ejecutados. El log no expone test/hook interno ni causa raíz.
- Suite offline completa, tests P0 modificados, SDK checks y ESLint: SKIPPED por fallo previo. No declarar CI completa.

## Seguridad y límites

- AEAT/SIF no se modifica; Veri*Factu fuera del MVP operativo, producción fiscal bloqueada, solo TEST_EXTERNAL.
- Writer SharePoint deshabilitado (`SHAREPOINT_SYNC_CONFIG.ENABLED=false`); sin Graph upload/read-back.
- Nueve registros QA conservados íntegros; sin borrado/reset.
- CajaActual sin inicializar; no se abrió sesión.
- Sin cobros reales, notificaciones, reservas LIVE, escrituras tenant ni despliegue.
- Wix Runtime/Preview E2E y publicación: NOT RUN.
- Release comercial/publicación: **NO-GO**.

## Causa y continuación

Causa inmediata de CI: timeout individual de la suite `sharePointSync.test.mjs`. Causa interna: **no determinada**. Siguiente prioridad P0: reproducir/aislar suite, identificar test o hook bloqueado, corregir causa raíz sin debilitar assertions y repetir CI sobre un nuevo SHA. No aumentar el timeout ni saltar la suite como sustituto del diagnóstico.

## Fuentes contractuales

- Wix Bookings Reader V2 — Query Extended Bookings: https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-reader-v2/query-extended-bookings
- Wix Bookings Reader V2 — Supported Filters: https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-reader-v2/supported-filters
