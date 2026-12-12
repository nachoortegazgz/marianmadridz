# Seguimiento de auditoría — AUDITORI GEMINI H2O

**Fuente:** [original histórico archivado](archive/2026-12/AUDITORI-GEMINI-H2O-HISTORY-2026-12-04.md) (108 KB en el HEAD base). La ruta raíz `AUDITORI GEMINI H2O.md` se conserva como puntero de compatibilidad.  
**Origen:** auditoría histórica contrastada inicialmente contra `6f3896d325fa24b03a3fbad4dba9d8b76e9974a9` (2026-12-04). Esta matriz no representa el HEAD actual ni sustituye [STATE-NOW](STATE-NOW.md). Cada estado histórico debe revalidarse antes de actuar.  
**Estado del inventario:** las filas G/W/P/B/T/E/L/QA son hipótesis de la auditoría histórica, no bugs confirmados. Los estados de los puntos ya contrastados aparecen en cada fila y en los addenda fechados. Las filas que siguen como «Pendiente» no se han cerrado por inferencia ni por aparecer en la auditoría.

## Protocolo de cierre de cada punto
1. Inspeccionar el archivo/símbolo en el SHA actual y sus productores/consumidores.
2. Buscar tests, PRs y commits posteriores a la fecha de la auditoría.
3. Contrastar la firma/semántica de APIs con documentación oficial Wix y la normativa con BOE/AEAT cuando aplique.
4. Reproducir el caso con test focalizado; usar Wix Runtime si depende de comportamiento de Wix, permisos, CMS, Orders, Bookings, automatizaciones o navegador.
5. Registrar resultado: **CORREGIDO**, **PENDIENTE**, **NO REPRODUCIBLE**, **OBSOLETO** o **DESCARTADO**. Adjuntar SHA, evidencia, test/run y decisión. No implementar automáticamente el parche sugerido.

## A. Hallazgos iniciales del widget y módulos TPV

| ID | Punto que debe analizarse | Archivos/símbolos citados por Gemini | Estado |
|---|---|---|---|
| G-01 | Aplicación de permisos en `MM_CONTEXT` y estado `accessState` | `#htmlTPV.txt`, listener `MM_CONTEXT` | **OBSOLETO**: la UI ya no mantiene `accessState`; `MM_CONTEXT` alimenta el contexto operativo, no un gate de autorización. Contrato offline PASS; Runtime pendiente. |
| G-02 | Cálculo de `operationalWritesAvailable` y duplicación de `canOperate` | `#htmlTPV.txt`, handler de contexto | **OBSOLETO** como gate de acceso: el widget no consulta `canOperate`, `accessState` ni `operationalWritesAvailable` para autorizar. La disponibilidad de escritura depende del estado de caja y validaciones de dominio. |
| G-03 | Duplicidad y coherencia de botones de refresco de permisos | `#htmlTPV.txt`, `tpvPageController.js` | **CORREGIDO/OBSOLETO**: no existen los botones/funciones de refresco de permisos; se eliminó además `refreshScope=ACCESS`, `accessOnly`, el acceso no declarado `pendingContextRefreshes`, los atributos `data-requires-tpv-write` y el Set vacío `PERMANENTLY_DISABLED`. Los refrescos restantes son de contexto completo y no autorización. Contratos offline actualizados; Runtime pendiente. |
| G-04 | Restos de corte temporal 2027 y simulador de pago en UI | `#htmlTPV.txt`, `tpvPageController.js` | **NO REPRODUCIBLE EN UI ACTUAL**: no se encuentra `simulatePayment` ni un control de simulación en la TPV; la política vigente excluye clasificación por fecha. La revisión de consumidores del helper offline `tpvPaymentSimulator.js` queda pendiente. |
| G-05 | Disponibilidad real de EFECTIVO/TARJETA/BIZUM y validación de importes/cambio | `#htmlTPV.txt`, `tpvWriteV1Contract.js`, `tpvVentas.web.js` | **PARCIAL EN CÓDIGO**: EFECTIVO/TARJETA/BIZUM; tarjeta/Bizum requieren referencia y confirmación externa. PR #957/#958 implementa pagos parciales secuenciales de distintos medios sobre una venta/pedido único; no admite lote simultáneo. Runtime/terminal externo pendientes. |
| G-06 | Gate de devolución, doble asignación disabled, impresión del último ticket y retención de idempotencia al fallar read-back | `#htmlTPV.txt`, `tpvRefunds.web.js`, `tpvPageController.js` | **PARCIAL**: devolución de efectivo conectada y condicionada por sesión/contrato; tarjeta/Bizum no reembolsables desde TPV; retención de idempotencia tras read-back incierto cubierta offline. Impresión física y comportamiento Runtime pendientes. |
| G-07 | Permisos declarados en WebMethods TPV y autorización en primera línea dentro de try/catch | `src/backend/tpv/*.web.js` | **DECISIÓN VIGENTE**: `Permissions.Anyone`; Wix nativo controla visibilidad/rol de página. El backend exige token activo USER/MEMBER solo para autenticar/atribuir; no aplica rol, staff ni MapaStaff como segundo filtro. La invocación directa con identidad Wix activa es posible y está aceptada. Runtime pendiente. |
| G-08 | Identificación backend de colaboradores/propietarios `USER` y miembros `MEMBER`; mapeo `MapaStaff` | `security.js::getTpvIdentityContext`, `tpvOperatorContext.js` | **CORREGIDO EN MAIN**: token activo USER/MEMBER es autenticación/atribución, sin filtro de rol, staff, resourceId o siteId. `MapaStaff` aporta únicamente nombre visible opcional. |
| G-09 | Endpoint paralelo de permisos/capacidades no consumido por la interfaz | `tpvPermisos.web.js`, `tpvPageController.js`, `#htmlTPV.txt` | **ELIMINADO EN ESTA RAMA**: no había consumidores en controlador ni widget. Se retira el descriptor estático para evitar una segunda fuente de permisos; la interfaz depende de respuestas de dominio y estado de caja. |
| G-10 | Coherencia entre guards legacy y TPV v3 | `tpvAuditoria.web.js`, `security.js` | **SIN GUARD DE ROL EN TPV v3**. El wrapper sin consumidores `requireTpvOperator` se elimina en esta rama; `isCajero/requireCajero` permanecen solo para consumidores legacy no TPV v3. |
| G-11 | Normalización de medios de pago y clasificación de errores de conciliación | `tpvPageController.js`, `normalizeSalePayments`, catálogo de errores | **PARCIAL**: el controlador normaliza EFECTIVO/TARJETA/BIZUM y errores accionables; falta completar evidencia por medio y read-back en Runtime. |
| G-12 | Handshake, nonce, bridgeId, origen y tratamiento de respuestas ACCESS_DENIED | `widgetBridge.js`, `tpvPageController.js`, `#htmlTPV.txt` | **PARCIAL**: protocolo, nonce, bridgeId y allowlist están implementados; el wrapper Wix `onMessage` no expone `event.origin` autenticable. No declarar validación estricta de origen en todos los transportes; Preview pendiente. |
| G-13 | Propagación de traceId y política de re-apertura/múltiples sesiones tras Ticket Z | `tpvCaja.web.js`, `errorResult`, `sessionId` | Pendiente |
| G-14 | Locks, liberación en error, bootstrap singleton, idempotencia y estado inicial de caja | `tpvRepository.js`, `fiscalLedgerLock.js`, `CajaActual` | Pendiente |
| G-15 | Guardas de autorización fuera de try/catch en endpoints de catálogo | `tpvCatalogo.web.js`, seis WebMethods citados | Pendiente |
| G-16 | Coherencia de visibilidad de productos entre catálogo y preparación de venta | `tpvSalePreparation.js`, `tpvCatalogo.web.js`, `visibleInPos` | Pendiente |
| G-17 | Tipos de servicio Bookings y configuración fiscal ausente | `tpvSalePreparation.js`, `APPOINTMENT`, `CLASS`, `taxSettings` | Pendiente |
| G-18 | Fila de staff nativa desfasada: excluir/advertir sin bloquear todo el catálogo, preservando validación al vender | `tpvNativeDirectory.js`, `listAuthorizedProfessionals`, `MapaStaff` | Pendiente |
| G-19 | Métodos de pago admitidos en contrato de escritura y validación de cambio | `tpvSalePreparationCore.js`, `tpvWriteV1Contract.js`, `tpvVentas.web.js` | **CORREGIDO EN CÓDIGO + CI OFFLINE**: V1 admite EFECTIVO/TARJETA/BIZUM y pagos parciales secuenciales de distintos medios; cada parcial se confirma/añade por separado al mismo pedido. No se admite lote simultáneo. Captura PSP y Runtime pendientes. |
| G-20 | Existencia y consumidores del módulo de simulación de pago paralelo | `tpvPaymentSimulation.web.js`, `tpvPaymentSimulator.js` | **ELIMINADO EN PR #940**: no existía WebMethod ni consumidor operativo; se retiran el doble puro de proveedor y su suite exclusiva. El flujo único conserva confirmación externa del operador y registro offline Wix; no simula capturas. |
| G-21 | Asociación de ventas de servicios con reserva/slot real Bookings y pedido eCommerce | `tpvVentas.web.js`, `tpvNativeCommerce.js`, Bookings V2 | Pendiente |
| G-22 | Preservación de código/mensaje técnico controlado en errores TPV | `tpvError.js`, normalización de errores | Pendiente |

## B. Widgets HTML y puente — inventario W-01…W-12

| ID | Punto que debe analizarse | Área |
|---|---|---|
| W-01 | Sufijos de origen Wix admitidos y compatibilidad real de `.parastorage.com` | `#htmlTPV.txt` |
| W-02 | Origen opaco/referrer ausente en HtmlComponent; resolver sin wildcard y sin romper Preview | Widgets HTML y `widgetBridge.js` |
| W-03 | Coincidencia de `bridgeId` y `usePeerBridgeId` entre widget/controlador | `#htmlTPV.txt`, `tpvPageController.js` |
| W-04 | Payload de Cierre Z del panel Admin y compatibilidad con contrato actual | `#htmlAdmin.txt`, `cajas.web.js` y TPV v3 |
| W-05 | Errores de `CASHIER_STATE_RES` y timeout/cold start | `#htmlAdmin.txt` |
| W-06 | Estado vacío intencional de add-ons frente a inicialización por defecto | `#html1.txt` — **CORREGIDO EN CÓDIGO + CI OFFLINE**: selección vacía intencional conservada; Runtime pendiente |
| W-07 | Nombre sin apellidos y normalización de `lastName` | `#html1.txt` |
| W-08 | Variables CSS duplicadas y coherencia de tokens | `#html1.txt`, `#htmlWidgetCustomService.txt` |
| W-09 | Restauración del botón al volver desde bfcache | `#htmlWidgetCustomService.txt` |
| W-10 | Dependencia de `slug` cuando existe serviceId/pricingPlanId válido | `#htmlWidgetCustomService.txt` |
| W-11 | Sanitización de nombres de archivo, calendario dual/DTSTAMP y error de handshake visible | `#html2.txt` |
| W-12 | Capacidades UI deshabilitadas, bonos/tarjeta regalo/otros e impresión de recibo | `#htmlTPV.txt` |

## C. Páginas y rutas — inventario P-01…P-04

| ID | Punto que debe analizarse | Área |
|---|---|---|
| P-01 | Páginas de Mis reservas/calendario/formulario/masterPage vacías y backend de autogestión sin frontend | `src/pages/*`, `citasManager.web.js` |
| P-02 | URL de retorno de error y lectura del parámetro en calendario activo | `ConfirmacionReserva.q5vps.js`, rutas de calendario |
| P-03 | Dependencia de slug con serviceId válido | `Pagina de servicio 2.xnfr4.js` |
| P-04 | Duplicidad de páginas/rutas antiguas y nuevas, enlaces SEO/menús/correos | páginas públicas y navegación Wix |

## D. Bookings V2 — inventario B-01…B-06

| ID | Punto que debe analizarse | Área |
|---|---|---|
| B-01 | Cita F2 huérfana cuando checkout ONLINE queda abandonado | `bookingSaga.js`, `crons.js`, compensaciones |
| B-02 | Dependencias legacy en crons, salud del sistema y colecciones/cierres | `crons.js`, `cajas.web.js`, `HISTORICO_CIERRES_Z`, `MapaStaff` |
| B-03 | Identidad/contacto que `cartV2.createCart` no enlaza síncronamente en Preview | `bookingCore.js`, checkout |
| B-04 | Normalización de duraciones, fuente de phase2Duration y GUIDs de add-ons | `reservas.web.js`, `bookingUtils.js`, `bookingSaga.js` — **REVISADO**: `phase2Duration` procede de F1; el helper contradictorio `resolveLinkedPhase2Duration` ya no existe; los add-ons se resuelven desde `addOnDetails` nativos. Esta rama elimina el último passthrough fail-open cuando el catálogo nativo está vacío y prueba rechazo de IDs no listados. Duraciones CMS NUMBER verificadas; Runtime de selección/cobro de add-ons pendiente. |
| B-05 | Proyecciones CitasF2 desfasadas respecto a Bookings nativo y ejecución de crons | `CitasF2`, `events.js`, `crons.js` |
| B-06 | Momento de autenticación/login para reservas SERVICE frente a PRICING_PLAN | página de servicio y `citasManager.web.js` |

### B-05 — Revalidación Runtime read-only (2026-12-11)

- `CitasF2`: 17 filas; Bookings Reader V2: 17/17 IDs encontrados.
- Tras normalizar `CREATED → PENDING`, permanecen 6 divergencias: 5 CMS `CONFIRMED` y 1 `PENDING` frente a nativo `CANCELED`. Incluyen 2 SIMPLE `PENDING_LEDGER → PAID`, 2 cancelaciones SIMPLE no pagadas y una pareja DUAL_F1/DUAL_F2 completa cancelada, correlacionada por `pairToken` y `linkedF1BookingId`.
- Las 6 filas carecen de `meta.nativeStatusReconciliation`. `ControlOperativo`: 128 filas, 0 marcadores `BOOKING_CANCELED`, 0 alertas `CANCELED_PAID_BOOKING_FINANCIAL_REVIEW_REQUIRED` y 0 alertas `BOOKING_PROJECTION_RECONCILIATION_REQUIRED`.
- [Verificado en código] `events.js::wixBookingsV2_onBookingCanceled` actualiza la proyección con idempotencia; `crons.js::reconcileMissingConfirmedBookingProjections` consulta reservas CONFIRMED/CANCELED y corrige únicamente el estado CMS, dejando revisión financiera para las pagadas. `jobs.config` lo programa en minutos 15 y 45.
- [No comprobado en Runtime] Entrega del evento, SHA Velo publicado y ejecución del cron. `GetSiteContext` sigue informando Draft.
- No ejecutar cron, reinyectar webhooks ni corregir CMS manualmente. Las dos reservas pagadas permanecen sujetas a conciliación financiera independiente; no inferir reembolso ni movimiento de caja.


## E. TPV v3 — inventario T-01…T-12

| ID | Punto que debe analizarse | Área |
|---|---|---|
| T-01 | Doble escritor legacy/v3 sobre CajaActual, MovimientosCaja y cierres | `cajas.web.js` frente a `src/backend/tpv/*` |
| T-02 | Enlace TPV↔Bookings: bookingId/pairToken, pago, CitasF2 y parejas duales | controlador, `tpvVentas.web.js`, `tpvNativeDirectory.js`, eventos |
| T-03 | Resolución de identidad, rol y resourceId para ADMIN/GESTION/ESTILISTA | `security.js`, `tpvOperatorContext.js`, `MapaStaff` |
| T-04 | Paginación completa de catálogo de servicios y límite de página | `tpvSalePreparation.js`, `resolveServices` |
| T-05 | Filtro servidor/WQL y volumen de consulta de auditoría | `tpvAuditoria.web.js`, `ControlOperativo` |
| T-06 | Capabilities diferenciadas por rol y consolidación de resolutores de contexto | `tpvPermisos.web.js`, `tpvContext.js`, `tpvOperatorContext.js` |
| T-07 | TTL/caché de catálogo y paginación de servicios | `tpvCatalogo.web.js` |
| T-08 | Filtros de exportación y cobertura de movimientos manuales/operativos | `tpvExport.web.js` |
| T-09 | Aritmética en céntimos en proyección de caja | `tpvRepository.js`, `_writeCajaProjection` |
| T-10 | Idempotencia/replay y lock de cierre Z; código muerto | `tpvCierres.web.js`, `generarCierreZ` |
| T-11 | Multi-IVA, pagos parciales secuenciales, devoluciones TARJETA/BIZUM, descuentos y tarifa personalizada | contrato V1, refunds y commerce |
| T-12 | Compensaciones PENDING_RECOVERY y read-back de pedidos/pagos | `ControlOperativo`, Orders y ledger |

## F. Capa Externa y Runtime — inventario E-01…E-03

| ID | Punto que debe analizarse | Área |
|---|---|---|
| E-01 | Dossier/bridge externo con nombres de colección, cierres y módulo de secretos legacy | `CAPA EXTERNA.MD`, `capa3GraphBridge.js` |
| E-02 | Clasificador marcador en writers, readers, Bookings, exports y reportes; restos del corte temporal | lectores/reportes/documentación |
| E-03 | Límite/semántica de Orders POS, aislamiento Test Mode, stock, automatizaciones y runner Runtime autenticado | Wix eCommerce, automatizaciones, workflow Preview |

## G. Revisión normativa incluida en la auditoría

| ID | Punto que debe analizarse | Regla |
|---|---|---|
| L-01 | Tipos de documento, registros de alta/anulación, cadena de huellas, QR y eventos SIF | Contrastar cada afirmación con BOE/AEAT vigentes; no aceptar URLs, tamaños o requisitos por copia de auditoría |
| L-02 | Comparativa de SIF propio, librerías open source, proveedor API, app Wix o ERP | Evaluar contratos, responsabilidad, custodia, integración y costes con fuentes primarias |
| L-03 | Afirmaciones de plazos legales y modificaciones normativas citadas en auditoría | Verificar texto consolidado BOE y criterios AEAT actuales antes de incorporarlas |
| L-04 | Propuesta de proveedor Verifacti, endpoints, precios, límites, QR y representación | No contratar ni integrar por recomendación del documento; validar documentación/condiciones oficiales actuales |


## Snapshot CMS/Orders de solo lectura — 2026-12-04

- `CitasF2`: 17 filas; 2 `PENDING_LEDGER`; ambas con `totalAmount=0`. Los pedidos vinculados son #10032 (`PAID`, 92,45 €, línea Bookings 18,15 € + Store) y #10033 (`FULLY_REFUNDED`, línea Bookings 18,15 €).
- `ControlOperativo`: 109 filas; 3 compensaciones `PENDING_RECOVERY`: #10033 pago Bookings-only (`EVENT_LOG_ORDER`), #10033 reembolso sin processor (`ORIGINAL_ORDER_LEDGER_MISSING`) y #10032 pago mixto manual (`UNSUPPORTED_ORDER_COMPOSITION`).
- `MapaStaff`: 5 filas; no existe `CONFIG_SISTEMA_FISCAL`. `TransaccionesTPV` y `MovimientosCaja`: 0 filas.
- `CajaActual`: singleton `PRUEBA` con `OPEN`, `sessionId=null`, `projectionStatus=null`, `canStartSession=null`, apertura/esperado 0 € y `countedCash` ausente. El código de `obtenerEstadoCaja()` no permite abrir sesión si la proyección sigue OPEN sin inicializar/cerrar; requiere reconciliación canónica, no edición CMS directa.
- No se ejecutó ninguna escritura CMS, reintento de compensación, cobro ni cierre. La lectura no acredita sincronización Git↔Wix ni runtime.

**E-02 sigue abierto:** `qaRecordMarker.js` etiqueta writers, pero `hasPruebaMarker()` no tiene consumidores operativos verificados en readers/exports/reportes. No añadir filtros de forma ciega hasta definir y probar la política de inclusión/exclusión de registros PRUEBA.

## Resultado de la auditoría

**No se aplican automáticamente los parches propuestos por la auditoría original.** Los IDs anteriores son hipótesis; algunos pueden estar corregidos por commits posteriores, ser falsos positivos o estar supersedidos por decisiones posteriores. Los estados de esta matriz se actualizan únicamente con evidencia del HEAD y, cuando corresponda, Wix Runtime.


## H. Escenarios de prueba propuestos en la auditoría

Estos escenarios se registran como casos a revisar y adaptar al contrato actual; no se deben ejecutar literalmente sin validar el estado de Wix, los importes, el marcador y los efectos externos.

| ID | Escenario descrito por Gemini | Comprobación obligatoria |
|---|---|---|
| QA-01 | Apertura de sesión con fondo inicial y lectura de caja | Writer canónico, sesión/operador, movimiento APERTURA, proyección CajaActual y read-back |
| QA-02 | Venta de servicio cobrada en efectivo | Reserva/servicio, pedido, pago confirmado, cambio, ledger y efectivo esperado |
| QA-03 | Venta de producto cobrada con tarjeta externa | Referencia externa, pago registrado sin captura PSP, Orders y desglose de cierre |
| QA-04 | Venta combinada servicio + producto/variante cobrada por Bizum | Línea de servicio/Bookings, producto/stock, un pedido, pago, ledger y proyección |
| QA-05 | Venta pendiente sin pago | Pedido NOT_PAID/intención pendiente, ausencia de movimiento físico y bloqueo de Z hasta resolver |
| QA-06 | Entrada y salida manual de efectivo | Validación de motivos, céntimos, auditoría, ledger y saldo proyectado |
| QA-07 | Arqueo parcial + Ticket X | Importe esperado/contado/diferencia, registro auditable y sesión aún abierta |
| QA-08 | Devolución negativa/positiva y exportaciones CSV | Rechazo explícito sin mutación, devolución válida según medio, exportación completa y trazabilidad |
| QA-09 | Ticket Z con diferencia justificada y bloqueo post-cierre | Motivo obligatorio, snapshot append-only, movimiento CIERRE, CajaActual cerrada y rechazo de nueva venta |
| QA-10 | Cuadre final del simulacro (fondo, ventas, pendiente, entradas/salidas, efectivo, citas) | Recalcular desde el ledger y los read-backs actuales; no copiar saldos esperados de la auditoría sin validar el caso y el contrato |

## I. Estado de análisis

La matriz completa contiene los grupos G, W, P, B, T, E, L y QA. Ningún punto se cierra por estar descrito como «corregido» en la propia auditoría. Actualizar cada fila con resultado, SHA, evidencia y fecha al realizar su revisión.


## J. Informe adjunto — simulación estática E2E (2026-12-04)

**Fuente:** informe adjunto por el propietario en esta conversación (`Texto pegado.txt`). El propio informe declara que es un *dry-run* estático sobre código leído y que no ejecuta navegador, Node/Playwright ni Wix Runtime. Sus datos CMS, automatizaciones y resultados de checkout son observaciones del corte del informe, no estado vivo acreditado en esta revisión.

| CORR | Hallazgo del informe | Revisión contra la rama `fix/tpv-native-wix-admin-access-2026-12-04` | Estado |
|---|---|---|---|
| CORR-01 | `#htmlTPV.txt`: `callRaw` lee `options.skipAccessRefresh` sin declarar `options` | La función actual es `callRaw(type, payload, responseType)`; su cuerpo no referencia `options` ni `skipAccessRefresh`. El fallo descrito no se reproduce en el archivo actual. | **NO REPRODUCIBLE** |
| CORR-02 | `eventLog.js`: falta `CONFIG_SISTEMA_FISCAL`; `FISCAL_CONFIG_MISSING` detiene el asiento fiscal de pagos online | `registrarEventoEconomico()` conserva el fail-closed SIF. Código actualizado: Wix Orders gobierna `CitasF2.paymentStatus` PAID/REFUNDED independientemente del asiento; `meta.fiscalLedgerStatus` registra `PENDING`, `RECORDED`, `PENDING_RECOVERY`, `NOT_REQUIRED` o `MANUAL_REVIEW_REQUIRED`. Se copia `totalPriceAfterTax.amount` de la línea Bookings a `CitasF2.totalAmount`. Cron nuevo reconcilia históricos `PENDING_LEDGER` desde Wix Orders y no fabrica asientos fiscales. Configuración SIF ausente y ejecución Runtime pendiente. | **CORREGIDO EN CÓDIGO; CI/RUNTIME PENDIENTE** |
| CORR-03 | `eventLog.js`: proyección `CajaActual` llama sin compartir `ledgerLock` | Corregido en esta rama: `updateCajaActualFromMovement(cabecera, traceId, ledgerLock)`. Test de contrato ampliado en `fiscalLedgerWriters.locking.test.mjs`. | **CORREGIDO EN RAMA; CI OFFLINE PASS; RUNTIME PENDIENTE** |
| CORR-04 | `#htmlAdmin.txt`: validar origen de mensajes y contrato de Cierre Z (`Z_CLOSING` frente a `TICKET_Z`) | Corregido: allowlist explícita de orígenes HTTPS, sin wildcard; nonce criptográfico de 24 bytes ecoado por Velo; comprobación de `source`, `origin`, versión, bridgeId, messageId y requestId. El panel Admin usa `obtenerEstadoCaja()` + `generarCierreZ()` TPV v3 con sessionId, countedCash, differenceReason e idempotencyKey. | **CORREGIDO EN CÓDIGO; CI/RUNTIME PENDIENTE** |
| CORR-05 | Exportación legacy `exportarMovimientos`: filtrado/paginación | El escaneo de referencias del repositorio no encuentra consumidores internos; `exportarMovimientosCaja` mantiene la ruta keyset activa. No eliminar el método legacy hasta rastrear llamadas desde páginas/automatizaciones Wix externas al repositorio. | **PARCIAL P1** |
| CORR-06 | `#html1.txt`: botón de slot muestra hora F2 | Corregido en rama: el botón muestra solo la hora de inicio F1; se mantiene `slotF2` en el payload de reserva dual. Test de contrato añadido. | **CORREGIDO EN RAMA; CI OFFLINE PASS; RUNTIME PENDIENTE** |
| CORR-07 | Add-ons: persistencia y recálculo al cambiar fecha o desmarcar | `#html1.txt`, `reservas.web.js`, `bookingCore` y tests `htmlComponents.source-contract` / `booking.core.concurrency` | **CORREGIDO EN CÓDIGO + CI OFFLINE**: selección vacía intencional, invalidación de disponibilidad, transporte `addOnIds` y persistencia F1/F2 cubiertos; Bookings Runtime pendiente. |
| CORR-08 | Placeholder de preferencias: «profesional preferido» | Corregido en rama: el placeholder ya no promete elegir profesional preferido; sustituido por preferencias/información relevante. Test de contrato añadido. | **CORREGIDO EN RAMA; CI OFFLINE PASS; RUNTIME PENDIENTE** |

### Otros puntos del informe que quedan en backlog

- **Reserva/cancelación:** comprobar paridad actual Bookings V2 ↔ `CitasF2`, especialmente las citas que el informe describía como desincronizadas. Las cifras 6/17 y 8 automatizaciones ACTIVE son datos del corte del informe, no se han vuelto a consultar en Wix CMS/Dashboard.
- **Checkout Tienda / Test Mode:** comprobar si el pedido de prueba afecta inventario real y qué eventos dispara. No ejecutar compras sin verificar antes automatizaciones, stock y efectos externos.
- **TPV presencial:** confirmar en Runtime pago mixto, bonos/tarjetas regalo, devoluciones no efectivo, cobro/cancelación de pendientes, reapertura tras Z y read-back. Las limitaciones del informe se consideran hipótesis hasta contrastarlas con el contrato actual.
- **Runner local:** verificar conectividad de npm, Playwright instalado y fingerprint del código publicado. No confundir CI estático con Runtime.
- **Orden de trabajo vigente:** (1) CORR-02 y recuperación económica/fiscal; (2) CORR-04 y CORR-05; (3) conciliación Bookings/CitasF2, add-ons y automatizaciones Runtime; (4) ciclo TPV y tienda en Runtime. CORR-03, CORR-06, CORR-07 y CORR-08 están corregidos en código y cubiertos offline; Runtime pendiente.

**Regla de cierre:** el informe no acredita ejecución Runtime. Cada hallazgo se cierra con SHA, test/run y evidencia Wix cuando dependa de Wix; no se acepta como hecho actual una observación histórica del CMS o del Dashboard.


## K. Revisión cruzada y limpieza documental — 2026-12-04

### Resultados contrastados

- **G-01/G-02:** el modelo anterior `accessState/canOperate` dejó de ser la frontera de autorización. La UI TPV actual no aplica ese gate; no reintroducirlo.
- **G-03:** botones/funciones duplicados, rama `ACCESS`, `accessOnly`, `pendingContextRefreshes`, `data-requires-tpv-write` y `PERMANENTLY_DISABLED` eliminados; solo queda refresco completo de contexto y bloqueo de controles por sesión/ocupación.
- **G-04:** el simulador de pago no está expuesto en la UI TPV; no se encontró corte temporal de acceso/QA en el widget. Falta revisar consumidores del helper offline separado.
- **G-05/G-06/G-09/G-11/G-12:** parciales con límites explícitos; no se elevan a Runtime PASS. `tpvPermisos.web.js` no lo consume el controlador actual; no eliminarlo hasta revisar integraciones externas.
- **G-19:** medios de pago V1 y cambio validados en código/CI; captura externa PSP y Runtime pendientes.
- **G-20:** WebMethod, bridge, helper puro y suite de simulación retirados en PR #940; no existe flujo operativo de captura simulada.
- **E-02:** `qaRecordMarker.js` aplica marcadores en Booking Saga, ventas TPV y movimientos; `hasPruebaMarker()` no tiene consumidores de lectura fuera de tests. Queda pendiente integrar/verificar clasificación en lectores, exportaciones, reportes y proyecciones.
- **G-07:** supersedido por PR #954: `Permissions.Anyone` sin guard paralelo; la invocación directa de WebMethods está aceptada por el propietario. Visibilidad nativa de página pendiente de Runtime.
- **G-08/G-10:** conservar como hallazgos históricos; no interpretar atribución como autorización.
- **CORR-07:** corregido en código y cubierto offline: `#html1.txt` → `reservas.web.js` → `bookingCore`; selección, disponibilidad y persistencia de add-ons F1/F2. Falta aceptación real Bookings.
- **Documentación obsoleta identificada:** `src/backend/tpv/README.md` describía autorización por `MapaStaff`/roles y se reemplazó. La checklist TPV-39/B3/B7 y QA-001 se alinearon con la decisión del propietario. La auditoría de alineación 2026-12-02 se conserva como snapshot histórico, no como contrato vigente.

### Pendientes que siguen abiertos

CORR-02 (separación económica/fiscal y recuperación), CORR-04 (origen/nonce y contrato Z de Admin), CORR-05 (export legacy), conciliación Bookings ↔ CitasF2/automatizaciones, revisión de efectos de Test Mode/inventario, pagos externos y devoluciones no efectivo, Runtime E2E, CMS real, hardware/impresión y revisión normativa SIF/Veri*Factu.

La revisión de conversaciones anteriores no devolvió resultados indexados; esta actualización se apoya en el repositorio y las fuentes de código/documentación disponibles en el HEAD indicado, no en una afirmación de haber recuperado todos los chats históricos.
