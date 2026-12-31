# TPV — batería E2E, simulación y accesibilidad

**Fecha:** 2026-12-31  
**Baseline:** `0c6fe907f22eecc99cc01911f2a7702f4ac0dce0`  
**Alcance:** pruebas offline con adaptadores Wix mock, contratos de interfaz/bridge y runner Playwright de aceptación Wix.

## Niveles de evidencia

1. **Offline/mock:** `npm test`, ejecutado con `src/backend/tests/loader.mjs`, sustituye módulos Wix por adaptadores simulados. Valida lógica de backend y persistencia simulada; no demuestra que Wix Runtime acepte el payload.
2. **Contratos de interfaz:** inventario de botones, disponibilidad intencional, puente HTML Component, semántica ARIA, foco, teclado, movimiento reducido y despacho de acciones.
3. **Playwright E2E Wix:** `scripts/wix-published-site-tpv-e2e.mjs` navega el TPV real, invoca WebMethods a través del puente y verifica pedidos, pagos, libro de caja, auditoría, idempotencia, cierre Z y lectura posterior.
4. **Aceptación manual asistida:** lector de pantalla, teclado físico, zoom y validación de la página/ACL en Preview/Runtime. Ningún test offline sustituye esta capa.

## Escenarios de la batería

| Escenario | Resultado esperado | Evidencia |
|---|---|---|
| Inicio de puente y contexto | Handshake con nonce/bridgeId y contexto válido | contratos `tpv-widget` |
| Carga de caja cerrada/no inicializada | Lectura no crea estado; apertura explícita | `tpv.ui-operability`, `tpv.open-cash` |
| Catálogo y cliente | Bookings Services V2, Stores Catalog V3 y CRM Contacts | `tpv.native-commerce`, `tpv.native-directory` |
| Venta pendiente | Pedido Wix + ledger TPV + idempotency key | `tpv.native-reconciliation`, E2E |
| Cobro parcial y replay | Saldos exactos, pagos persistidos y replay sin duplicado | `tpv.sale-resolution`, E2E |
| Cobro efectivo | Movimiento físico y pedido/pago conciliados | E2E |
| Tarjeta/Bizum | Referencia externa confirmada; no se invoca PSP | E2E |
| Devolución | Refundability nativa, registro y conciliación idempotente | `tpv.refund-reconciliation`, E2E |
| Movimiento manual | Anotación de entrada/salida con sesión y trace | `tpv.movement`, E2E |
| Ticket X / Z | Conteo, recuento, diferencias por medio y cierre | E2E |
| Auditoría y read-back | IDs, secuencia, hash, transactionId y trazas correlacionables | E2E |
| Teclado/lector | Orden de foco, foco modal, Escape/Tab, nombre accesible y feedback | contratos + validación manual |

## Anotación y conciliación de datos

La evidencia E2E debe enlazar, como mínimo, `sessionId`, `idempotencyKey`, `orderId`, `transactionId`, `movementId`, `traceId`, IDs de auditoría y `reportId` de cierre. El runner comprueba lectura posterior de libro y auditoría, hashes SHA-256, secuencia y cierre efectivo de la sesión.

Los registros de QA deben quedar inequívocamente identificados como sintéticos. No se deben reutilizar clientes reales ni activar notificaciones, automatizaciones, cobros PSP o emisión fiscal real.

## Condiciones para E2E con escrituras

El runner mantiene por defecto `read-only`. El modo `e2e` solo se habilita en Wix Editor Preview y exige confirmaciones separadas para sandbox CMS nativo, impacto de colecciones Wix App (que siguen compartidas/live), reserva de caja, cliente QA ficticio, bloqueo de notificaciones/automatizaciones/efectos externos y autorización explícita de escritura. Test Site y Published permanecen read-only.

**Importante:** Wix App collections no quedan aisladas por el sandbox CMS nativo. Antes de ejecutar escrituras E2E se debe demostrar el aislamiento de cada colección/automatización o mantener el modo read-only. Si esa demostración falta, no se ejecuta la batería de escrituras.

## Accesibilidad: criterio de aceptación

- Todos los botones y campos tienen nombre accesible, etiqueta visible o asociación programática.
- Los controles operables son alcanzables por teclado; foco visible y orden lógico.
- Modales anuncian título/estado, retienen foco, soportan Escape/Tab según el contexto y devuelven foco al disparador.
- Estados de operación, errores y resultados se anuncian mediante regiones live sin depender solo del color.
- Contraste, ampliación/zoom y reflow se verifican en navegador.
- No se ocultan ni filtran controles por rol/capacidad en `#htmlTPV`; la frontera de entrada a página sigue siendo Wix ACL nativa. Las condiciones operativas (caja abierta, validación, busy) sí pueden deshabilitar acciones.

## Estado de esta intervención

Esta ampliación añade contratos automatizados para proteger el estándar de accesibilidad y la integridad del runner E2E. No declara ejecutada la sesión Playwright autenticada ni una escritura Wix real. El informe de ejecución debe adjuntar el JSON del runner y confirmar que el entorno de datos y los efectos externos están aislados antes de cualquier mutación.


## Incidencias detectadas en CI y corrección

El primer CI completo de la PR #2315 ejecutó 206 suites: 205 suites pasaron; la nueva suite contractual tuvo 2 de 4 pruebas fallidas por defectos en los propios asserts, no por una regresión funcional TPV:

1. El test extraía exclusivamente contenido de etiquetas `<script>`, aunque `#htmlTPV.txt` se mantiene como código fuente HTML Component y la lógica inline/serializada no se representa como ese fragmento esperado. Se corrigió para inspeccionar el documento fuente completo.
2. El test exigía que `FISCAL_BOOK_EXPORT` estuviera declarado en el widget HTML. Es una acción del controlador Velo, no una operación originada por el widget. Se eliminó esa falsa equivalencia; el contrato conserva la comparación exacta entre allowlist y dispatcher, y declara explícitamente la acción controller-owned.

La rama incorpora estas correcciones. La nueva ejecución CI es obligatoria antes de fusionar. No se debe presentar la ejecución inicial como PASS: el estado de aceptación se actualiza únicamente con los resultados del nuevo SHA.


En la segunda ejecución, los cuatro escenarios de la nueva suite llegaron a 3/4 PASS. El último fallo era otra expectativa demasiado estricta: el focus trap real usa `if (event.key !== "Tab") return`, mientras el test esperaba una comparación positiva `=== "Tab"`. Se ha ajustado el contrato para verificar la guarda real de Tab. La suite completa debe repetirse sobre el nuevo SHA; todavía no hay PASS final.
