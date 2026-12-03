# Auditoría Wix Runtime de solo lectura — 03-12-2026

**Sitio:** Marian Madrid Peluquería y Estética  
**Site ID:** `188bed94-177c-4bc9-a9f0-35080d874f3e`  
**Repositorio / SHA de código contrastado:** `main` / `34053155d35466bcc535d7d3ce08b436b8693381`  
**Editor:** Wix Editor clásico · Velo habilitado · EUR · Europe/Madrid  
**Estado de publicación Wix:** Published  
**Clasificación funcional del entorno:** QA único y oficial, conforme a `docs/archive/2026-11/qa/QA-ENVIRONMENT-SSOT.md` y a la directriz expresa del propietario. El sitio publicado no se clasifica como producción comercial. No se requiere un segundo sitio.  
**Site Data Usage (consistentRead, 03-12-2026):** 13 colecciones nativas; LIVE 268 elementos / 328.444 bytes; SANDBOX 0 elementos / 0 bytes. El almacén LIVE pertenece al sitio QA designado; no equivale a datos comerciales reales. El uso SANDBOX vacío no demuestra que el modo Sandbox esté desactivado ni que Preview escriba en LIVE.  
**Resultado:** baseline autenticado read-only. La clasificación QA deriva de la decisión del propietario; la separación técnica CMS LIVE/SANDBOX y los efectos externos de Wix Apps se evalúan por separado.

## 1. Alcance y límites

Se consultaron Wix CMS, Bookings Services V2, Bookings Reader V2, eCommerce Orders/Transactions y Automations mediante GET/Query autenticados. Las operaciones fueron exclusivamente de lectura.

No se ejecutaron:
- WebMethods propios ni cron jobs.
- Creación/cancelación/reprogramación de reservas.
- Creación/cancelación de pedidos, Add Payments, cobros o devoluciones.
- Writers CMS, movimientos de caja, cierres X/Z ni inventario.
- Envíos de correo/SMS, triggers de automatización o remisiones fiscales.

El sitio está Published, pero su clasificación funcional es QA único del proyecto por decisión expresa del propietario: no ha tenido actividad comercial real y los datos de trabajo son sintéticos. La consulta de CMS Management API se hizo sobre el almacén LIVE del propio sitio QA. En este informe, `LIVE` identifica el almacén Wix utilizado, no una operación comercial productiva.

La consulta oficial `Get Site Data Usage` con `consistentRead=true` devolvió HTTP 200: 13 colecciones nativas, `totalUsedLive={items:268,bytes:328444}` y `totalUsedSandbox={items:0,bytes:0}`. Esto acredita los contadores de uso en el momento de consulta, no la selección del data plane de una invocación Preview ni el estado del selector Sandbox. La SSOT del proyecto establece este siteId como QA único; no debe solicitarse un segundo sitio.

Límite independiente: Wix Apps y automatizaciones pueden producir efectos dentro del propio sitio QA y no heredan automáticamente el aislamiento de CMS Sandbox. Antes de ejecutar triggers o flujos nativos deben comprobarse sus destinatarios/acciones y la desconexión de pagos.

**No confundir con el Test Purchase Flow nativo de Wix:** `testMode` convierte determinados checkouts eCommerce en pedidos demo sin mover dinero, pero esos pedidos aún pueden reducir inventario, pasar por fulfillment, crear/actualizar contactos y enviar emails transaccionales; además, no admiten artículos Bookings. Por tanto, ese modo no equivale al QA integral del proyecto ni sirve como aislamiento de reservas/TPV.

## 2. CMS y permisos efectivos observados

El inventario devolvió **42 colecciones**.

En las diez colecciones operativas/financieras siguientes, el endpoint de permisos devolvió `itemInsert`, `itemUpdate` e `itemRemove` como `PRIVILEGED`, sin `specialPermissions`:

- `CajaActual`
- `CitasF2`
- `ControlOperativo`
- `MapaStaff`
- `MovimientosCaja`
- `HistoricoCierresZ`
- `LibroAsientosContablesDetalle`
- `RegistroIntegracion`
- `RegistrosHorariosStaff`
- `TransaccionesTPV`

La lectura también es `PRIVILEGED`, salvo `HistoricoCierresZ`, cuya lectura es `CMS_EDITOR`; sus operaciones de escritura siguen siendo `PRIVILEGED`.

**Actualización de #261:** la configuración leída ya no muestra permisos CMS_EDITOR de inserción/actualización/eliminación en estos ledgers. Esto corrige la premisa de configuración de la auditoría inicial, pero no cierra la aceptación: falta intentar la operación desde una identidad CMS_EDITOR real y confirmar que los writers backend autorizados siguen funcionando en el sitio QA designado, usando fixtures sintéticos y read-back.

No aparece una colección con ID `TpvSandboxIdentities` en el inventario actual. `FISCAL_LEDGER` es el `kind` de registros de compensación en `ControlOperativo`, no una colección CMS independiente.

## 3. Identidad de personal y Bookings Staff

`MapaStaff` contiene cinco registros; tres son de tipo `STAFF`. Los tres registros de personal tienen `memberId`, `staffMemberId` y `resourceId`. Los `staffMemberId` coinciden con los tres registros de Wix Bookings Staff y los `resourceId` coinciden con el identificador de su registro `MapaStaff`.

Roles CMS observados:
- Marian: `ADMIN ROL`; `identityStatus=VERIFICADO`.
- Alba y Andrea: `ESTILISTA ROL`; `identityStatus=N/A`.

La correspondencia estructural entre CMS y Bookings es correcta. No se ha autenticado una sesión individual de cada colaborador ni comparado el `subjectId` real de `auth.getTokenInfo()` con el `memberId` almacenado. Por tanto, la autorización efectiva para identidades Wix `USER` y `MEMBER` sigue **pendiente de Runtime por rol**.

**Modelo fiscal de MapaStaff (#415):** los cinco registros se distribuyen en `GESTORIA=1`, `TERCERO=1` y `STAFF=3`; no hay registros `CONFIG_SISTEMA` ni `CONFIG_SISTEMA_FISCAL`. El esquema actual contiene `taxId`, `legalName`, `address`, `contactAddress`, `phoneFiscal`, `emailFiscal`, `fiscalIdType`, `fiscalCountry`, `taxRegime` y `legalEntityType`, pero no define `nifEmisor`, `issuerLegalName`, `taxAddress` ni `fiscalAddress`. Se verificó presencia de `taxId` y `legalName` en los cinco registros, sin leer sus valores. Esto no acredita una configuración fiscal canónica del emisor.

## 4. Catálogo de servicios y fases duales

`ServiciosCatalogo` contiene 95 registros: 94 servicios y un plan de precios. Los 94 servicios están presentes en Wix Bookings.

Se verificaron los 24 servicios con `allowCombine=true`:
- Los 24 tienen una referencia `linkedPhases` existente en el catálogo.
- Los 24 servicios F2 enlazados existen en Wix Bookings.
- Los 24 F2 están ocultos en `ServiciosCatalogo` y en Wix Bookings.
- Los 24 servicios primarios existen en Wix Bookings.
- En los 24, `phase1Duration + phase2Duration + exposureDuration = totalDuration`.

Resultado de esta comprobación: **24/24 relaciones duales válidas; 0 referencias F2 ausentes; 0 discrepancias de visibilidad; 0 discrepancias de duración**.

Esto valida la configuración actual del catálogo, no la creación, cancelación, disponibilidad ni atomicidad de una reserva dual en Runtime.

## 5. CitasF2 frente a Bookings Reader V2

La lectura consistente devolvió **17 filas CitasF2 y 17 reservas nativas correlacionadas**. Los 17 pares mantienen correspondencia de `serviceId`.

| Estado CMS | Estado Bookings nativo | Registros |
|---|---|---:|
| CONFIRMED | CONFIRMED | 9 |
| PENDING | CREATED | 2 |
| CONFIRMED | CANCELED | 5 |
| PENDING | CANCELED | 1 |

Hay **seis divergencias de estado**: cinco proyecciones CONFIRMED y una PENDING frente a reservas nativas CANCELED. Dos de las seis son pagadas y cuatro no pagadas. Las dos filas PENDING/CREATED se mantienen separadas: no se clasifican como divergencia de cancelación.

Las dos reservas pagadas canceladas están vinculadas a los pedidos #10033 y #10032. Sus proyecciones CMS continúan:
- `bookingStatus=CONFIRMED`
- `paymentStatus=PENDING_LEDGER`
- `totalAmount=0`
- sin `cashMovementId`

La reserva nativa está CANCELED y el estado de pago nativo es PAID. El código de `reconcileMissingConfirmedBookingProjections` solo corrige el estado de proyección y añade trazabilidad; no resuelve el ledger ni debe interpretarse como recuperación financiera.

**Acción:** ejecutar la reconciliación únicamente después de acreditar el SHA desplegado y un entorno/dataset aislado. Las dos reservas pagadas requieren conciliación financiera independiente; no cancelar, reembolsar ni contabilizar automáticamente.

## 6. Compensaciones pendientes y correlación con Orders

Se mantienen **tres registros `COMPENSATION / FISCAL_LEDGER / PENDING_RECOVERY`**, todos con `attempts=0`. Se correlacionaron con dos pedidos nativos:

| Pedido | Wix Orders | Wix Transactions | Compensación |
|---|---|---|---|
| #10033 | APPROVED / FULLY_REFUNDED | Pago REFUNDED y reembolso registrado | Dos filas pendientes: pago y refund |
| #10032 | APPROVED / PAID | Pago APPROVED; sin refund | Una fila pendiente; composición mixta no soportada por el procesador automático |

Detalles relevantes:
- La fila de refund de #10033 conserva `phase=WAIT_FOR_ORIGINAL_ORDER_LEDGER`, `lastError=ORIGINAL_ORDER_LEDGER_MISSING` y no tiene `fiscalPayload`.
- La segunda fila de #10033 usa `recoveryProcessor=EVENT_LOG_ORDER` y `recoveryScope=BOOKINGS_ONLY`.
- La fila de #10032 usa `recoveryProcessor=MANUAL` y `recoveryScope=UNSUPPORTED_ORDER_COMPOSITION`.
- Los tres registros permanecen con cero intentos; no se ha ejecutado el procesador de compensaciones.

**Discrepancia crítica de medio de pago:** el `fiscalPayload.paymentMethod` de las dos recuperaciones de pago declara `WIX_PAYMENTS`; la lectura nativa de `regularPaymentDetails.paymentMethod` devuelve `Other Payment Method` para #10033 y `Cash` para #10032. No se debe reproducir automáticamente ese payload ni inferir el medio de pago. La fuente fiscal debe reconstruirse a partir de la operación original y documentación contable verificable.

**Discrepancia adicional de canal:** ambos pedidos devuelven `channelInfo.type=POS`, pero los dos payloads históricos de pago declaran `channelType=ONLINE` y no contienen `sourceChannelType`. El procesador `EVENT_LOG_ORDER` vigente exige `sourceChannelType=WEB`; por tanto, ese payload histórico no satisface el contrato de replay. El otro registro ya está marcado `MANUAL / UNSUPPORTED_ORDER_COMPOSITION`. El código actual de `events.js::_resolveVerifiedOrderChannel` enruta los pedidos no WEB a revisión manual antes de cualquier escritura fiscal. Esta protección no repara las filas históricas ni autoriza su replay.

No se han creado asientos, movimientos, facturas rectificativas ni nuevos refunds. #416 continúa **P0 / bloqueo**. No ejecutar `runPendingCompensationsJob` sobre el sitio Published.

## 7. Estado real de caja y ledgers TPV

| Colección | Registros | Resultado |
|---|---:|---|
| `CajaActual` | 0 | No existe singleton de caja |
| `MovimientosCaja` | 0 | No hay movimientos de caja persistidos |
| `HistoricoCierresZ` | 1 | `SIMULATED / Z_SIMULATED` |
| `LibroAsientosContablesDetalle` | 3 | Todos `SIMULATED_ONLY`: dos ventas simuladas y una devolución simulada |

No existe evidencia de apertura real, movimiento económico real, cierre Z real ni ledger contable productivo. Los registros simulados no sustituyen esos requisitos. No crear datos de negocio ni movimientos para cuadrar históricos. La clasificación QA del sitio procede de la SSOT del propietario; cualquier alta sintética debe seguir el contrato del writer TPV y su testRunId.

## 8. Automatizaciones Wix

La consulta devolvió 160 automatizaciones API-visibles: 8 ACTIVE y 152 INACTIVE. Se llamó a Get Automation para las ocho ACTIVE y todas confirmaron `origin=PREINSTALLED` y `status=ACTIVE`.

Las ocho son automatizaciones nativas/preinstaladas. La inspección individual de Get Automation confirmó estos triggers y acciones:

| Automatización | Trigger | Acción configurada |
|---|---|---|
| Notify customer when you save their card details | `wix_cashier-customers_card_saved` | `triggered-emails` |
| Send an email to proceed with a task | `agent_maker-custom_agent_notification` | `triggered-emails` |
| Aria Assistant send wix notification | `aria_assistant_need_to_send_a_notification` | `ping_platform-send_a_notification` |
| Send email confirmation to site members | `member_email_confirmation_required` | `triggered-emails` |
| Send subscription confirmation email | `subscription_confirmation_request` | `triggered-emails` |
| cms items limit warning email | `cms_items_limit_approaching` | `triggered-emails` |
| Get notified when a subscription is updated | `subscription_contract_updated_issued_to_merchant` | `triggered-emails` |
| Send site members a reset password email | `member_reset_password` | `triggered-emails` |

Siete de las ocho contienen acción de email transaccional; una genera notificación de plataforma. La API devolvió las claves de mapping de destinatario/contacto, pero esta auditoría no resolvió destinatarios finales ni inspeccionó el historial de ejecuciones. No se disparó ningún trigger. Antes de probar altas/login, tarjeta guardada, suscripciones o cambios CMS que puedan disparar alertas, revisar destinatarios y el comportamiento en Automations Builder. La clasificación QA del sitio no neutraliza estas automatizaciones.

**Actualización de #520:** el estado actual consultado es ocho preinstaladas ACTIVE; no se observó ninguna automatización APPLICATION activa en este inventario. Antes de E2E debe revisarse en Automations Builder el historial, destinatarios y efectos de cada trigger. No intentar desactivar automatizaciones bloqueadas por Wix ni provocar eventos reales para probarlas.

## 9. Calidad de la evidencia QA existente

`ControlOperativo` contiene 108 registros. La consulta de `TPV_TEST_RUN` devolvió 13:
- 9 OPEN
- 3 COMPLETED
- 1 READY

Solo uno contiene `testRunId`; ninguno contiene SHA de código, fixture identificable ni etiqueta de entorno/data plane. Por tanto, estos registros no acreditan una campaña E2E reproducible ni permiten atribuir el resultado a un SHA o Sandbox concretos.

No se encontró `TpvSandboxIdentities` entre las 42 colecciones consultadas. La existencia de registros QA en el almacén CMS LIVE del sitio designado no prueba el enrutamiento de Preview a CMS Sandbox. La SSOT clasifica el sitio completo como QA y todos los registros como sintéticos; esa clasificación no neutraliza por sí sola automatizaciones ni Wix Apps.

## 10. Actualización de los bloqueos del despliegue

| Issue | Estado tras esta lectura |
|---|---|
| #435 | QA único del proyecto confirmado por SSOT; no se necesita segundo sitio. Pendiente aceptación de escritores/Preview y trazabilidad de TPV_TEST_RUN; CMS usage actual LIVE 268 / SANDBOX 0 |
| #416 | P0: tres compensaciones sin intentos; dos pedidos con reservas canceladas y proyecciones sin ledger; discrepancia del medio de pago |
| #523 | Parcial: seis proyecciones CitasF2 no reflejan el estado CANCELED nativo; dos requieren conciliación financiera |
| #520 | Inventario actual: ocho ACTIVE, todas PREINSTALLED; revisar historial y efectos antes de E2E |
| #261 | Permisos de escritura de los diez ledgers consultados son PRIVILEGED; falta prueba efectiva con usuario CMS_EDITOR |
| #415 | MapaStaff enlaza estructuralmente con Bookings Staff; falta validar identidad de cada colaborador y aprobar modelo/datos fiscales |

El catálogo dual está correctamente correlacionado (24/24), pero esto no elimina los bloqueos de reserva Runtime, identidad, finanzas, TPV y fiscalidad.

## 11. Siguiente secuencia segura

1. Mantener el sitio Published en solo lectura para esta campaña. Obtener un entorno de QA independiente o evidencia oficial por operación de que CMS, Bookings, Orders y Payments escriben en un data plane aislado.
2. Confirmar SHA realmente publicado y sesión autenticada por cada rol; probar `USER` y `MEMBER` sin inferir permisos por nombre o UI.
3. En QA aislado, ejecutar primero el workflow read-only; después probar reconciliación de CitasF2 con read-back y sin tocar pagos.
6. Resolver #416 mediante reconstrucción del origen de cada transacción, método de pago y documento fuente. La fila #10032 requiere revisión manual por composición mixta; el refund #10033 requiere localizar el ledger original. No reintentar las tres filas históricas.
7. Solo después, probar el ciclo TPV completo y la concurrencia del lock, con `testRunId`, SHA, fixture, identidad, before/after y read-back.
8. Repetir la auditoría de permisos con evidencia de usuario y logs de ejecución.

## 12. Fuentes técnicas Wix consultadas

- [List Data Collections](https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/data-collections/list-data-collections)
- [Get Permissions](https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/data-permissions/get-permissions)
- [Query Data Items](https://dev.wix.com/docs/api-reference/business-solutions/cms/data-items/query-data-items)
- [Query Staff Members V2](https://dev.wix.com/docs/api-reference/business-solutions/bookings/staff-members/staff-members/query-staff-members-v-2)
- [Query Services V2](https://dev.wix.com/docs/api-reference/business-solutions/bookings/services/services-v2/query-services)
- [Query Extended Bookings V2](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-reader-v2/query-extended-bookings)
- [Get Order](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/get-order)
- [List Transactions For Single Order](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/order-transactions/list-transactions-for-single-order)
- [Query Automations](https://dev.wix.com/docs/api-reference/business-management/automations/automations/automations-v2/query-automations)
- [Get Automation](https://dev.wix.com/docs/api-reference/business-management/automations/automations/automations-v2/get-automation)
- [Get Site Data Usage](https://dev.wix.com/docs/api-reference/business-solutions/cms/operations/site-data-usage/get-site-data-usage)
- [Wix Test Orders / Test Purchase Flow](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/test-orders)

## Conclusión

**NO-GO comercial/operativo; QA continúa en el sitio actual.** El sitio es el QA único del proyecto por decisión del propietario, aunque Wix lo muestre Published. No se necesita un segundo sitio. El almacén CMS consultado es LIVE (268 elementos) y el Sandbox está vacío (0 elementos); por ello hay que distinguir el entorno QA funcional del data plane Wix utilizado.

Persisten seis proyecciones de reservas divergentes, tres compensaciones fiscales pendientes y una discrepancia entre el medio de pago fiscal almacenado y el medio nativo de Wix. `CajaActual` y `MovimientosCaja` están vacías. Antes de E2E nativo se deben verificar las automatizaciones y los efectos externos. La aceptación Runtime autenticada de los writers y el SHA realmente sincronizado con Wix siguen pendientes.

Esta auditoría no modificó Wix, CMS, reservas, pedidos, pagos, stock, automatizaciones, cierres, facturas ni issues de GitHub.

## Addendum — autorización de escrituras sintéticas QA (2026-12-03)

El propietario confirma expresamente que el inventario y las cantidades en caja son ficticios, creados para pruebas funcionales. El sitio actual es el QA único del proyecto y no registra actividad comercial real. La autorización comprende pruebas realistas con altas y modificaciones de agenda, escrituras/lecturas de colecciones CMS, movimientos de inventario, ventas y pagos simulados, devoluciones de prueba, conteos y cierres X/Z. Se permite persistencia en CMS LIVE del sitio QA; LIVE identifica el almacén técnico de Wix, no una actividad comercial real.

La auditoría descrita en este documento fue estrictamente read-only y no ejecutó writers. Esta directriz posterior modifica el alcance de las siguientes intervenciones, no los resultados históricos de aquella consulta.

### Condiciones técnicas de ejecución

- Usar los WebMethods y writers canónicos del proyecto. No escribir por CMS Management REST para evitar validaciones, permisos, locks, idempotencia o auditoría.
- Registrar SHA sincronizado, identidad/rol, `testRunId`, `traceId`, IDs de fixture y timestamps.
- Capturar estado inicial, ejecutar una operación por caso, hacer read-back de cada colección/entidad implicada y comparar el estado final.
- Probar reintentos, concurrencia, idempotencia y recuperación parcial con datos sintéticos.
- No borrar directamente ledgers append-only. La limpieza de fixtures debe realizarse mediante un procedimiento de reset controlado, verificable y limitado a datos identificados como sintéticos.

### Efectos que siguen excluidos

No realizar cargos bancarios reales, enviar emails/SMS a clientes, disparar automatizaciones con destinatarios no controlados, remitir información a AEAT, activar firma fiscal productiva ni hardware. Los pagos offline/manuales simulados sí están autorizados. Las ocho automatizaciones ACTIVE descritas en esta auditoría deben mantenerse fuera de los casos que puedan dispararlas hasta verificar su acción, destinatarios e historial.

### Interpretación del CMS

El snapshot `LIVE=268 elementos / 328.444 bytes; SANDBOX=0/0` describe el uso de los almacenes en el momento de la auditoría. No clasifica el sitio como producción ni invalida la autorización de QA. La selección de data plane de una invocación Preview se debe registrar como evidencia técnica, pero no es una condición genérica para bloquear pruebas en el sitio QA designado.