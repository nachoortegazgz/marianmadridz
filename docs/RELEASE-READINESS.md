# Release readiness — Marian Madrid

**Revisión:** 2026-12-05 · **HEAD revisado:** `f7c94edd6135f39093344b3cf63b6eb0540334b8`  
**Veredicto global: NO-GO comercial.**

El código versionado supera los gates offline en el HEAD revisado. No existe evidencia suficiente para aceptar el MVP en Wix Runtime ni para operar comercialmente.

## Matriz de aceptación

| Dominio | Estado | Evidencia necesaria para aceptar |
|---|---|---|
| Capa 0 — seguridad, DAL, validación y persistencia | CI offline PASS | Runtime de WebMethods, permisos, errores, persistencia, locks e idempotencia |
| Capa 1 — Bookings simples/duales | Implementación integrada; Runtime no comprobado | Crear, confirmar, cancelar y reprogramar F1/F2; gap, profesional, compensación y read-back |
| Capa 2 — TPV/caja | Implementación integrada; Runtime no comprobado | Apertura, venta, medios de pago, movimientos, refund, X/Z, ledger físico, read-back y conciliación |
| Capa 3 — auditoría/exportación | Código integrado; transporte Runtime no comprobado | PR #951 integra paquete C3 determinista, clasificación por marcador canónico, outbox append-only con paginación y verificación de read-back Graph; falta verificar sitio/biblioteca, secretos y recepción efectiva en SharePoint |
| Fiscal/SIF/Veri*Factu | No habilitado | Requisitos BOE/AEAT, vectores oficiales, configuración aprobada, cadena, remisión y recuperación |
| Git↔Wix | No comprobado | SHA/fingerprint real en Editor/Published y correspondencia con main |
| Hardware | No comprobado | Impresora, cajón y lector físicos en flujo real |

## Evidencia CI vigente

- PR #951 backend offline quality gates: [run 47475510914](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47475510914) — SUCCESS antes del merge.
- PR #951 secret scanning: run `47475510908` — SUCCESS.
- Suite: `118 suites / 1.062 PASS / 0 FAIL`; Layer 1 `40 suites / 523 PASS / 0 FAIL`; Layer 2 `18 suites / 291 PASS / 0 FAIL`.
- Wix SDK checks y `npm run lint`: SUCCESS.
- Audit artifact: 13 moderadas, 0 altas y 0 críticas.
- Post-merge: backend run `47475620054` pendiente al redactar esta revisión; secret scanning run `47475620120` SUCCESS.

Esto acredita únicamente los gates ejecutados por GitHub Actions. No equivale a Wix Preview/Runtime, prueba de navegador, conciliación CMS, aceptación fiscal ni GO comercial.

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
