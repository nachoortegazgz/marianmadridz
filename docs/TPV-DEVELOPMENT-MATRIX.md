# Matriz maestra de desarrollo, pruebas y aceptación de TPV

**Revisión:** 2026-12-31  
**Baseline de código:** PR #2315 integrada en `b39a8c1c8a300c59bb8446bc03c74b10165fe3dd`; consultar [STATE-NOW](STATE-NOW.md) para la evidencia documental y el estado vivo.  
**Ámbito:** `#htmlTPV`, HTML Component bridge, controlador Velo, WebMethods, CMS propio, Wix Apps, E2E, accesibilidad y operación.  
**Estado de liberación:** **NO-GO** hasta completar aceptación Wix Runtime y conciliación real en un entorno de prueba aislado.

> Esta matriz es el plan SSOT de ejecución. Distingue implementación en código, evidencia automatizada offline, validación externa y decisiones bloqueadas. Un test de contrato no equivale a interacción de navegador; un mock no equivale a persistencia Wix; un registro CMS no equivale a una transacción nativa confirmada.

## 1. Invariantes no negociables

1. **Acceso a la página:** ACL nativa de Wix Members es la única frontera que filtra entrada/visibilidad de la página TPV. No introducir gates UI por rol/capacidad en `#htmlTPV`.
2. **Seguridad de operaciones:** mantener autenticación, autorización, validación de actor, permisos y guards en backend WebMethods. La ACL de página no protege llamadas directas.
3. **Separación de fuentes de verdad:** Bookings gobierna reservas; Stores Catalog V3 gobierna catálogo/productos/variantes; CRM Contacts gobierna contactos; Wix eCommerce Orders/Transactions gobierna pedidos y transacciones nativas; CMS propio gobierna ledger de caja, sesión/proyecciones, correlaciones y auditoría propia.
4. **Sin atomicidad ficticia:** Wix Apps y CMS son dominios distintos. Cada flujo distribuido requiere idempotencia, read-after-write, estados inciertos, compensación/reintento seguro y conciliación.
5. **No cobro PSP simulado:** tarjeta/Bizum solo registran referencia externa y confirmación explícita de operador en el contrato V1; no invocar pasarela ni almacenar datos de tarjeta.
6. **No efectos externos en QA:** no enviar notificaciones, emitir factura fiscal, activar automatizaciones productivas, cobrar, cancelar reservas reales ni mutar datos compartidos.
7. **Datos QA trazables:** toda escritura sintética debe portar marca de naturaleza QA, correlación de ejecución, prefijo identificador único y estrategia de limpieza/read-back. No reutilizar clientes reales.
8. **Controles deshabilitados:** explicar el motivo y la condición de habilitación. No aparentar soporte para Gift Cards, bonos, pago mixto u operaciones sin adapter/contrato completo.

## 2. Matriz de entregables por área

| ID | Área / alcance | Contrato y comportamiento esperado | Evidencia automatizada | Aceptación externa / salida | Prioridad |
|---|---|---|---|---|---|
| TPV-001 | ACL y entrada | Página accesible según ACL nativa Wix; HTML no discrimina por rol | Contratos que prohíben state.access/capability gating | Editor: probar cuenta autorizada y no autorizada; comprobar ruta y redirección | P0 |
| TPV-002 | Seguridad backend | Cada WebMethod valida identidad, permisos, sesión y payload | Unit/integration tests de guards y WebMethods | Invocación autenticada y negativa desde Runtime; revisar logs | P0 |
| TPV-003 | Visibilidad de controles | Botones, paneles y navegación visibles; solo estados operativos pueden deshabilitar | Inventario estático y matriz de botones | Inspección visual a 100/200/400%, escritorio y táctil | P0 |
| TPV-004 | Cableado UI | Cada control accionable tiene handler directo/delegado y respuesta visible | Contratos de IDs, data-action y handlers | Playwright: pulsar cada acción; verificar respuesta y estado | P0 |
| TPV-005 | Teclado | Orden lógico, Tab/Shift+Tab, Enter/Espacio, Escape donde proceda, foco visible | Contratos de teclado/foco | Navegación sin ratón de todos los flujos y modales | P0 |
| TPV-006 | Lector de pantalla | Nombre, rol, estado, etiqueta y feedback anunciados; modal con foco gestionado | ARIA contracts | NVDA/Firefox o NVDA/Chrome y VoiceOver/Safari, según plataforma | P0 |
| TPV-007 | Diseño accesible | Contraste, zoom, reflow, hit area, reduced motion y mensajes no basados solo en color | CSS/source contracts | Axe/WCAG scan + revisión manual WCAG 2.2 AA | P1 |
| TPV-008 | Handshake bridge | Protocolo/versionado, nonce, bridgeId, correlación, allowlist, límites y timeout | widgetBridge tests | Preview: reconexión, iframe reload, mensajes duplicados y tardíos | P0 |
| TPV-009 | Estado de caja | Lectura read-only; apertura explícita; singleton y locks | open-cash, singleton, lock, readback tests | Dos pestañas/operadores concurrentes; comprobar un único escritor | P0 |
| TPV-010 | Catálogo Bookings | Servicios obtenidos desde Bookings Services V2; precio/estado validados server-side | native-directory/catalog tests | Comparar IDs y campos con Bookings; probar servicio oculto/no disponible | P0 |
| TPV-011 | Catálogo Stores | Productos/variantes desde Stores Catalog V3; inventario/variantes válidos | native-commerce tests | Comparar catálogo nativo y selección/stock | P1 |
| TPV-012 | Clientes CRM | Búsqueda limitada y minimizada; selección sin duplicar contactos | directory/PII contracts | Buscar, seleccionar y cancelar; comprobar datos mínimos | P1 |
| TPV-013 | Preparación venta | Líneas, cantidades, descuentos, impuestos y totales recalculados en backend | sale-preparation/payload tests | Comparar pedido nativo con cálculo de cesta; límites y errores | P0 |
| TPV-014 | Registro de venta | Idempotency key, pedido nativo, ledger y trace correlacionados | sale-resolution/native-reconciliation tests | Venta QA completa y read-after-write en Preview aislado | P0 |
| TPV-015 | Efectivo | Pago efectivo solo con sesión activa; movimiento físico y pago correlacionados | physical-ledger/movement tests | Simular efectivo y comprobar pedido, transacción, caja y saldo | P0 |
| TPV-016 | Tarjeta/Bizum externo | Referencia externa requerida; estado manual explícito; sin llamada PSP | write-v1/manual-review tests | QA con referencia ficticia; nunca autorizar/capturar tarjeta real | P0 |
| TPV-017 | Pago parcial/replay | Saldo restante exacto; replay y concurrencia no duplican cobro | sale-resolution/idempotency tests | Doble clic, timeout después de commit y retry | P0 |
| TPV-018 | Cancelación pendiente | Solo estados cancelables; conservar auditoría y conciliación | cancel/refund contracts | Cancelación sintética y read-back | P1 |
| TPV-019 | Devolución | Opciones calculadas desde pedido/transacción nativos; idempotencia y límites | refund-reconciliation tests | Refund QA aislado, read-back nativo y ledger | P0 |
| TPV-020 | Saldos de reservas | Resolver Booking + Order + transactions; proyección no es autoridad de cobro | booking-balance tests | Probar reserva pagada/no pagada/cancelada y discrepancia | P0 |
| TPV-021 | Movimientos manuales | Entrada/salida justificada, sesión, actor, trace y secuencia | movement/physical-ledger tests | Registrar y leer de nuevo sin tocar caja real | P0 |
| TPV-022 | Ticket X | Corte informativo sin cerrar sesión; totales por método y diferencias | session-summary/ticket-x tests | Comparar con ledger y movimientos | P1 |
| TPV-023 | Ticket Z/cierre | Lock, recuento, diferencias, hash, secuencia y sesión cerrada; no duplicar | z-close/period-lock/export tests | Cierre QA de sesión aislada; replay y lectura posterior | P0 |
| TPV-024 | Auditoría | Eventos append-only/correlacionados, actor, operation, refs y hash chain | audit contracts | Verificar integridad, orden y filtros de exportación | P0 |
| TPV-025 | Exportaciones | CSV limitado, encoding/locale correcto, filtros y autorización backend | export contracts | Descargar y validar contenido contra registros QA | P1 |
| TPV-026 | Fiscal/Invoices | Sin afirmar factura emitida hasta confirmación nativa/fiscal; VeriFactu production gate cerrado | fiscal contracts | Solo entorno TEST_EXTERNAL con fixtures; aceptación separada | P0 |
| TPV-027 | CMS schema/ACL | Campos físicos, índices, permisos y tipos alineados; DateTime uniforme | schema/physical-field tests | Leer esquema y hacer read-back en colección sandbox | P0 |
| TPV-028 | Wix Apps | Adaptadores compatibles con APIs instaladas y versiones SDK | SDK/platform guards | Preview con servicios reales de test y read-only primero | P0 |
| TPV-029 | QA data lifecycle | Fixtures sintéticas, TTL/cleanup controlado, no borrar registros ambiguos | qa.persistence policy tests | Informe de creación, reconciliación y limpieza | P0 |
| TPV-030 | Observabilidad | traceId, idempotencyKey, operationId y estados de fallo/compensación | observability tests | Correlacionar una ejecución de punta a punta | P1 |
| TPV-031 | Rendimiento/robustez | Timeouts, retry backoff, throttling 429, cancelación y mensajes no bloqueantes | unit/contract/load tests | Perfil de latencia y prueba de carga limitada | P1 |
| TPV-032 | Compatibilidad | Chrome/Edge/Safari móvil y desktop; tamaño y orientación | smoke/responsive contracts | Matriz de navegadores y dispositivos | P1 |
| TPV-033 | Release/rollback | SHA de código, Wix Editor sync, backup, smoke y reversión documentados | CI, deployment contracts | Aprobación operador y release checklist | P0 |

## 3. Matriz de escenarios E2E y asientos esperados

Los nombres de colección/campos concretos se obtienen del esquema CMS y los repositorios vigentes; no introducir campos nuevos por esta tabla sin migración/contrato. Las relaciones de abajo son invariantes de conciliación, no una orden de duplicar datos nativos.

| Caso | Entrada sintética | Hechos que deben quedar enlazados | Comprobación read-back | Fallo/compensación |
|---|---|---|---|---|
| E2E-01 Apertura | Sesión QA + fondo inicial | sessionId, actorId, movementId, traceId | Estado de caja abierta, un singleton, movimiento inicial único | Replay idempotente; no abrir segunda sesión |
| E2E-02 Servicio | Servicio Bookings QA y cliente ficticio | serviceId, booking/order refs si aplica, saleId | Servicio vigente y precio recalculado | Rechazar servicio inexistente/no disponible |
| E2E-03 Producto | Producto/variante Stores QA | productId, variantId, orderId | Catálogo/variante y payload nativo coherentes | Rechazar variante inválida/stock insuficiente |
| E2E-04 Venta pendiente | Cesta sintética | idempotencyKey, orderId, transactionId cuando exista, ledger saleId | Pedido nativo y proyección TPV relacionados | Resolver timeout por consulta antes de retry |
| E2E-05 Cobro efectivo | Importe exacto y efectivo recibido | payment/transaction ref, movementId, sessionId | Total cobrado = ledger; efectivo esperado correcto | No registrar pago si sesión cerrada |
| E2E-06 Tarjeta/Bizum | Referencia ficticia y confirmación manual | método, externalReference, actor, trace | Estado manual y referencia; externalPaymentsInvoked=0 | Sin referencia -> manual review / rechazo |
| E2E-07 Parcial | Dos pagos de importes controlados | payment refs y saldo pendiente | suma pagos + saldo = total, céntimo exacto | Replay no duplica cada tramo |
| E2E-08 Concurrencia | Dos requests con misma idempotency key | un saleId/orderId/transaction | Una sola mutación, ambos callers mismo resultado | lock/CAS y retry determinista |
| E2E-09 Devolución | Pedido QA reembolsable | refundId, original order/transaction, movement/ledger ref | Refund nativo y anotación propia coinciden | Estado incierto -> consultar antes de repetir |
| E2E-10 Movimiento | Entrada/salida con motivo QA | movementId, sessionId, actorId, traceId | saldo y secuencia/hash correctos | No aceptar sin sesión/motivo |
| E2E-11 Ticket X | Sesión con mezcla de métodos | reportId, sessionId, aggregates | Totales = ledger por método | Solo lectura; no altera sesión |
| E2E-12 Ticket Z | Recuento físico y cierre QA | closeId, reportId, hash, sequence, sessionId | Sesión cerrada, hash válido, un único cierre | Period lock; replay devuelve cierre existente |
| E2E-13 Auditoría/export | IDs anteriores | audit IDs, traceId, export/report ID | Todos los enlaces y secuencia verificables | Export no modifica ledger |
| E2E-14 Booking balance | Booking con saldo y Order | bookingId, orderId, transactionId, settlement ref | Saldo calculado desde fuentes nativas | Proyección huérfana no liquidable |
| E2E-15 Limpieza | Lote QA completo | executionId, fixture IDs, cleanup report | Cero fixture activo o disposición explícita | Si no se puede conciliar, detener limpieza y elevar manual review |

## 4. Registro de datos y trazabilidad

### 4.1 Campos de correlación mínimos

- `executionId`: identifica el lote E2E completo.
- `idempotencyKey`: identidad estable de cada intención de escritura; no generar una nueva clave en un retry.
- `traceId` / `operationId`: enlazan WebMethod, adaptador Wix y persistencia propia.
- `actorId`: identidad autenticada resuelta en backend; no confiar en valor del widget.
- `sessionId`: sesión de caja a la que pertenece el movimiento.
- `orderId` / `transactionId`: referencias nativas Wix cuando existan.
- `movementId`, `saleId`, `refundId`, `closeId`, `reportId`: referencias del dominio TPV propio.
- `recordNature`: distingue QA sintético, dato operativo y legado no clasificado.
- `sequenceNumber`, `previousRecordHash`, `hash`: cadena de integridad cuando el contrato del ledger lo requiera.

No persistir PAN, CVV, tokens de pago, credenciales ni datos personales no necesarios. En informes de QA utilizar IDs ficticios y minimizar PII.

### 4.2 Fuentes y propietarios

| Dato | Fuente autoritativa | Proyección/ledger propio | Regla de conciliación |
|---|---|---|---|
| Servicio y precio base | Bookings Services V2 | Snapshot de venta con versión | No sustituir el precio nativo por HTML |
| Producto/variante | Stores Catalog V3 | Línea de venta correlacionada | Verificar ID, variante, precio e inventario |
| Cliente | CRM Contacts | Referencia mínima | No duplicar contacto por defecto |
| Reserva | Wix Bookings | CitasF2/proyección | Proyección no acredita existencia/pago |
| Pedido | Wix eCommerce Orders | TransaccionesTPV y trazas | Comparar total, estado y referencias |
| Pago | Wix Order Transactions o referencia externa manual | ledger de cobro y método | No asumir pago por existencia de Order |
| Caja y efectivo | Hechos físicos TPV | MovimientosCaja/CajaActual | Secuencia, sesión, conteo y hash |
| Cierre | Proceso TPV y reporte | HistoricoCierresZ | Cierre único, lock y read-back |
| Auditoría | Auditoría TPV | eventos append-only | Actor, trace, entidad, acción y tiempo |

## 5. Plan por fases, dependencias y Definition of Done

| Fase | Entregables | Dependencias | DoD / evidencia de salida | Bloqueo actual |
|---|---|---|---|---|
| F0 Baseline | SHA, PRs, CI, inventario de botones, esquema y APIs | Acceso GitHub/Wix | Estado SSOT, CI exacto y diff revisado | Ninguno en código |
| F1 Contratos offline | UI/bridge, backend, schema, seguridad, idempotencia | F0 | Suite completa, Layer 1/2, platform guards, lint | PR #2315: corregir assertions y repetir CI |
| F2 Navegador mock | Playwright local/mock, teclado, responsive, errores, doble clic | F1 | Todos los flujos UI, screenshots/trace y cero errores JS | Requiere runner ejecutable y mocks estables |
| F3 Wix Preview read-only | Login, ACL, catálogo, Bookings/Orders, CMS schema/read | Acceso Wix Editor y usuario QA | Lectura autenticada, SHA sincronizado, sin escrituras | No ejecutado en esta intervención |
| F4 Wix Preview sandbox E2E | Apertura, venta, cobro simulado, refund, Z, audit, cleanup | Aislamiento demostrado para CMS y cada Wix App/automation | JSON runner, read-back de todos los IDs, cleanup cerrado, cero PSP/notificaciones | Wix App collections pueden ser compartidas; requiere aislamiento |
| F5 Accesibilidad manual | Teclado, NVDA/VoiceOver, zoom, contraste, reflow | F3/F2 | WCAG 2.2 AA review sin bloqueantes; defectos registrados | No ejecutado |
| F6 Conciliación histórica | Clasificar CitasF2 y QA legacy; resolver huérfanos | F3, booking/order read-only | Cada fila clasificada; migración con before/after y read-back | 23 CitasF2 sin recordNature |
| F7 UAT operador | Flujos cotidianos, errores, cierres y recuperación | F4/F5/F6 | Firma de aceptación, SOP y rollback | No ejecutado |
| F8 Release | Sync Wix Editor, ACL final, backup, smoke, publicación autorizada | Todas las anteriores | Release checklist y observación post-release | NO-GO |

### Orden de ejecución recomendado

1. Corregir los falsos supuestos de los contratos nuevos (DOM completo del HTML Component y acciones controller-owned).
2. Repetir suite completa, P0, SDK Wix, ESLint, docs y platform guards.
3. Ejecutar Playwright browser E2E con adaptadores mock, incluido teclado y lector automatizado.
4. Realizar lectura Wix Preview autenticada sin escritura; confirmar identidad de sitio, ACL, schema y catálogos.
5. Demostrar aislamiento de CMS, Wix Apps y automatizaciones. Si cualquiera es compartido, mantener ese flujo read-only.
6. Ejecutar E2E de escrituras solo tras sandbox real y cliente ficticio; adjuntar report JSON y read-back.
7. Completar accesibilidad manual y conciliación de legacy.
8. UAT, release checklist y publicación solo con aprobación explícita.

## 6. Gate de escrituras y aislamiento

El runner debe arrancar en `read-only`. Para habilitar `e2e` son obligatorias todas las condiciones:

- Wix Editor Preview identificado inequívocamente; nunca Published ni Test Site compartido.
- Sandbox CMS nativo confirmado.
- Aislamiento probado por colección para Bookings, Stores, Orders/Transactions, Contacts y cualquier app involucrada; sandbox CMS por sí solo no aísla Wix Apps.
- Automatizaciones y webhooks externos deshabilitados o con destino QA controlado.
- Notificaciones a clientes desactivadas.
- Cliente y catálogo ficticios de QA.
- Ventana de caja QA reservada y sin usuarios operativos.
- Sin invocación de PSP, facturación fiscal real ni efectos externos.
- Idempotency keys únicas y cleanup/read-back definido antes de ejecutar.

Si una condición no puede demostrarse, no se escribe. No se debe convertir una variable de entorno de confirmación en una falsa prueba del aislamiento: debe existir evidencia externa del sandbox.

## 7. Métricas y umbrales de aceptación

| Métrica | Umbral |
|---|---|
| Botones accionables con handler | 100% |
| Acciones admitidas con dispatcher único | 100% |
| Filtros de UI por rol/capacidad | 0 |
| WebMethods críticos con guard y tests negativos | 100% |
| Mutaciones duplicadas por replay de idempotency key | 0 |
| Diferencia pedido/ledger en escenarios confirmados | 0 céntimos |
| Movimientos sin sessionId o traceId | 0 |
| Cierres Z duplicados por replay | 0 |
| E2E con PSP real/notificaciones reales | 0 |
| Registros QA sin recordNature/executionId | 0 |
| Errores críticos de teclado/lector en flujos P0 | 0 |
| Hallazgos WCAG 2.2 AA bloqueantes | 0 |
| Read-back fallido o referencias huérfanas en lote QA | 0 |
| Limpieza QA | 100% cerrada o disposición manual documentada |

## 8. Evidencias y artefactos obligatorios

Cada ejecución debe publicar:
- SHA exacto y PR/Workflow run IDs.
- Versión de navegador, Wix Editor/Runtime y adaptadores.
- Lista de escenarios y resultados PASS/FAIL/SKIP/BLOCKED.
- Execution ID y fixture IDs (sin PII).
- Capturas/traces Playwright y resultados axe cuando aplique.
- Referencias nativas y CMS, con before/after y read-back.
- Conciliación monetaria en céntimos por medio de pago.
- Hash/sequence y referencias de auditoría.
- Conteo de notificaciones, PSP calls y automatizaciones: todos cero.
- Resultado de cleanup y registros no resueltos.
- Incidencias, severidad, owner, issue y fecha objetivo.

## 9. Estado del corte 2026-12-31

- **Código previo:** UI TPV, ACL nativa como frontera de página, backend guards, contratos de ventas/caja/refunds/Bookings y runner autenticado están en el repositorio. Consultar [STATE-NOW](STATE-NOW.md) para PRs y SHA.
- **Nueva batería PR #2315:** añade contratos de accesibilidad/bridge/runner y documentación de escenarios. La revisión CI encontró y corrigió tres aserciones incorrectas: extracción exclusiva de etiquetas `<script>`, exigir `FISCAL_BOOK_EXPORT` en el widget (es controller-only) y asumir `event.key === "Tab"` cuando el focus trap real usa una guarda `event.key !== "Tab"`.
- **Evidencia offline final PR #2315:** 206 suites, 1.759 pruebas PASS, 0 FAIL. Layer 1 (62 suites / 856 pruebas) y Layer 2 (42 suites / 430 pruebas) PASS; P0, verificadores SDK Wix, ESLint, platform guards y documentación PASS. Post-merge `main@b39a8c1c8a300c59bb8446bc03c74b10165fe3dd`: backend, platform guards y documentación SUCCESS.
- **Wix Runtime/ACL real, E2E autenticado, lector de pantalla y escritura/read-back de sandbox:** NOT RUN en este corte.
- **Histórico:** 23 registros `CitasF2` siguen sin clasificar; no migrar/borrar ni liquidar sin conciliación nativa.

## 10. Referencias de implementación

- [Guía TPV](TPV-DEVELOPMENT-GUIDE.md)
- [Flujo unificado](TPV-UNIFIED-FLOW.md)
- [Estado vivo](STATE-NOW.md)
- [Auditoría de accesibilidad, operabilidad y CMS](audits/2026-12-31-tpv-access-roles-buttons-cms.md)
- [Auditoría de simulación E2E y accesibilidad](audits/2026-12-31-tpv-e2e-simulation-accessibility.md)
- [README backend TPV](../src/backend/tpv/README.md)


## 11. Interfaz modular de operaciones — PR #2329 (2026-12-31)

| Área | Cambio | Impacto/contrato | Verificación |
|---|---|---|---|
| `#htmlTPV.txt` | 12 controles existentes pasan a icon tiles SVG, con texto accesible y tooltip | Solo presentación; conserva IDs y handlers | Contrato `tpv-widget.contract.test.mjs` |
| CSS responsive | Grid de 4 columnas, 3 en viewport estrecho; botones táctiles y foco visible | Sin cambio en dispatch, bridge o estado de caja | Revisión estática; browser real pendiente |
| `tpvPageController.js` y WebMethods | Sin cambios | Sin impacto de contrato backend/CMS | Diff de PR limitado a widget y tests |
| Histórico de tickets | No implementado | `audit` consulta `AUDIT_LIST`, no ventas | No ofrecer como historial de tickets |
| Accesibilidad | `aria-label`, `.sr-only`, `title`, `:focus-visible`, reduced-motion | Mantiene nombre accesible pese a icon-only visual | Contrato estático; NVDA/VoiceOver pendiente |

**Estado:** PR #2329 abierta y no fusionada. CI inicial platform guards SUCCESS; backend quality gates falló por dos aserciones heredadas que comparaban clases HTML completas. Se ajustaron ambas pruebas para tolerar clases añadidas, manteniendo las verificaciones de ID, clase base/semántica y tooltip. Esperar CI de la cabeza corregida antes de merge.

**Fuera de alcance:** no se cambia `widgetBridge.js`, `PROTOCOL_VERSION = 1`, pagos V1 (`EFECTIVO`, `TARJETA`, `BIZUM`), autorización backend, ACL Wix, colecciones, conciliación, catálogo Stores/Bookings, AEAT ni publicación Runtime. No se añaden `OTROS`, Gift Cards, Pricing Plans, Invoices ni `#developerPanel`.

- La segunda ejecución identificó además una aserción que exigía el texto visual “Reimprimir último comprobante”; se actualizó para verificar el `aria-label` “Imprimir último ticket”. La ejecución backend posterior a esta corrección está pendiente.
