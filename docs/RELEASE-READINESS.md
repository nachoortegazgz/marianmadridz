# Release readiness — Marian Madrid

**Revisión:** 2026-12-04 22:46 CET · **HEAD main:** `a1faa35bbbaf4a5b74fa9c4016e91dc0e9305014`  
**Veredicto global: NO-GO comercial.** CI actual falla en dependency audit y Bookings Runtime E2E no está aceptado.

El código versionado supera los gates offline en el HEAD revisado. No existe evidencia suficiente para aceptar el MVP en Wix Runtime ni para operar comercialmente.

## Matriz de aceptación

| Dominio | Estado | Evidencia necesaria para aceptar |
|---|---|---|
| Capa 0 — seguridad, DAL, validación y persistencia | CI offline PASS | Runtime de WebMethods, permisos, errores, persistencia, locks e idempotencia |
| Capa 1 — Bookings simples/duales | Datos CMS parcialmente verificados; Runtime E2E NO PASS | 17/17 CitasF2 tienen campos requeridos y formato correcto; 4 pares duales cumplen recurso/gap. 6 estados divergen del nativo, 6 SIMPLE sin identidad/evidencia completa, 2 nativas activas sin proyección; ONLINE/add-ons no probados. Ejecutar creación, cancelación, reprogramación y read-back en Preview |
| Capa 2 — TPV/caja | Implementación integrada; Runtime no comprobado | Apertura, venta, medios de pago, movimientos, refund, X/Z, ledger físico, read-back y conciliación |
| Capa 3 — auditoría/exportación | Parcial / transporte no comprobado | Exportación, custodia, permisos y recepción efectiva |
| Fiscal/SIF/Veri*Factu | No habilitado | Requisitos BOE/AEAT, vectores oficiales, configuración aprobada, cadena, remisión y recuperación |
| Git↔Wix | No comprobado | SHA/fingerprint real en Editor/Published y correspondencia con main |
| Hardware | No comprobado | Impresora, cajón y lector físicos en flujo real |

## Evidencia CI vigente

- Backend quality gates: [run 47429342483](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47429342483) — FAILED en `Audit dependencies`; no hay nuevo recuento PASS de suite en este HEAD.
- Secret scanning: [run 47429342172](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47429342172) — SUCCESS.
- Artefacto npm audit: 1 HIGH, 7 MODERATE, 0 CRITICAL. El paquete directo en lock es `cross-spawn@7.1.0`; el advisory HIGH afecta a `<7.1.1`. No se ha aplicado todavía la actualización.
- PR #941 está MERGED en `a1faa35`; PR #942 sigue abierta y no acredita Runtime.

Esto acredita únicamente los gates ejecutados por GitHub Actions. No equivale a Wix Preview/Runtime, prueba de navegador, conciliación CMS, aceptación fiscal ni GO comercial.

## Bloqueadores

- [#416 P0](https://github.com/nachoortegazgz/marianmadridz/issues/416): singleton CajaActual legacy y compensaciones pendientes; apertura controlada 300,00 € y read-back Runtime aún no ejecutados.
- [#209 P0](https://github.com/nachoortegazgz/marianmadridz/issues/209): SIF/Veri*Factu; mantener fail-closed hasta completar y aprobar el sistema.
- [#211 P1](https://github.com/nachoortegazgz/marianmadridz/issues/211): Bookings + Payments + agentes externos. Snapshot actual: 6 estados CitasF2 divergentes, 6 reservas SIMPLE sin evidencia completa, 2 nativas activas sin proyección, sin BOOKING_CANCELED markers; E2E autenticado pendiente.
- [#164 P1](https://github.com/nachoortegazgz/marianmadridz/issues/164): bridge del calendario; handshake de navegador/Preview y read-back pendientes.
- CI P1: dependency audit detecta 1 HIGH en `cross-spawn@7.1.0`; corregir lockfile y recuperar CI antes de liberar.

## Auditoría Bookings/CitasF2

La lectura consistente de Wix del 2026-12-04 se documenta en [auditoría detallada](qa/2026-12-04-bookings-live-readonly-audit.md). No se realizaron escrituras. El miembro de prueba existe y está aprobado/verificado, pero no se ha demostrado una sesión browser activa. Los 17 registros CitasF2 pasan integridad estructural; el flujo completo no pasa por divergencias de estado, falta de evidencia en seis registros SIMPLE y ausencia de pruebas ONLINE/add-ons. Los cuatro pares duales persistidos sí cumplen profesional y gap.

## Gates obligatorios de salida

1. Identificar el SHA/fingerprint realmente instalado en Wix.
2. Ejecutar E2E autenticado de reservas simples/duales, ONLINE/Cart V2, add-ons, calendario y read-back CitasF2; resolver las seis divergencias y clasificar los seis registros SIMPLE sin evidencia.
3. Resolver #416 con lectura previa, writer/lock canónico, read-back y conciliación; no editar ledgers.
4. Completar ciclo TPV en el sitio QA con datos sintéticos identificables y sin efectos externos reales.
5. Acreditar Orders/Payments, cancelaciones, devoluciones y automatizaciones sin duplicados ni estados huérfanos.
6. Completar Capa 3, exportaciones y pruebas de hardware aplicables.
7. Resolver #209 con fuentes BOE/AEAT vigentes, vectores oficiales y aprobación del titular/asesoría. No enviar datos fiscales reales durante QA.
8. Registrar SHA, entorno, identidad/rol, caso, traceId/testRunId, resultado, read-back y logs seguros.
9. Obtener aprobación expresa del propietario antes de cualquier GO comercial.

## Reglas de interpretación

- CI, lint, mocks y tests offline no prueban Wix Runtime.
- Preview/Runtime no acredita por sí solo conformidad fiscal ni operación comercial completa.
- Un pedido no demuestra pago recibido; un estado Wix PAID no demuestra conciliación física de caja.
- No borrar ledgers, movimientos contabilizados ni cierres. Rectificaciones append-only.
- No ejecutar reconciliadores, crons ni writers sobre CMS con snapshots históricos o sin correlación del origen.
- No habilitar remisión AEAT, firma fiscal ni cobros reales por el mero hecho de que CI esté verde.

**Decisión:** mantener NO-GO comercial hasta cerrar todos los gates aplicables y obtener aprobación expresa.
