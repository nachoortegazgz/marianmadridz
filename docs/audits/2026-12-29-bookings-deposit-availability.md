# Auditoría de disponibilidad y fianzas de reservas — 2026-12-29

> **Estado histórico / supersedido (29-12-2026):** la regla anterior de fianza del 30 % ya no rige. La política vigente permite fianza fija opcional por servicio desde `ServiciosCatalogo.depositType/depositAmount`; ahora el importe previsto es 0 EUR, con pago presencial por defecto y online como alternativa. La configuración nativa de los servicios Wix se debe verificar mediante read-back actual antes de darla por válida. Véase [auditoría vigente](2026-12-29-bookings-zero-deposit-and-addon-limit.md).

## Baseline e integración

- Repositorio: `nachoortegazgz/marianmadridz`.
- HEAD de `main` al cierre del lote funcional: `a0d2abf29ead704c1621324ed20bf7a4dff6daf1`.
- PR #2104 fusionada mediante squash: [fix(bookings): show online deposit and salon balance](https://github.com/nachoortegazgz/marianmadridz/pull/2104).
- Cambios funcionales del PR: `#html1.txt`; contratos offline en `htmlComponents.source-contract.test.mjs`; fixture dual en hora local Madrid en `qa.dual-booking.writer.offline.test.mjs`.
- CI del head PR `c8c5142ae3e9d7b4dae1697d94c5cef6d53aeba0`: Backend offline quality gates run `52406034482` SUCCESS; Wix platform guards run `52406034471` SUCCESS.
- CI del SHA merge `a0d2abf29ead704c1621324ed20bf7a4dff6daf1`: Backend offline quality gates run `52406269809` SUCCESS; Wix platform guards run `52406269843` SUCCESS.
- Comparación GitHub: `main` coincide con el SHA merge; no hay commits posteriores en el corte de esta auditoría.

## 1. Disponibilidad y ventana de 15 días

### Código verificado

- `src/backend/internalConfig.js`: `SLOT_SEARCH.DIAS_LIMITE = 15`.
- `src/backend/reservas.web.js::_filterDaysByLimit`: devuelve desde mañana hasta hoy +15, ambos incluidos, usando `SDK_CONFIG.TZ` (`Europe/Madrid`).
- `_isPublicBookingDateAllowed` aplica el mismo rango a las consultas públicas de slots; las fechas fuera de ventana se rechazan con `DATE_OUT_OF_RANGE`.
- `_getAvailableDaysInternal` intersecta la ventana con el mes solicitado. Por eso el calendario es mensual y no una tira continua de 15 días: cuando la ventana cruza de mes, el usuario debe navegar al mes siguiente.
- La consulta real es `@wix/bookings` `availabilityTimeSlots.listAvailabilityTimeSlots`, no `availabilityCalendar.queryAvailability`.
- `_queryAvailableDaysFromSlots` solicita `timeSlotsPerDay: 1`: como máximo un slot por día para construir los marcadores del calendario. La consulta de 15 días no puede alcanzar el límite API de 1.000 resultados con esa configuración.
- `_listTimeSlotsV2` no recorre cursores de paginación. En las consultas diarias de slots, donde no se limita `timeSlotsPerDay`, existe un riesgo teórico de truncamiento si un día supera 1.000 resultados; no hay evidencia de que ocurra en este tenant.
- `DAYS_CACHE` usa TTL de 300.000 ms (5 minutos) y una clave por servicio, ubicación, conjunto de recursos, complementos y mes. Una variación de disponibilidad puede tardar hasta ese TTL en reflejarse.
- La ruta actual de slots duales calcula y valida las parejas F1/F2 en cada petición; no se observó uso de `DUAL_CACHE` en `_getCertifiedDualSlotsInternal`.

### Limitación dual identificada

`getAvailableDays` obtiene los días a partir de la disponibilidad de F1. Para un servicio dual, `getAvailableSlots`/ `_getCertifiedDualSlotsInternal` valida después la pareja F1 + gap + F2. Por tanto, un día puede aparecer marcado por disponibilidad F1 y devolver cero slots duales al seleccionarlo. No permite reservar una pareja inválida, pero sí genera falsos positivos visuales. Se deja como mejora separada porque filtrar los días exigiría consultas adicionales de F2 y medir su coste/rate-limit antes de implementarlo.

## 2. Fianzas y canales de pago

### Política verificada en código

`reservas.web.js::_mapServiceToDTO` habilita el canal online para servicios de precio estrictamente superior a 100 EUR solo cuando se cumplen todas estas condiciones:

- `rateType === FIXED`, moneda EUR y precio válido.
- `payment.options.deposit === true`, `online === true` e `inPerson === true`.
- No hay `pricingPlan` habilitado ni IDs de planes asociados.
- `fixed.deposit.value` es positivo y equivale exactamente al 30 % del precio, en céntimos.
- `fullUpfrontPaymentAllowed !== true`.

La exigencia de `inPerson` no se elimina: el saldo restante se liquida presencialmente. Para servicios de precio `<= 100 EUR`, el backend habilita presencial si Wix permite `inPerson`, no exige depósito y no hay pricing plan.

`_toPublicService` expone `onlineDepositAmountMinor` cuando el backend ha validado la fianza. La página Velo de calendario propaga el DTO al widget. El defecto corregido en PR #2104 era de presentación: `#html1.txt` mostraba el precio total, pero no separaba el anticipo online y el saldo restante.

`bookingSaga` pasa a Cart V2 el importe de depósito validado y el importe total del servicio + complementos. `bookingCore.createBookingCartCheckout` exige que el subtotal del carrito coincida con el importe esperado, que `payNow` coincida exactamente con la fianza, que `payLater` sea positivo y que total = `payNow + payLater`. En reserva dual el checkout corresponde a F1; F2 permanece interna y gratuita.

### Lectura real Wix Bookings V2 — solo lectura

La consulta devolvió 94 servicios; 7 tienen precio superior a 100 EUR. Los siete permiten reserva online y tienen `online=true`, `inPerson=true` y `fullUpfrontPaymentAllowed=false`, pero todos devuelven `deposit=false` y depósito nulo. Esta configuración nativa explica el bloqueo: para esos precios el backend no habilita ni online ni presencial mientras no exista una fianza válida.

| Servicio | Precio | 30 % esperado | deposit | pricingPlan |
|---|---:|---:|---|---|
| Pack Corte + Mechas (Balayage o Babylights) | 115,00 € | 34,50 € | false | false |
| Recogido Exclusivo Novias (Incluye Prueba) | 150,00 € | 45,00 € | false | false |
| Rescate Express para Cabello Dañado | 125,00 € | 37,50 € | false | false |
| Pack Transformación Total (Corte + Color + Tratamiento) | 185,00 € | 55,50 € | false | false |
| Terapia de Alisado Espejo Premium | 195,00 € | 58,50 € | false | false |
| Pack Novia Completo (Peinado + Maquillaje + Prueba) | 290,00 € | 87,00 € | false | true |
| Alisado Espejo Premium | 195,00 € | 58,50 € | false | false |

### Acción Wix Dashboard pendiente — no ejecutada

Wix confirma que los depósitos son importes fijos y que no existe configuración porcentual automática ([solicitud oficial de depósitos basados en porcentajes](https://support.wix.com/es/article/solicitud-de-wix-bookings-dep%C3%B3sitos-basados-en-porcentajes)). La política del 30 % se materializa introduciendo manualmente el importe fijo calculado por servicio; el código valida el valor devuelto en `payment.fixed.deposit.value`.

- En los seis servicios con `pricingPlan=false`, configurar un **importe fijo** en EUR equivalente al 30 % del precio de cada servicio y conservar pago online y saldo presencial. Wix Bookings no admite actualmente depósitos porcentuales automáticos; el importe calculado debe introducirse manualmente en el campo Depósito. Mantener `fullUpfrontPaymentAllowed=false`.
- Para Pack Novia Completo, `pricingPlan=true` lo excluye de la política actual incluso después de activar el depósito. El propietario debe decidir si deshabilita pricing plan para admitir la fianza o mantiene el servicio fuera del canal online actual.
- Tras cualquier cambio, consultar de nuevo Bookings V2 y comprobar `payment.options.deposit=true`, `online=true`, `inPerson=true`, ausencia de pricing plan y `fixed.deposit.value` igual al 30 % esperado. No se modificó ningún servicio ni configuración del tenant durante esta auditoría.

## 3. Cambio de interfaz integrado

PR #2104 modifica `#html1.txt` para mostrar, cuando el canal ONLINE está seleccionado y el backend entrega una fianza válida:

- Fianza online (importe exacto recibido en `onlineDepositAmountMinor`).
- Saldo pendiente en el salón (total del servicio + complementos menos la fianza).

La interfaz no recalcula el porcentaje ni autoriza el canal; backend y Cart V2 siguen siendo autoritativos. El contrato offline verifica el recorrido DTO → página Velo → widget y el desglose.

**Acción de Wix Editor pendiente:** el archivo `#html1.txt` del repositorio debe pegarse en el componente HTML `#html1` del Wix Editor clásico. El merge Git no sincroniza ni publica automáticamente el contenido del Editor.

El fixture de QA dual también se corrigió: antes generaba fechas UTC con `toISOString()` y las entregaba como si fueran hora local Madrid. Cerca de medianoche eso convertía una pareja válida en dos días Madrid distintos y provocaba falsos `F2_DIFFERENT_DAY`. Ahora genera fecha/hora local `Europe/Madrid` para el caso de prueba.

## 4. Aceptación y bloqueos

- CI offline y Wix platform guards: SUCCESS en SHA de PR y en SHA merge, con los run IDs indicados arriba.
- No ejecutado: Wix Preview/Runtime, montaje real de `#html1`, reserva E2E simple/dual, checkout de Bookings, pagos, escritura CMS, configuración Dashboard o publicación.
- La última evidencia Runtime documentada en el repositorio (2026-12-24) registró `SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND` e iframe ausente. No se ha reproducido en esta intervención; debe tratarse como último bloqueo conocido, no como estado revalidado.
- RELEASE de reservas permanece **NO-GO** hasta pegar/sincronizar el widget, verificar montaje Runtime, ejecutar matriz autenticada de disponibilidad y reservas y conciliar F1/F2. No se ejecutaron cobros ni efectos externos.
