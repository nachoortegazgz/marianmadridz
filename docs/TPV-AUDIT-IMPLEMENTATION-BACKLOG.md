# Backlog histórico de auditoría y desarrollo TPV — 2026-12-07

> **Checklist histórica, no plan de ejecución vigente.** Conserva los 22 IDs AUD-TPV y el razonamiento del corte original. La prioridad, estado de código y secuencia se gobiernan exclusivamente en [STATE-NOW](STATE-NOW.md); el contrato actual está en [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md). No ejecutar tareas de este documento sin que estén confirmadas como pendientes en STATE-NOW.

> Documento operativo de ejecución. Consolida la auditoría TPV/Wix read-only del 07-12-2026 con el plan de desarrollo TPV. El contrato funcional y técnico sigue siendo [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md); el estado de código/CI/Runtime se registra en [STATE-NOW](STATE-NOW.md); los criterios de liberación en [RELEASE-READINESS](RELEASE-READINESS.md). La checklist operativa conserva los 22 IDs AUD-TPV como evidencia de origen, pero este documento ordena su resolución para evitar dos planes paralelos.

**Estado:** abierto · **Release:** NO-GO comercial · **Ejecución:** esta consolidación no modifica código ni datos Wix.

## Reglas de ejecución y autoridad

1. Un solo código de dominio para desarrollo, QA y producción. Los fixtures/adaptadores sustituyen dependencias externas, nunca las reglas de negocio.
2. Wix es SSOT de Bookings, Orders, Payments, catálogo e inventario; CMS propio conserva ledger físico, intención/correlación y proyecciones definidas en el contrato canónico.
3. No duplicar pedidos, pagos, stock ni reservas. No importar automáticamente históricos.
4. Registros sintéticos se identifican solo con el marcador QA canónico de QA-TESTING-POLICY, no por fecha, entorno, importe o estado PAID.
5. No editar/borrar movimientos, cierres ni asientos contabilizados; rectificar con nuevos eventos append-only y correlación.
6. No reintentar compensaciones #416 ni ejecutar bootstrap/regularización/cierre sin lectura CMS actual, sesión autorizada y precondiciones verificadas.
7. No convertir CI offline, mocks o análisis estático en Runtime PASS. Wix CLI Preview no es requisito ni fallback.
8. No realizar cargos bancarios reales, remisiones AEAT ni comunicaciones externas no autorizadas. Las pruebas de dominio no se bloquean por ausencia de PSP/SIF: se usan adaptadores deterministas.
9. El acceso TPV sigue el contrato vigente de TPV-UNIFIED-FLOW y la configuración nativa Wix documentada allí. No reintroducir filtros alternativos por rol/MapaStaff.

## Secuencia única de cierre

### Fase 0 — Baseline y reconciliación de evidencia

- [ ] **B0.1 — Releer fuentes nativas y CMS.** Obtener paginación completa, timestamps, IDs y marcador QA de CajaActual, MovimientosCaja, TransaccionesTPV, ControlOperativo, HistoricoCierresZ, LibroAsientosContablesDetalle, CitasF2, Bookings V2, Orders y Payment transactions.
- [ ] **B0.2 — Resolver discrepancias entre snapshots.** Explicar CitasF2=6/7/16, MovimientosCaja=0/5, HistoricoCierresZ=0/1 y asientos=0/3 mediante entorno, hora, paginación, filtros y escritores. No combinar snapshots distintos como si fueran una única fotografía.
- [ ] **B0.3 — Clasificar registros por marcador QA canónico.** Los pedidos PAID/refund del informe externo no prueban actividad comercial real. Verificar marcadores y evidencia nativa; mantener la clasificación QA del PROJECT-CANON salvo orden expresa del propietario.
- [ ] **B0.4 — Completar #972 sin importar datos.** Clasificar pedidos POS históricos, bookings y refunds; documentar huérfanos y compensaciones pendientes. No reintentar las compensaciones PENDING_RECOVERY ni crear asientos/rectificativas sin IDs de origen.
- [ ] **B0.5 — Resolver #416 en su alcance exacto.** El estado read-only y writer mock documentados no equivalen a Runtime. Verificar en sitio publicado el estado LEGACY_UNVERIFIED, acción de regularización, confirmación y read-back solo según el procedimiento aprobado. No pulsar Abrir caja ni forzar bootstrap si no aparece el estado elegible.

**Aceptación Fase 0:** snapshot reproducible y completo, cada fila clasificada, discrepancias explicadas, ninguna operación histórica reconstruida por inferencia.

### Fase 1 — Ledger, sesión, arqueo y Cierre Z (AUD-TPV-003/004/006/010/011/013)

- [ ] **B1.1 — CajaActual y sesión canónica.** Recalcular expected/count/difference desde MovimientosCaja de la sesión y por medio de pago. Corregir la proyección/writer para que difference no pueda quedar en cero si el conteo no cuadra. Distinguir saldo inicial, entradas, salidas, cambio, pagos y devoluciones.
- [ ] **B1.2 — Integridad de Cierre Z.** Separar integridad interna, firma fiscal y envío AEAT. isIntegrityVerified no puede representar firma ni remisión cuando closingSignatureStatus=NOT_SIGNED y NOT_SENT. Mantener cierre operativo manual, inmutable y append-only.
- [ ] **B1.3 — Arqueo desglosado.** Validar EFECTIVO, TARJETA, BIZUM, BONO, TARJETA_REGALO y OTROS de forma independiente, según medios habilitados. Primer conteo discrepante exige segundo conteo completo; si persiste diferencia, motivo obligatorio y conservar el segundo conteo declarado como definitivo conforme al contrato TPV vigente.
- [ ] **B1.4 — Correlación ledger.** Cada movimiento aplicable debe enlazar a intención/venta, pedido, payment/refund, sesión, operador y trace/correlation ID. Incorporar orderId/paymentId/refundId cuando aplique sin inventar enlaces ni duplicar ledger.
- [ ] **B1.5 — Auditoría de asientos y cierres existentes.** Identificar origen y marcador QA de las tres filas contables y el cierre Z observado; preservar históricos. Un registro SIMULATED_ONLY nunca se presenta como asiento productivo.
- [ ] **B1.6 — Idempotencia y recuperación.** Probar timeout antes/después de persistencia, replay, locks, liberación en error y PENDING_RECOVERY. No repetir efectos externos si su resultado es incierto.

**Aceptación Fase 1:** ledger único y append-only, sesión derivada, arqueo por medio correcto, cierre coherente y read-back íntegro; cero diferencias sin explicar y cero duplicados.

### Fase 2 — Orders, pagos, reembolsos y conciliación (AUD-TPV-001/002/006/012)

- [ ] **B2.1 — Pedido PAID 0749bb38 (92,45 €).** Releer pedido y payment transaction; correlacionar con cita dc6a353b, CitasF2 y ledger. Determinar marcador QA, canal POS/WEB y estado real de pago. No crear un cobro sustitutivo.
- [ ] **B2.2 — Refund d3a4ada9 (18,15 €).** Releer refund nativo, orderId, paymentId, refundId, medio y cita 091954dd; comprobar evento de devolución en ledger. Si falta, documentar ruta de recuperación append-only; no inventar devolución.
- [ ] **B2.3 — Matriz completa Orders/Payments.** Conciliar los 34 pedidos y todas sus transacciones, no solo los 20 más recientes, contra Orders nativos, CitasF2, TransaccionesTPV, MovimientosCaja y refunds. Distinguir APPROVED/NOT_PAID, PAID, parcial, cancelado y refund.
- [ ] **B2.4 — Completar flujo de venta profesional.** Mantener un pedido Wix por venta, pagos parciales secuenciales según contrato vigente, un medio por parcial, referencias externas verificadas por operador para tarjeta/Bizum, y registro offline de Wix sin afirmar que Add Payments autoriza/carga tarjeta.
- [ ] **B2.5 — Refunds.** Completar contrato por medio, idempotencia, disponibilidad reembolsable, estado nativo, ledger inverso, stock/restock y read-back. Refunds de tarjeta/Bizum requieren integración PSP; no simularlos como efectivo.
- [ ] **B2.6 — Pedido no pagado.** Implementar y probar recuperación/cancelación de pedidos POS pendientes y liberación de stock conforme al contrato Wix. No cancelar pedidos con pagos parciales sin reembolso confirmado.

**Aceptación Fase 2:** cada pago/refund confirmado por Wix, enlazado con una única intención y movimientos correspondientes, estado reconciliado y read-back. Ningún pedido NOT_PAID aparece como venta cobrada.

### Fase 3 — Bookings, CitasF2 y reservas duales (AUD-TPV-007/008/009/017/018/019/020)

- [ ] **B3.1 — Cinco citas sin booking confirmado.** Consultar por ID en Bookings V2 b18337da, f137c63a, 6793e96e, 13c74dc7 y d813afa4; leer estado nativo y cancelación. Comparar bookingId, meta.nativeBookingStatus y proyección CitasF2. Resolver idempotentemente, sin crear reservas para reparar referencias.
- [ ] **B3.2 — Estados nativos.** No permitir que CONFIRMED/PENDING local contradiga el estado nativo CREATED, CANCELED u otro. Definir mapping explícito y tests de transición/proyección.
- [ ] **B3.3 — Estabilidad de CitasF2.** Identificar writers/automations; conteo paginado determinista, idempotencia, claves únicas funcionales y detección de duplicados. No borrar históricos.
- [ ] **B3.4 — Dual F1/gap/F2.** Verificar los 24 servicios duales y el ciclo completo: slot F1, gap no reservable, slot F2, resource, duración total, cancelación y compensación. El caso Balayage 13c74dc7 solo es coherencia de datos, no E2E.
- [ ] **B3.5 — Personal y recursos.** Verificar el contrato oficial del campo staffMemberIds frente a resourceId y staffMemberId; validar disponibilidad sin crear booking. Resolver NACHO ORTEGA sin fila MapaStaff y gestoría placeholder sin convertir esos datos en autorización TPV.
- [ ] **B3.6 — F2 ocultos.** Revisar los cuatro servicios ocultos con onlineBooking.enabled=true; alinear visibilidad/reserva con decisión del propietario.

**Aceptación Fase 3:** cada CitasF2 representa una reserva Bookings válida o estado terminal explícito; F1/gap/F2 se reserva y cancela coherentemente; ninguna reserva huérfana ni recurso no validado.

### Fase 4 — Fiscalidad, datos personales y jornada (AUD-TPV-005/014/015/016/017)

- [ ] **B4.1 — Impuestos por línea.** Resolver base, tipo y cuota desde cálculo fiscal Wix y clasificación real del servicio/producto; conservar importes en céntimos y snapshots. Investigar netTaxAmount=0 y totalAmount sin desglose. No aplicar tipo IVA universal.
- [ ] **B4.2 — SIF/Veri*Factu.** Seleccionar modalidad/proveedor y validar emisor, serie/número, huella encadenada, QR, registros de alta/anulación, rectificativas y remisión según BOE/AEAT vigentes. Mantener módulo fiscal desacoplado: su configuración no debe bloquear TPV QA ni apropiarse del Cierre Z operativo.
- [ ] **B4.3 — Datos personales QA.** Fixtures sintéticos; evitar nombres, emails y teléfonos reales. Revisar acceso, finalidad y retención de datos existentes con el responsable; no borrar evidencias append-only sin procedimiento autorizado.
- [ ] **B4.4 — Información de privacidad.** Verificar versión/fecha del aviso y base jurídica en las citas; ausencia de campo consentimiento no prueba por sí sola ausencia de base legal. Registrar evidencia del deber de información.
- [ ] **B4.5 — Jornada.** Confirmar esquema/colección vigente y desarrollar registro diario individual de inicio/fin, zona horaria, rectificaciones trazables, conservación y acceso según art. 34.9 ET. No presentar una colección vacía como cumplimiento.
- [ ] **B4.6 — Emisor y gestoría.** Verificar razón social, NIF, régimen y representación mediante documentación del titular/asesoría; placeholders no pueden alimentar documentos fiscales.

**Aceptación Fase 4:** desglose fiscal correcto, configuración SIF demostrable, privacidad y jornada con evidencia. La aceptación fiscal/legal requiere fuentes oficiales y validación del responsable; no se presume por CI.

### Fase 5 — interfaz, Runtime y periféricos (AUD-TPV-021/022)

- [ ] **B5.1 — Smoke público read-only.** Escritorio/móvil: cabecera, destino del enlace TPV, login, enlaces, pie legal y textos residuales de plantilla. Formulario hasta antes de enviar, reserva hasta antes de confirmar y carrito hasta antes de pagar. Sin escrituras.
- [ ] **B5.2 — Runner TPV autenticado read-only.** Ejecutar runner publicado con sesión QA privada; guardar SHA, informe, traceId y read-back. No usar Wix CLI Preview como requisito.
- [ ] **B5.3 — Runtime E2E de ventas/caja.** Solo tras verificar aislamiento y autorización expresa: ventas QA, pagos offline/manuales, arqueo, segundo conteo, Cierre Z y read-back CMS/Orders/Payments. No realizar cargos bancarios reales.
- [ ] **B5.4 — Hardware.** Impresora, cajón y terminal físico; verificar impresión, apertura segura, estados de dispositivo y recuperación de desconexión.
- [ ] **B5.5 — Aceptación final.** Registrar resultados por flujo, SHA, entorno y evidencias; cero PENDING_RECOVERY, cero duplicados y cero diferencias sin explicar. Decisión GO explícita del propietario tras gates técnicos, fiscales, laborales y operativos.

## Trazabilidad de IDs de auditoría

| Auditoría | Integrada en |
|---|---|
| AUD-TPV-001/002/012 | Fase 2 |
| AUD-TPV-003/004/006/010/011/013 | Fase 0 y Fase 1 |
| AUD-TPV-005/014/015/016/017 | Fase 4 |
| AUD-TPV-007/008/009/018/020 | Fase 3 |
| AUD-TPV-019 | Fase 3, B3.6 |
| AUD-TPV-021/022 | Fase 5 |
| #416 | Fase 0, B0.5; respetar procedimiento existente |
| #972 | Fase 0, B0.4 y Fase 2, B2.3 |

## Definición de terminado TPV

- [ ] Todos los hallazgos aplicables resueltos o documentados con causa y decisión explícita del propietario.
- [ ] Pruebas offline y de integración simulada cubren venta, pago parcial, fallo parcial, reembolso, stock, reserva, dual F1/gap/F2, caja, arqueo, X/Z, exportación, idempotencia y recuperación.
- [ ] Runtime autenticado read-only y E2E de escritura QA autorizada ejecutados con read-back nativo y CMS.
- [ ] Sin escrituras huérfanas, estados contradictorios, movimientos duplicados, locks atascados ni pendientes de recuperación.
- [ ] Fiscalidad, privacidad, jornada y hardware aceptados en su ámbito.
- [ ] GO comercial emitido expresamente por el propietario.

**Regla de estado:** todos los checkboxes de este backlog comienzan pendientes. No se marcan por inferencia a partir de informes previos, mocks o pruebas offline.
