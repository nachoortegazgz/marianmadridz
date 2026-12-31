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


## Resultado final de revisión y fusión — PR #2315

La tercera corrección dejó la suite contractual en **4/4 PASS**. PR #2315 se fusionó por squash en `b39a8c1c8a300c59bb8446bc03c74b10165fe3dd`.

Evidencia CI de la PR:
- Backend offline quality gates: [52915566269](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52915566269) — SUCCESS.
- Wix platform guards: [52915566223](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52915566223) — SUCCESS.
- Documentation quality: [52915566218](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52915566218) — SUCCESS.
- Suite offline: 206 suites, 1.759 pruebas PASS, 0 FAIL. Layer 1: 62 suites / 856 pruebas; Layer 2: 42 suites / 430 pruebas. P0, SDK Wix y ESLint PASS.

CI post-merge en main:
- Backend offline quality gates: [52915764252](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52915764252) — SUCCESS.
- Wix platform guards: [52915764279](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52915764279) — SUCCESS.
- Documentation quality: [52915764239](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52915764239) — SUCCESS.

Estos resultados acreditan pruebas offline y contratos. **No** acreditan Playwright autenticado en Wix Preview, ACL efectiva, lector de pantalla físico, escrituras/read-back de CMS sandbox ni conciliación comercial real. Esos gates permanecen NOT RUN/BLOCKED y release sigue NO-GO.


## 7. Wix CMS ↔ SharePoint — anotación sintética verificada (2026-12-31)

- Registro Wix: `TrazabilidadEjecuciones/e2e-20261231-wix-sp-annot-001`.
- Naturaleza: `SYNTHETIC_TEST`; `environment=QA`; `businessData=false`; `testOnly=true`.
- Archivo: `MarianMadrid_RegistroFiscal/08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/QA_Annotations/2026/12/PRUEBA-20261231-WIX-SP-ANNOT-001.json`.
- Wix y JSON comparten `scenarioId=WIX_SP_ANNOT_20261231_01`, `sourceRecordId`, `executionId` y `traceId`.
- SharePoint Graph read-back: versión 3.0; SHA-256 `5c1e8c122d980f9bb6e9f61f2d34cc68e65901ea1a436fa0c6c8f77fea9b7a47`.
- Wix CMS read-back tras patch condicionado: `status=PASS_DELEGATED_SHAREPOINT_READBACK`, `sharePointReadBackVerified=true`, misma versión y SHA-256.
- Método: Graph delegado; no es prueba de credencial app-only ni del writer automático. `EXECUTION_TRACES_SYNC_ENABLED=false` permanece sin cambios.

La navegación de la biblioteca y las rutas `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/QA_Annotations/2026/12` se verificó con lectura de carpetas. Se inspeccionaron cinco permisos explícitos en `QA_Annotations` (un owner, dos read y dos write; no heredados), sin resolver de forma concluyente los principales del writer app-only.

**Resultado:** PASS para la anotación CMS sintética y read-back del archivo SharePoint mediante Graph delegado; NOT RUN para app-only preflight, writer Wix Runtime, cron real y sincronización automática. No habilitar exportación de datos reales por este resultado.


## 8. Reauditoría de operatividad y simulacro integral — HEAD c6147875809e7eb17496ed148e933ab124c3d555

**Fecha de ejecución:** 2026-12-31. **Ejecución:** GitHub Actions backend offline quality gates [52917227272](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52917227272). **Resultado:** SUCCESS.

### 8.1 Evidencia ejecutada en el SHA actual

| Capa | Suites | Pruebas | PASS | FAIL | Estado |
|---|---:|---:|---:|---:|---|
| Layer 1 | 62 | 856 | 856 | 0 | PASS |
| Layer 2 | 42 | 430 | 430 | 0 | PASS |
| Suite offline completa | 206 | 1.759 | 1.759 | 0 | PASS |
| Contrato simulación E2E/accesibilidad | 1 | 4 | 4 | 0 | PASS |
| Verificaciones SDK Wix TPV | — | — | — | — | PASS |
| ESLint | — | — | — | — | PASS |

La suite incluye cobertura unitaria/contractual de preparación y resolución de ventas, pagos parciales e idempotencia, apertura y estado de caja, movimientos, ledger físico, refunds, conciliación nativa, resumen de sesión, Ticket X/Z, autorización backend, rate limit, persistencia QA, wiring de controles, bridge y runner Playwright. La evidencia de cada suite consta en el log del workflow enlazado.

**Alcance real de esta evidencia:** los runners run-all, Layer 1 y Layer 2 usan adaptadores Wix simulados. El test tpv.simulation-e2e-accessibility.contract.test.mjs inspecciona el código/contratos y los marcadores de escenarios del runner; no ejecuta por sí mismo el navegador ni las operaciones contra Wix. Por tanto, 1.759 PASS no significa 1.759 operaciones reales ni una prueba Playwright Runtime.

### 8.2 Revisión del canal de anotaciones y persistencia

Se inspeccionaron scripts/wix-published-site-tpv-e2e.mjs, .github/workflows/wix-preview-readonly-battery.yml y docs/PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md en el HEAD actual.

- El workflow de Editor Preview fija WIX_TPV_E2E_MODE=read-only; su job TPV solo lee contexto/estado y no registra ventas, pagos, movimientos, refunds ni cierres.
- El runbook vigente declara CMS propio LIVE compartido y que Sandbox fue eliminado. Test Site (?rc=test-site) no es aislamiento; las colecciones Wix Apps pueden producir efectos fuera del CMS.
- El runner admite técnicamente un modo e2e de escritura, pero lo condiciona a múltiples confirmaciones, identidad/cliente QA ficticios, caja reservada, automatizaciones y notificaciones bloqueadas, CMS Sandbox confirmado y reconocimiento explícito de que Wix Apps siguen LIVE. Esas condiciones no se cumplen ni pueden inferirse de CI offline.
- No existe evidencia de una ejecución Playwright autenticada de TPV en esta intervención, ni de una escritura de anotación TPV seguida de read-back desde Wix CMS/Orders/Bookings.

**Decisión de seguridad:** no ejecutar escrituras TPV reales con el CMS LIVE compartido. No habilitar el modo e2e, no crear registros en MovimientosCaja/TransaccionesTPV/CajaActual, no reservar caja ni provocar efectos en Wix Apps. La ausencia de aislamiento verificable hace que una anotación real de prueba pueda alterar el histórico comercial visible.

### 8.3 Cobertura del simulacro por operación

| Operación | Evidencia automatizada offline | Wix Runtime / read-back real |
|---|---|---|
| Abrir caja y singleton | Contratos de apertura, singleton, lock y read-back | NOT RUN |
| Venta/quote y pedido nativo | Preparación, payload y resolución de venta | NOT RUN |
| Efectivo y movimiento físico | Ledger, movimiento, suma y sesión | NOT RUN |
| Tarjeta/Bizum | Contrato de referencia externa/manual; PSP no invocado | NOT RUN |
| Pagos parciales y replay | Saldo, idempotencia y concurrencia | NOT RUN |
| Refund/cancelación | Refundability, límites e idempotencia | NOT RUN |
| Reservas y saldo | Bookings/Orders y conciliación de proyección | NOT RUN |
| Ticket X y Ticket Z | Resumen, secuencia, lock, cierre y export | NOT RUN |
| Auditoría/exportación | Contratos de trazas, secuencia y hash | NOT RUN |
| Teclado, bridge y accesibilidad | Contratos estáticos/automatizados | Lector de pantalla y navegador manual NOT RUN |

### 8.4 Anotaciones existentes: no confundir ni duplicar

El registro sintético Wix→SharePoint y su read-back delegado descritos en la sección 7 son evidencia de esa integración, no de una venta TPV ni de una anotación en el ledger de caja. La fotografía CMS documentada en docs/STATE-NOW.md incluye registros QA preexistentes y movimientos históricos pendientes de clasificar; esta ejecución no los ha creado, editado ni limpiado. No se debe deducir de esas anotaciones que la conciliación TPV está aceptada.

### 8.5 Resultado y gates siguientes

- **PASS:** lógica offline y contratos automatizados sobre el SHA indicado; 206 suites/1.759 pruebas/0 fallos.
- **NOT RUN:** Playwright autenticado en Wix Editor Preview, operación completa en Runtime, anotación TPV CMS, read-after-write nativo, conciliación Orders/Bookings/Transactions y lector de pantalla físico.
- **BLOCKED:** escrituras Runtime de prueba mientras CMS esté LIVE compartido y no se demuestre aislamiento de cada colección Wix App, automatización, notificación y proveedor externo.
- **Release:** **NO-GO**. Mantener el modo read-only. Para promover escrituras se requiere un entorno QA verdaderamente aislado (CMS y cada Wix App), cuentas/cliente ficticios, caja QA reservada, efectos externos desactivados y ejecución del runner en el SHA desplegado con informe anonimizado y read-back por sistema propietario.

No se han realizado cobros, reservas, refunds, movimientos de caja, cierres, escrituras CMS TPV, notificaciones, emisión fiscal ni publicación Wix en esta intervención.