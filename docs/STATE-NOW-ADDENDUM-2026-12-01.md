# STATE-NOW — addendum 2026-12-01

**Snapshot date:** 2026-12-01, auditoría de GitHub/documentación  
**Main inspected:** `c30fd8503f7c00d5344b58ca0f8c449653859b74`  
**Status:** addendum de continuidad; no sustituye ni elimina el histórico de [STATE-NOW](STATE-NOW.md).

> Consultar el HEAD, PR y workflows actuales al iniciar cada sesión. Este documento refleja únicamente lo observado al crear el addendum.

## 1. Estado resumido

- Código fuente en `main` observado en `c30fd850...`.
- PR #834 y #835 abiertas al momento de la inspección; cambios documentales y de CI pendientes de revisión/fusión.
- Release comercial: **NO-GO**.
- Wix Runtime actual: **no ejecutado en esta auditoría**.
- GetSiteContext/CMS live: **no consultado en esta auditoría**.
- No se hicieron escrituras, publicación, pagos, refunds, cierres ni cambios Wix.

## 2. CI y PR

Run [46673291137](https://github.com/nachoortegazgz/marianmadridz/actions/runs/46673291137):

| Suite | Resultado |
|---|---:|
| Layer 1 | 442/442 PASS |
| Layer 2 | 273/273 PASS |
| Suite completa | 919 PASS / 4 FAIL |
| Total suites | 100 |
| Estado global | FAIL |

La suite fallida identificada en logs es `wix.preview.workflow.contract.test.mjs`. Los fallos reflejan expectativas obsoletas del contrato del workflow. No constituyen prueba de fallo operativo de ventas/caja, porque esta ejecución es CI offline.

PR #834 propone separar PR checks sin credenciales Wix del Runtime manual autenticado. PR #835 alinea tests/etiquetas del workflow con esa separación. Revisar diffs combinados y checks antes de fusionar.

## 3. Runtime H1

Último run detallado consultado: [46600048745](https://github.com/nachoortegazgz/marianmadridz/actions/runs/46600048745).

Resultado histórico:
- `authenticatedBrowser=false`
- `iframeCount=0`
- `TPV_WIDGET_FRAME_NOT_FOUND`
- No se acreditó `MM_READY`, `MM_CONTEXT` ni `CASHIER_STATE`.
- No se invocaron WebMethods de negocio ni se realizaron escrituras operativas.

H1 continúa sin aceptación Runtime acreditada. No afirmar que este bloqueo esté resuelto sin un run posterior satisfactorio.

## 4. TPV — estado de código y aceptación

Flujo: `#htmlTPV.txt → widgetBridge.js → tpvPageController.js → WebMethods TPV → repositorio/CMS/Wix Apps → read-back`.

- Efectivo: conectado en código según cambios recientes; aceptación Runtime pendiente.
- Tarjeta: proveedor no integrado/acreditado.
- Refund: contrato de no disponibilidad explícito; integración nativa y ledger inverso pendientes.
- `PAYMENT_SIMULATE`: simulador determinista sin PSP, persistencia ni efectos externos.
- Impresión integrada de ticket de venta y hardware: no acreditados.
- Revisar discrepancia entre bootstrap automático durante inicialización del widget y contrato Runtime de bootstrap explícito mediante `SESSION_OPEN`. `CASHIER_STATE` debe permanecer como lectura si ese contrato se confirma tras inspeccionar consumidores y backend.

## 5. Otras capas — datos históricos a revalidar

- CitasF2/Bookings: documentación anterior describe divergencias de estado y reconciliador implementado, pero ejecución live no acreditada.
- Dos casos financieros históricos (18,15 € y 92,45 €) requieren correlación de Orders/Payments/Refunds antes de cualquier compensación.
- SharePoint/Capa 3: preparación parcial; transporte y recepción no acreditados.
- Capa 0: revisar pendientes de propagación de errores, contratos monetarios, matriz global de writers/idempotencia y auditoría de consumidores.
- VERI*FACTU debe permanecer aislado del circuito de pruebas sintéticas; no bloquear pruebas de caja que no produzcan efectos fiscales reales.

No utilizar estos datos históricos para mutar CMS/Bookings/Orders sin un read-back nuevo y correlación individual.

## 6. Siguiente secuencia recomendada

1. Revalidar HEAD, PR #834/#835 y checks.
2. Cerrar los contratos CI y conseguir suite completa PASS en el SHA actualizado.
3. Resolver bootstrap y actualizar tests del flujo.
4. Recuperar sesión Playwright autenticada y localizar el HTML Component en Preview.
5. Acreditar bridge/read-only con artefactos y SHA.
6. Confirmar aislamiento y destino de escrituras.
7. Ejecutar E2E sintético de caja/efectivo, movimientos, Ticket X/Z, read-back y conciliación.
8. Revalidar reservas, compensaciones y Capa 3.
9. Actualizar este snapshot y RELEASE-READINESS con evidencias concretas.

## 7. Clasificación de certeza

- **VERIFICADO — GitHub:** SHA main, PR #834/#835 y run CI #46673291137.
- **VERIFICADO — estático:** archivos seleccionados de widget, bridge y controlador.
- **DOCUMENTADO — histórico:** run Runtime #46600048745 y observaciones anteriores de Bookings/finanzas.
- **NO COMPROBADO en esta auditoría:** Wix Runtime/Preview actual, GetSiteContext, estado CMS actual, sincronización Git-Wix y E2E operativo.

La aceptación exige circuito completo: operación → persistencia → read-back → conciliación → evidencia.
