# Auditoría: fianza fija opcional, complementos y disponibilidad de reservas — 2026-12-29

## Decisión funcional vigente

- Cada servicio puede definir una fianza fija en la colección CMS `ServiciosCatalogo`, campos `depositType` y `depositAmount`.
- Política actual: fianza 0 EUR en todos los servicios. Un servicio podrá tener fianza positiva en el futuro si su registro CMS indica `depositType=FIXED` y `depositAmount>0`.
- La fianza no es obligatoria para reservar presencialmente. Se ofrecen pago presencial y pago online cuando ambos estén habilitados por Wix Bookings.
- Pago presencial es la selección predeterminada en el calendario; el cliente puede elegir online.
- Sin fianza configurada, el checkout online cobra el total calculado, impuestos incluidos. Con fianza fija positiva, el checkout online cobra el importe fijo y deja el resto como saldo pendiente, siempre que la configuración nativa Wix coincida exactamente con CMS: moneda EUR, importe exacto, `deposit=true` y `fullUpfrontPaymentAllowed!==true`.
- Si CMS y Wix Bookings discrepan sobre una fianza positiva, el canal online se bloquea de forma segura; no se cobra un importe aproximado ni se ignora la discrepancia.
- Máximo tres complementos distintos por servicio y reserva. La cantidad de unidades de un complemento no cuenta como selecciones adicionales.
- El calendario sigue siendo mensual y muestra disponibilidad real dentro de la ventana móvil de 15 días naturales desde mañana, en `Europe/Madrid`.
- F2 sigue siendo una reserva auxiliar interna, no reservable por clientes. Nunca debe presentarse como una segunda cita del cliente.

## Fuente de datos y configuración Wix

La colección física vigente es `ServiciosCatalogo` (no se crea una colección paralela). `docs/ESQUEMA_CMS.md` declara `depositType:TEXT` y `depositAmount:NUMBER`.

**Read-back live ejecutado el 29-12-2026 (solo lectura):**

- Wix Bookings V2: 94 servicios nativos; 70 visibles y 24 ocultos.
- Los 70 visibles tienen `payment.options.online=true`, `inPerson=true` y `deposit=false`.
- Los 24 ocultos F2 son `NO_FEE`, con online=false e inPerson=true; no tienen depósito configurado.
- Resultado: 0/94 servicios nativos con depósito habilitado.
- CMS `ServiciosCatalogo`: 95 registros, todos con `depositAmount=0`. Tipos: FIXED=69, FREE=24 y vacío=2.
- Los dos `depositType` vacíos corresponden a Rayos V (servicio, amount=0) y Rayos V — Plan 5 sesiones (PRICING_PLAN, amount=0); ambos son compatibles con la regla de tipo vacío + importe cero.
- El registro CMS adicional sin `serviceId` es Rayos V — Plan 5 sesiones (`catalogEntryType=PRICING_PLAN`), no un servicio Bookings huérfano. Los 94 servicios nativos tienen correspondencia CMS.

La evidencia histórica de una operación bulk describe 70 actualizaciones y un read-back posterior; el read-back anterior queda ahora contrastado con esta nueva lectura independiente. La consulta se realizó con los endpoints oficiales `POST /_api/bookings/v2/services/query` y `POST /wix-data/v2/items/query`, sin mutaciones.

La lectura actual de contexto del sitio devuelve el estado **Draft**, Wix Editor clásico, Velo habilitado, zona horaria `Europe/Madrid`, moneda EUR y Wix Bookings + Wix Members Area instalados. No se ha publicado ni desplegado el sitio durante esta intervención.

## Código de la PR

- `src/backend/reservas.web.js`: valida el tipo e importe de fianza de CMS, permite cero, expone el importe fijo en céntimos solo cuando la configuración nativa Wix coincide y habilita los canales según la configuración nativa del servicio.
- `src/backend/booking/bookingSaga.js` y `bookingCore.js`: concilian el checkout Cart V2. Sin fianza, `payNow` debe coincidir con el total calculado (incluido IVA) y `payLater=0`. Con fianza fija, `payNow` debe coincidir con la fianza y `payLater` con el saldo. No se envía un campo `depositSelected` no documentado por Wix; Bookings toma la política de pago de la configuración nativa del servicio.
- `#html1.txt`: pago presencial por defecto, opción online y máximo tres complementos.
- `src/public/mmUtils.js` es la única fuente compartida de `BOOKINGS_ADDON_CONFIG.MAX_POR_RESERVA=3`; página y backend importan ese valor. `bookingUtils.js` conserva 3 como fallback defensivo y `#html1.txt` aplica el mismo tope en la interfaz; el backend sigue siendo la validación autoritativa.
- `src/backend/tests/reservas.web.test.mjs` y `booking.cart-v2.checkout.test.mjs`: cubren configuración de fianza y conciliación de importes.

## Calendario y disponibilidad

Se detectó que la caché de días podía reutilizar resultados de otra ventana móvil del mismo mes. La clave ahora incorpora los límites exactos `fromLocal` y `toLocal`, además del mes.

La prueba con reloj controlado al 29-12-2026 comprueba que la consulta de enero intersecta el mes con el horizonte de 15 días: muestra el 2 y el 13 de enero, excluye el 14 y solicita del 1 al 13 de enero. El calendario conserva su navegación mensual.

Para servicios duales, los marcadores de día se calculan con pares F1/F2 certificados: mismo recurso, inicio F2 igual a fin F1 más exposición, y disponibilidad real de ambas fases. Un día que solo tenga slot F1 no debe anunciarse como disponible para una reserva dual.

La auditoría anterior registró una consulta real read-only de Wix Bookings V2 para Corte Clásico, del 30-12-2026 al 13-01-2027, con 11 días con slots. Esa lectura demuestra disponibilidad nativa en enero para aquella consulta; no sustituye un E2E del widget.

## Confirmación y Mis reservas

- `#html2.txt` muestra únicamente nombre de servicio F1 y fecha/hora de inicio F1.
- El ticket y el archivo ICS de confirmación contienen únicamente F1.
- `getConfirmedBookingForDisplay` y la emisión de token rechazan registros `DUAL_F2`; aceptan `SIMPLE` y `DUAL_F1`.
- La proyección operativa conserva F2 internamente para agenda y recursos; no se elimina ni se mezcla con la cita comercial F1.

**Pendiente de verificación separada:** la ruta `/my-bookings` pertenece a Wix Members Area. El archivo `src/pages/Mis reservas.ecd7l.js` está vacío y el repositorio no contiene una implementación propia de la lista visual. No se afirma que la página nativa Members Area ya oculte F2. Hay que validar esa vista en Wix y, si presenta F2, sustituirla por una lista propia que consuma solo F1, sin alterar el writer operativo de F2.

## Read-back y ajuste de textos de complementos Wix

- Inventario previo: 94 servicios nativos y 68 grupos de complementos. Se detectaron 34 grupos con tres opciones y maxNumberOfAddOns=3, pero cuyo texto comercial decía «hasta 2».
- Se ejecutó Update Add On Group en los 34 grupos, modificando únicamente el prompt de «hasta 2» a «hasta 3». Se conservaron serviceId, groupId, addOnIds y maxNumberOfAddOns=3; no se alteraron precios, duración, recursos, visibilidad ni configuración de pagos.
- Read-back posterior: 94 servicios, 68 grupos; 53 grupos con al menos tres opciones y máximo tres; cero grupos con máximo superior a tres y cero textos que anuncien «hasta 2».
- El resto de los grupos conserva su límite nativo cuando ofrece menos de tres opciones. La validación global de interfaz/backend sigue siendo máximo tres selecciones distintas por reserva.

## Intento E2E autenticado — bloqueado antes de escribir

- Workflow temporal [52542193545](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52542193545), rama QA qa/booking-e2e-prueba-20261229, SHA 22c228c07672831be89445e7743604afbed3342e.
- La sesión privada de QA y el contrato del marcador se validaron. El runner intentó abrir /booking-calendar/balayage-signature-degradado-natural?rc=test-site; la ruta no fue accesible mientras GetSiteContext devolvía Wix Draft; el artefacto registró BOOKING_QA_PAGE_HTTP_ERROR pero no capturó el código HTTP exacto.
- Resultado del artefacto: bookingSubmissionAttempted=false, businessWritesInvoked=false, cleanupRequired=false. No se creó ni canceló reserva, no se modificó CMS y no se bloqueó disponibilidad. El marcador PRUEBA-20261229-AV6M9VZ fue generado para el intento, pero no se persistió.
- Backend offline quality gates de la rama: 1.738/1.738 tests PASS (853 Layer 1, 430 Layer 2, 202 suites), ESLint PASS. Esto no es Runtime E2E.
- PR temporal #2241 cerrada sin merge. Issue #2236 permanece abierta. Para continuar se necesita una URL de Editor Preview accesible con la sesión autenticada o un Test Site accesible; no se publicará el sitio para sortear el bloqueo.
- AEAT/Veri*Factu no se consultó ni modificó. No hubo pagos, checkouts ni notificaciones.

## Validación y límites

- Checks de plataforma y calidad documental: se consultan por SHA final de la PR.
- PR #2235 integrada por squash en `main@c7f1cb26` (head probado `e47622b1cc5be136e3c909874ea7a2256d46dbda`). CI de PR PASS: Layer 1 853/853, Layer 2 430/430, suite offline 1.738/1.738, ESLint PASS, Wix platform guards PASS y Documentation quality PASS. CI de push sobre el merge SHA `c7f1cb26` PASS: Backend offline quality gates run [52511670159](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52511670159), Wix platform guards run [52511670148](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52511670148), Documentation quality run [52511670155](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52511670155).
- Runtime E2E autenticado: intento ejecutado pero bloqueado por error de acceso en la ruta Test Site mientras Wix está Draft; el código HTTP exacto no quedó registrado; no se envió el formulario. E2E de reserva/checkout y Members Area siguen NOT RUN. No se ha publicado ni desplegado.
- No se inició ninguna reserva ni checkout; no hubo cobros ni notificaciones. El intento fallido quedó antes de cualquier escritura. AEAT/Veri*Factu permanece intacto.
- No se han modificado TPV, AEAT/Veri*Factu, automatizaciones, secretos, permisos ni publicación.
