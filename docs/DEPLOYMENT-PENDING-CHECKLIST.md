# Checklist de tareas pendientes para despliegue

**Corte:** 2026-12-03.
**Estado:** MVP operativo/comercial **NO-GO**. La CI offline no acredita ejecución en Wix Preview/Runtime.
**Uso:** resumen accionable; el detalle TPV se mantiene en [TPV-REGISTROS-CHECKLIST](TPV-REGISTROS-CHECKLIST.md) y la evidencia fechada en [STATE-NOW](STATE-NOW.md).

## P0 — Bloqueos de aceptación y operación

- [ ] **Desbloquear Preview autenticado:** obtener URL de Preview y renovar `STORAGE_STATE_B64`; configurar ambos como secretos del workflow sin exponer valores.
- [ ] **Acreditar aislamiento Sandbox/Live** para CMS, Orders y Bookings antes de cualquier escritura de QA. Issue [#435](https://github.com/nachoortegazgz/marianmadridz/issues/435).
- [ ] Incorporar el informe Wix predespliegue y convertir cada hallazgo vigente en un gate/issue con evidencia y responsable. Issue [#434](https://github.com/nachoortegazgz/marianmadridz/issues/434).
- [ ] **Auditar las automatizaciones Wix desde Automations Builder:** confirmar inventario vigente, historial, destinatarios/efectos y contención reversible antes de E2E. No disparar ni modificar automatizaciones a ciegas. Issue [#520](https://github.com/nachoortegazgz/marianmadridz/issues/520).
- [ ] Ejecutar workflow **read-only** y conservar artefacto `PASS_READ_ONLY`; revisar el resultado antes de autorizar pruebas de escritura.
- [ ] Solo con aislamiento confirmado y autorización expresa, ejecutar E2E en tenant/datos QA: reservas, venta, pago ya recibido en datáfono externo, cancelación sin pago, stock, movimientos, Ticket X/Z y read-backs. Sin pagos, notificaciones ni efectos externos reales.
- [ ] Ejecutar campaña controlada Bookings + Wix Payments + agentes externos, con datos/identidades QA y revisión de automatizaciones previa. Issue [#211](https://github.com/nachoortegazgz/marianmadridz/issues/211).
- [ ] **Unificar serialización/CAS de todos los escritores de `CajaActual`** y probar concurrencia/reintentos. Issue [#525](https://github.com/nachoortegazgz/marianmadridz/issues/525).
- [ ] **Resolver y conciliar ventas TPV pendientes** en Preview aislado: read-back del pedido/pago Wix, cobro registrado tras confirmación externa o cancelación válida con stock/auditoría; demostrar que Ticket Z permanece bloqueado ante divergencias. TPV-3 sigue parcial.
- [ ] **Webhook de pedidos POS:** completar recuperación histórica y verificar guard/idempotencia en Runtime antes de cerrar. Issue [#441](https://github.com/nachoortegazgz/marianmadridz/issues/441).
- [ ] **Claims de webhooks:** validar en Runtime insert/CAS/fencing y la relación claim-marker; documentar conciliación de inconsistencias históricas sin replay/backfill no autorizado. Issue [#290](https://github.com/nachoortegazgz/marianmadridz/issues/290).

## P1 — Reservas y experiencia de cliente

- [ ] **Reconciliar CitasF2 con Bookings V2:** acreditar delivery del evento/cron y read-back de las proyecciones divergentes; conciliar primero reservas pagadas y sus compensaciones. Issue [#523](https://github.com/nachoortegazgz/marianmadridz/issues/523).
- [ ] **Hacer recuperable la reprogramación dual tras expirar el lock**, incluyendo recuperación/reintento seguro de F1/F2. Issue [#162](https://github.com/nachoortegazgz/marianmadridz/issues/162).
- [ ] **Acreditar en Runtime la frontera del widget de calendario:** el código comprueba `MessageEvent.source`, valida origen y ahora falla cerrado sin un target HTTPS permitido; falta comprobarlo en Wix Preview/Runtime. Issue [#164](https://github.com/nachoortegazgz/marianmadridz/issues/164).
- [ ] **QA del área de cliente:** Mis reservas, Mis pedidos, ownership por `memberId`, reservas duales, cancelar y reprogramar. Issue [#188](https://github.com/nachoortegazgz/marianmadridz/issues/188).
- [ ] **Corregir emisión concurrente/idempotente del token de display anónimo.** Issue [#159](https://github.com/nachoortegazgz/marianmadridz/issues/159).

## P0 — Fiscal y conciliación financiera

- [ ] **Cerrar #209:** formalizar la modalidad SIF propia con Velo/Veri*Factu solicitada por el propietario; implementar y validar QR/URL/`ValidarQR`, clasificación de facturas y trazabilidad conforme a fuentes oficiales. No declarar SIF acreditado por documentación o tests offline. Issue [#209](https://github.com/nachoortegazgz/marianmadridz/issues/209).
- [ ] **Reconciliar MapaStaff y DatosFiscales** antes de operaciones fiscales productivas; no inventar datos del emisor. Issue [#415](https://github.com/nachoortegazgz/marianmadridz/issues/415).
- [ ] **Resolver las compensaciones fiscales pendientes y la caja singleton abierta** mediante conciliación financiera trazable, sin fabricar movimientos ni asientos. Issue [#416](https://github.com/nachoortegazgz/marianmadridz/issues/416).
- [ ] Corregir el manejo de errores de secreto en `events.js::_getEmisorFiscal`: un fallo no debe terminar en NIF vacío.
- [ ] Verificar el IVA realmente aplicado por el checkout/catálogo; separar justificante de pago, proforma y recibo de factura simplificada/ticket-factura; cerrar los hallazgos de `tipoFactura` y poblaciones distintas en resumen/detalle.
- [ ] Validar el mapping entre hash interno y huella/hash AEAT contra especificación oficial; mantenerlos diferenciados si sus contratos no son equivalentes.
- [ ] Persistir snapshot exacto antes de envíos mensuales/trimestrales a gestoría. Issue [#223](https://github.com/nachoortegazgz/marianmadridz/issues/223).

## P1 — Laboral, contabilidad, privacidad y Capa 3

- [ ] **Permisos de ledgers:** probar que CMS_EDITOR no inserta/modifica registros restringidos y que el writer backend autorizado sí puede operar; resolver discrepancias de permisos documentadas. Issue [#261](https://github.com/nachoortegazgz/marianmadridz/issues/261).
- [ ] Confirmar cobertura de identidad/roles de personal frente a Wix Staff Members y documentar procedimiento de inspección laboral (exportación, formato y conservación).
- [ ] Reconciliar el contrato `sourceType` de `TransaccionesTPV` entre esquema, writers, readers y validadores antes de ampliarlo.
- [ ] Validar cuentas y nomenclatura PGC con revisión profesional; probar exportación CSV/Excel real para gestoría (`;`, decimal `,`, UTF-8 BOM).
- [ ] Verificar pipeline Capa 3 contra tenant SharePoint aislado: permisos mínimos, carga, read-back, checksum y conciliación. Issue [#173](https://github.com/nachoortegazgz/marianmadridz/issues/173).
- [ ] Verificar consentimiento de cookies (rechazar/aceptar al mismo nivel y bloqueo previo de Analytics/Pixel), derechos de acceso/rectificación/supresión y textos legales/consumo, incluido desistimiento y sus excepciones aplicables.
- [ ] Confirmar si existe `ClientHealthAndConsent`; si no forma parte del producto, retirar esa referencia de documentación viva.

## P1 — TPV, alcance y calidad

- [x] **Decisión de plataforma (#791) registrada y cerrada:** mantener TPV propio; cobrar en datáfono externo; Wix Add Payments registra el importe ya recibido. Esto no implica cobro/captura por el terminal desde Wix ni cierra la capability `acceptPayment`, la matriz funcional o Runtime.
- [x] **TPV-31 — código + CI offline:** exportaciones activas conectadas a `tpvExport.web.js`, páginas keyset de 250 registros y widget recorriendo todas las páginas; se retiraron las rutas antiguas con lecturas de hasta 10.000. Pendiente validar límites/tiempos en Wix Preview/Runtime con volumen real.
- [ ] **TPV-34:** documentar y mitigar el límite de `event.origin` en el transporte Wix que no expone un origen autenticable; no afirmar validación estricta donde no existe.
- [ ] **TPV-38:** añadir prueba de comportamiento de auditoría para EFECTIVO/TARJETA/BIZUM y verificar medio persistido/error visible. El método real ya se toma del pago en código; falta esta evidencia.
- [ ] **`controlType`:** validar el tipo almacenado antes de `removeById`. Issue [#291](https://github.com/nachoortegazgz/marianmadridz/issues/291).
- [ ] Decidir e implementar la retirada del inventario personalizado en favor de Wix Stores, si se confirma que no aporta reglas propias. Issue [#237](https://github.com/nachoortegazgz/marianmadridz/issues/237).
- [ ] Investigar y resolver el escaneo de accesibilidad de las páginas Wix afectadas. Issue [#521](https://github.com/nachoortegazgz/marianmadridz/issues/521).
- [ ] Auditar y actualizar el backlog GitHub para que los puntos cerrados tengan evidencia/issue actualizada y los pendientes tengan issue trazable. Issue [#442](https://github.com/nachoortegazgz/marianmadridz/issues/442).

## Cierre

- [ ] Ejecutar suites offline y lint en el SHA candidato; conservar resultado vinculado al commit.
- [ ] Completar los gates Runtime aplicables con SHA, entorno, identidad/rol, fixture aislado, trazas, read-back y efectos externos registrados.
- [ ] No declarar **GO** hasta cerrar los P0, aprobar las excepciones no aplicables y obtener aceptación expresa del propietario.

**No reabrir como bugs offline ya corregidos:** liberación de `tpv_key_SALE` tras una venta pendiente persistida, método de pago tomado de la selección real y read-back TPV que marca divergencia entre Wix y CMS. Sus tareas restantes son aceptación Runtime y pruebas de comportamiento donde se indica.
