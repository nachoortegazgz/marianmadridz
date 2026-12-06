# Release readiness — Marian Madrid

**Revisión:** 2026-12-06 · **HEAD main revisado:** `aa2025a8b03397b11913433e9bd2191042cf6b11`  
**Veredicto global: NO-GO comercial.**

El código versionado supera los gates offline en el HEAD revisado. No existe evidencia suficiente para aceptar el MVP en Wix Runtime ni para operar comercialmente.

## Matriz de aceptación

| Dominio | Estado | Evidencia necesaria para aceptar |
|---|---|---|
| Capa 0 — seguridad, DAL, validación y persistencia | CI offline PASS | Runtime de WebMethods, permisos, errores, persistencia, locks e idempotencia |
| Capa 1 — Bookings simples/duales | Implementación integrada; Runtime no comprobado | Crear, confirmar, cancelar y reprogramar F1/F2; gap, profesional, compensación y read-back |
| Capa 2 — TPV/caja | Implementación integrada; Runtime no comprobado | Apertura, venta, medios de pago, movimientos, refund, X/Z, ledger físico, read-back y conciliación |
| Capa 3 — auditoría/exportación | Base #951 integrada; endurecimiento de writers en PR #966 (abierta, no integrada); Runtime no comprobado | PR #951 integra paquete C3 determinista, clasificación por marcador canónico, outbox append-only con paginación y verificación Graph. La rama #966 añade validación estricta de metadatos de manifiesto, entrega y reintentos con regresiones offline; falta merge/post-merge CI y verificar permisos, entrega y read-back efectivos en SharePoint |
| Fiscal/SIF/Veri*Factu | No habilitado | Requisitos BOE/AEAT, vectores oficiales, configuración aprobada, cadena, remisión y recuperación |
| Git↔Wix | No comprobado | SHA/fingerprint real en Editor/Published y correspondencia con main |
| Hardware | No comprobado | Impresora, cajón y lector físicos en flujo real |

## Evidencia CI vigente

- [Base main] HEAD `aa2025a8b03397b11913433e9bd2191042cf6b11`. El estado resumido de las áreas previamente integradas permanece en [STATE-NOW](STATE-NOW.md); los números de ejecuciones anteriores son históricos.
- [PR #966, rama aún no integrada] Backend offline quality gates: [run 47600190049](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47600190049) — SUCCESS.
- [PR #966] Suite: `118 suites / 1.064 PASS / 0 FAIL`; Layer 1 `40 suites / 525 PASS / 0 FAIL`; Layer 2 `18 suites / 291 PASS / 0 FAIL`; `integrationOutbox.contract.test.mjs`: `8 PASS / 0 FAIL`.
- [PR #966] Wix SDK checks (eCommerce Cart, eCommerce Transactions y TPV), ESLint y secret scanning: SUCCESS. Secret scanning: [run 47600190100](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47600190100).
- [Pendiente] Post-merge CI sobre el SHA resultante de main: no existe aún porque PR #966 sigue abierta.

Esto acredita únicamente los gates offline ejecutados por GitHub Actions sobre la rama de PR #966. No equivale a Wix Preview/Runtime, prueba de navegador, conciliación CMS, entrega real Graph/SharePoint, aceptación fiscal ni GO comercial.

## Bloqueadores

- [#416 P0](https://github.com/nachoortegazgz/marianmadridz/issues/416): compensaciones y singleton de caja; exige snapshot read-only actual y reconciliación canónica trazable.
- [PR #946 P0](https://github.com/nachoortegazgz/marianmadridz/pull/946): autorización de WebMethods TPV. No fusionar hasta demostrar que un MEMBER sin rol/página autorizada no puede invocar directamente los métodos y que un colaborador USER autorizado conserva acceso.
- [#209 P0](https://github.com/nachoortegazgz/marianmadridz/issues/209): SIF/Veri*Factu; mantener fail-closed hasta completar y aprobar el sistema.
- [#211 P1](https://github.com/nachoortegazgz/marianmadridz/issues/211): Bookings + Payments + agentes externos; E2E autenticado pendiente.
- [#164 P1](https://github.com/nachoortegazgz/marianmadridz/issues/164): bridge del calendario; E2E navegador pendiente.

## Gates obligatorios de salida

1. Identificar el SHA/fingerprint realmente instalado en Wix.
2. Ejecutar E2E autenticado de reservas simples/duales y calendario.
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
