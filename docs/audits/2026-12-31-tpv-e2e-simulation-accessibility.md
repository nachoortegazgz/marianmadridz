# TPV — batería E2E, simulación y accesibilidad

**Fecha:** 2026-12-31  
**Base:** `main` en `28d4117fa068fbb8a2c7dc15ff86ee93ba4ce48a`  
**Alcance:** pruebas offline/mock, contratos de interfaz/bridge y runner Playwright de aceptación Wix. No se afirma una ejecución Playwright autenticada ni una venta real.

## Niveles de evidencia

1. **Offline/mock:** `npm test` con `src/backend/tests/loader.mjs`; valida lógica con adaptadores simulados, no la aceptación del payload por Wix Runtime.
2. **Contratos de interfaz:** inventario estático, ARIA, foco, teclado, acciones del iframe y contrato del controlador.
3. **Playwright E2E Wix:** `scripts/wix-published-site-tpv-e2e.mjs` permite probar WebMethods y read-back en entorno autorizado.
4. **Aceptación manual:** lector de pantalla, teclado físico, zoom/reflow y ACL nativa de la página en Preview/Runtime.

## Resultado de revisión del contrato

La suite original falló en dos aserciones, no en la implementación funcional de TPV:
- El modal atrapa Tab mediante `if (event.key !== "Tab") return`; el contrato buscaba exclusivamente `event.key === "Tab"`. Se ha corregido la aserción para validar la forma real de control.
- `FISCAL_BOOK_EXPORT` existe en la allowlist y tiene despacho en `tpvPageController.js`, pero es una capacidad interna del controlador y no una acción del HTML visible. La prueba ahora verifica su presencia en backend y su ausencia intencional en la interfaz.

No se ha añadido un botón fiscal ni una ruta UI nueva para satisfacer un test. El método fiscal mantiene su guard backend. La suite original registró 1.757 pruebas correctas y 2 fallidas (206 suites, 1 suite fallida); el cambio de este PR corrige esos dos contratos. La nueva ejecución CI determinará si el total queda verde.

## Escenarios cubiertos por el diseño de pruebas

| Escenario | Comprobación | Evidencia automatizada / requerida |
|---|---|---|
| Handshake y contexto | nonce, bridgeId, protocolo y contexto | contratos widgetBridge |
| Caja no inicializada | lectura sin side-effect; apertura explícita | contratos caja |
| Catálogo y clientes | Bookings Services V2, Stores Catalog V3, CRM Contacts V5 | contratos adaptadores |
| Venta pendiente | pedido, idempotencia, read-back | contratos + E2E autenticado |
| Cobro parcial/replay | saldo y replay sin duplicado | contratos + E2E |
| Efectivo | ledger físico y pedido conciliados | E2E autenticado |
| Tarjeta/Bizum | referencia y confirmación externa, sin PSP desde runner | E2E autenticado |
| Devolución | elegibilidad, motivo, confirmación y reconciliación | contratos + E2E autorizado |
| Caja manual | movimiento append-only ligado a sesión | contratos + E2E |
| Ticket X / Z | recuento, diferencias, cierre y read-back | contratos + E2E |
| Auditoría | traceId, secuencia, hash y referencias | contratos + E2E |
| Accesibilidad | foco, Escape/Tab, nombre accesible, live regions | contrato estático + validación manual |

## Seguridad de E2E con escrituras

El runner es `read-only` por defecto. El modo `e2e` solo se permite en Editor Preview y exige confirmaciones independientes: sandbox CMS confirmado, conocimiento de que Wix App Collections pueden ser live/compartidas, automatizaciones protegidas, cliente QA ficticio, notificaciones bloqueadas, ventana reservada, efectos externos controlados y autorización explícita de escritura. Published y Test Site permanecen read-only. Si no se acredita aislamiento de colecciones y automatizaciones, no se ejecuta una venta, pago, devolución ni cierre con escrituras.

Los registros de QA deben llevar naturaleza sintética y correlación completa: `sessionId`, `idempotencyKey`, `orderId`, `transactionId`, `movementId`, `traceId`, auditoría y `reportId`. No usar clientes reales ni disparar PSP, emisión fiscal o notificaciones.

## Estado de ejecución y límites

- Los contratos offline y la suite de CI se revisan con el resultado del workflow asociado al HEAD del PR.
- Una anotación sintética creada en CMS `TrazabilidadEjecuciones` y leída de vuelta prueba solo esa escritura/lectura CMS. Su gate de exportación sigue `EXECUTION_TRACES_SYNC_ENABLED=false`.
- El artefacto sintético `PRUEBA-20261231-WIX-SP-ANNOT-001.json` existe en `QA_Annotations/2026/12`, fue actualizado a versión 3.0 y se recuperó de nuevo. El SHA-256 de los bytes recuperados es `5c1e8c122d980f9bb6e9f61f2d34cc68e65901ea1a436fa0c6c8f77fea9b7a47`; Wix CMS conserva el mismo hash, `scenarioId` alineado y `PASS_DELEGATED_SHAREPOINT_READBACK`. Esto prueba el read-back delegado del archivo, no el writer app-only.
- La escritura app-only del writer Wix → Graph, la ejecución Runtime autenticada, la ACL efectiva de la página y la conciliación de venta/pago/caja reales permanecen NOT RUN hasta disponer de Preview aislado, credenciales app-only configuradas y evidencias de read-back.
- No se ejecutan pruebas con operaciones de negocio reales para suplir evidencia faltante.

**Criterio de aceptación TPV:** CI verde, contrato UI/bridge correcto, Preview autenticado por perfiles de prueba, escritura sintética aislada, read-back Wix y conciliación de ledger; el cierre Z y cualquier acción fiscal requieren su propia autorización. Hasta entonces, TPV release = **NO-GO**.
