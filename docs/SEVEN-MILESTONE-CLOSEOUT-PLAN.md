# Plan de cierre — siete hitos restantes

**Fecha:** 2026-12-06  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Sitio QA único:** `https://www.marianmadrid.es` · Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`  
**DIRECTRIZ DE ORO:** la web responde en el dominio público, pero no tiene clientes reales, actividad comercial ni registros operativos reales. Todos los datos y operaciones del proyecto son QA/sintéticos. No volver a introducir cautelas basadas en tratar el dominio como negocio activo. Esta clasificación solo cambia por orden expresa del propietario.

Este plan sustituye la secuencia fragmentada de planes anteriores. Son exactamente siete hitos para completar el MVP. El orden respeta dependencias; cada hito se cierra con diff, CI del SHA, Runtime cuando corresponda y evidencia de read-back. No se declara PASS Runtime por mocks, lint o CI offline.

### Baseline inicial del Hito 1 — 2026-12-05

- La URL pública respondió y devolvió la página de Marian Madrid. Esto acredita disponibilidad HTTP/contenido público, no el código Velo desplegado.
- `GetSiteContext` informó `Status: Draft`; debe reconciliarse con la respuesta pública antes de afirmar el estado de publicación o la sincronización Git↔Wix.
- Lectura Wix CMS: 42 colecciones; `CajaActual` 1 fila (`PRUEBA/OPEN/ONLINE`, sin `sessionId`, saldos 0 €, `INITIAL_STATE`); `ControlOperativo` 119 filas completas (3 compensaciones `PENDING_RECOVERY`, 0 intentos; 13 `TPV_TEST_RUN` históricos); `CitasF2` 17 filas (14 CONFIRMED, 3 PENDING; 2 `PENDING_LEDGER` de 0 €); `TransaccionesTPV` 0; `MovimientosCaja` 0.
- Se leyeron los esquemas de las cinco colecciones y se paginaron los 119 registros de `ControlOperativo`; lectura completa de las 17 proyecciones `CitasF2`.
- Ejecución estrictamente read-only: cero escrituras, reservas, pedidos, pagos, cierres o automatizaciones.
- El Hito 1 sigue abierto: faltan fingerprint real de código y reconciliación canónica de las dos proyecciones y tres compensaciones con read-back.

## Hito 1 — Runtime en dominio público y reconciliación canónica #416
**Objetivo:** disponer de una vía repetible de ejecución autenticada en el dominio público y dejar el estado de caja/proyecciones en un punto canónico.

- [ ] Identificar el SHA/fingerprint realmente instalado en Wix y compararlo con el SHA de GitHub.
- [ ] Ejecutar el runner Playwright en `https://www.marianmadrid.es`: bridge-smoke, read-only y después E2E.
- [ ] Leer el estado actual de `CajaActual`, `ControlOperativo`, `CitasF2`, `TransaccionesTPV` y `MovimientosCaja`.
- [ ] Resolver las dos proyecciones `CitasF2/PENDING_LEDGER` y las compensaciones pendientes mediante el flujo canónico; nunca editar CMS directamente ni lanzar un cron global sin acotar sus efectos.
- [ ] Ejecutar la reconciliación del singleton `CajaActual` desde `SESSION_OPEN`, con lock/CAS, auditoría append-only y read-back.
**Cierre:** evidencia Runtime autenticada en el dominio público, SHA identificado, estado CMS coherente y cero operaciones huérfanas o silenciosamente pendientes.

## Hito 2 — Reservas simples y duales Bookings V2 (#211)
**Objetivo:** validar el recorrido completo desde la interfaz pública hasta Bookings V2 y `CitasF2`.

- [ ] Reserva simple: servicio, profesional/recurso, disponibilidad, selección, envío, confirmación y consulta posterior.
- [ ] Reserva dual: F1 → exposición/gap → F2 con el mismo profesional y vínculo de fases.
- [ ] Verificar slots, duración, zona horaria, solapamientos, locks, idempotencia y compensación ante fallo entre fases.
- [ ] Cancelar y reprogramar reservas simples y duales; comprobar ambas fases y proyecciones.
- [ ] Validar calendario/iframe, origen permitido, `event.source`, nonce/correlación y actualización visual.
- [ ] Read-back nativo de Bookings V2 y CMS `CitasF2` para cada operación.
**Cierre:** ningún booking huérfano, fase duplicada, gap incorrecto ni proyección incoherente.

## Hito 3 — TPV y ciclo completo de caja
**Objetivo:** completar la batería operativa de TPV en el sitio QA accesible por el dominio público.

- [ ] Apertura de caja con fondo inicial de 300 € y movimiento de apertura.
- [ ] Entradas, salidas, arqueo parcial y Ticket X tras cada transacción.
- [ ] Venta pendiente sin cobro; read-back de Wix Orders y `TransaccionesTPV`.
- [ ] Venta con pagos parciales secuenciales de dos o más medios sobre un único pedido; tras cada parcial, justificante, venta abierta y saldo pendiente correcto; al completar, total conciliado y saldo cero.
- [ ] Venta en efectivo mediante el contrato offline de Wix Order Transactions; ledger y proyección.
- [ ] Rechazo, timeout, replay e idempotencia con recuperación trazable.
- [ ] Cierre Z ejecutado manualmente por el profesional, nunca automático; arqueo desglosado por cada medio habilitado.
- [ ] Si el primer arqueo difiere, solicitar segundo conteo completo de todos los medios; si vuelve a diferir, finalizar con las cantidades del segundo conteo y registrar diferencias auditables.
- [ ] En efectivo, declarar el fondo que queda en cajón y retirar el excedente/ganancia; registrar ambos importes en la evidencia del cierre.
- [ ] Movimiento de cierre, hashes/secuencias, resumen y read-back final.
- [ ] Exportación paginada y conciliación de totales en céntimos.
**Cierre:** caja, Orders, transacciones, ledger, auditoría, exportación y cierre cuadran exactamente.

## Hito 4 — Devoluciones, pagos e inventario
**Objetivo:** cerrar las operaciones inversas y los medios de pago admitidos, sin afirmar integraciones no conectadas.

- [ ] Devolución parcial y total dentro del alcance V1, enlazada con venta y movimiento original.
- [ ] Cancelación de pedido pendiente, liberación de inventario y read-back.
- [ ] Conciliar Wix Orders, Order Transactions, ledger, stock y proyecciones.
- [ ] Implementar y probar el proveedor/terminal de tarjeta elegido o declarar explícitamente el alcance sin tarjeta.
- [ ] Verificar tarjeta y Bizum externos con referencia/confirmación; pagos parciales secuenciales están implementados. No enviar varios medios en un único lote. Bonos y gift cards permanecen fuera de alcance.
**Cierre:** ningún refund declarado como confirmado sin confirmación del proveedor; stock y ledger sin duplicados.

## Hito 5 — Capa 3: auditoría, exportación y custodia
**Objetivo:** hacer verificable la trazabilidad del negocio y la entrega de evidencias.

- [ ] Completar consultas paginadas de auditoría y exportación con filtros/cursor estables.
- [ ] Verificar permisos de lectura/exportación y redacción de PII/secrets.
- [ ] Configurar el destino SharePoint acordado y comprobar escritura, permisos y read-back.
- [ ] Generar paquete de evidencia por `testRunId`: SHA, entorno, IDs, trazas, resultados, conciliaciones y errores.

### Subchecklist de validación de writers C3 — PR #966

- [x] Validar metadatos del manifiesto antes del append: exportId, artifactId, SHA-256, año, trimestre y recordCount.
- [x] Validar el contrato del resultado de read-back entregado al writer: fileName, itemId y checksum idéntico al manifiesto (sin afirmar lectura real de Graph).
- [x] Validar eventos de fallo/reintento: metadatos heredados, attemptNumber entero válido y nextAttemptAt textual/fecha válida.
- [x] Mantener identificadores deterministas, idempotencia, read-back fuerte ante duplicados y append-only.
- [x] Añadir regresiones contractuales para recordCount/período inválidos, fileName ausente, intento booleano y timestamp numérico.
- [x] Ejecutar CI offline: 118 suites / 1.064 PASS / 0 FAIL; Capa 1 40/525/0; Capa 2 18/291/0; outbox 8/8; SDK y ESLint SUCCESS. Runs #47600659759 y #47600659732.
- [ ] Fusionar PR #966 y verificar CI post-merge en el SHA actualizado de main.
- [ ] Confirmar biblioteca/carpeta y permisos efectivos SharePoint.
- [ ] Ejecutar entrega controlada con Microsoft Graph y verificar read-back real del elemento y checksum.
- [ ] Registrar SHA desplegado, entorno, identidad, traceId/testRunId y evidencia sin secretos/PII innecesaria.

**Cierre:** paquete reproducible, íntegro, legible y recuperable; sin secretos ni PII innecesaria. Las casillas de código/CI marcadas no cierran el hito Runtime ni acreditan recepción efectiva en SharePoint.

## Hito 6 — Fiscalidad, facturación y SIF/Veri*Factu (#209)
**Objetivo:** cerrar el dominio fiscal conforme a normativa española vigente y fuentes oficiales.

- [ ] Resolver el modelo fiscal canónico y el registro `MapaStaff/CONFIG_SISTEMA` con datos válidos del titular/asesoría.
- [ ] Alinear esquema, hooks, `eventLog.js`, series, emisor, identidad fiscal y contratos de factura.
- [ ] Verificar IVA, facturas simplificadas/completas, rectificativas, anticipos, devoluciones y correlación con pagos.
- [ ] Contrastar XML, hash, QR, encadenamiento, firma, remisión y recuperación con BOE/AEAT y vectores oficiales.
- [ ] Ejecutar pruebas en entorno de pruebas AEAT/adaptadores; no activar remisión productiva ni declarar conformidad sin validación profesional.
**Cierre:** aceptación fiscal documentada y módulo separado, sin bloquear los flujos generales del TPV.

## Hito 7 — Hardware, integración final y aceptación del MVP
**Objetivo:** cerrar la operación completa en condiciones de uso y emitir decisión de aceptación por capas.

- [ ] Probar impresora de tickets, cajón portamonedas y terminal de pago compatibles.
- [ ] Ejecutar regresión E2E integral: reserva → agenda → servicio/venta → cobro → devolución/cancelación → caja → X/Z → auditoría/exportación.
- [ ] Verificar móvil/desktop, permisos de staff, errores visibles, recuperación y ausencia de estados huérfanos.
- [ ] Confirmar GitHub↔Wix, versión desplegada, CI, Runtime y documentación final.
- [ ] Emitir GO/NO-GO técnico, operativo y fiscal por separado; el propietario decide la apertura comercial.
**Cierre:** checklist de aceptación completa, evidencia por capa y decisión final firmada por el propietario.

## Regla de ejecución de los siete hitos

1. Un hito activo cada vez; sublotes pequeños y atómicos.
2. Inspeccionar SHA, consumidores y contrato antes de tocar código.
3. No crear registros por inserción CMS directa: ejecutar el flujo canónico.
4. Cada escritura QA usa identidad autorizada, marcador, `testRunId`, `traceId`, SHA y read-back.
5. Código único de dominio; adaptadores solo para efectos externos no conectados o irreversibles.
6. No borrar ledgers ni cierres append-only; corregir mediante eventos trazables.
7. Toda cifra, test o Runtime PASS debe proceder de salida verificable y citar su SHA/run.
