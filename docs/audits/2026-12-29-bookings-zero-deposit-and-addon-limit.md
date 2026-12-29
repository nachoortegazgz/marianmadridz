# Auditoría: pagos sin fianza y límite de complementos — 2026-12-29

## Decisión funcional

- Los servicios de pago fijo ofrecen el importe íntegro online o presencial.
- La fianza es 0 EUR: `payment.options.deposit=false`.
- El calendario selecciona pago presencial por defecto; el cliente puede elegir online.
- Máximo tres complementos distintos seleccionados por servicio y reserva. La cantidad de unidades de un complemento no cuenta como selecciones adicionales.
- El límite de disponibilidad se mantiene en 15 días naturales desde mañana, en `Europe/Madrid`; el calendario sigue siendo mensual.
- Los servicios F2 ocultos no se hacen reservables ni se modifican por esta política.

## Wix Bookings: configuración real

Baseline consultada: 29-12-2026. Site ID: `188bed94-177c-4bc9-a9f0-35080d874f3e`.

Lectura inicial de Wix Bookings V2:
- 94 servicios en total.
- 70 servicios visibles, online-bookable y de precio FIXED/VARIED.
- Los 70 no ofrecían ambos canales; siete tenían depósito activo.
- 24 servicios ocultos, incluidos F2 auxiliares, excluidos de la actualización.

Se ejecutó `Bulk Update Services` sobre los 70 servicios visibles de precio FIXED/VARIED, con revisión individual y máscara limitada a:
- `payment.options.online=true`
- `payment.options.inPerson=true`
- `payment.options.deposit=false`

Resultado de la API:
- 70 éxitos.
- 0 fallos.
- Lectura posterior de los 94 servicios: 70/70 servicios visibles de pago fijo ofrecen ambos canales; 0 servicios mantienen depósito activo; 0 discrepancias de canales.
- Precios, grupos de complementos, planes y demás propiedades no se modificaron.
- No se creó ninguna reserva, checkout ni pago real.

## Código propuesto en esta PR

- `src/backend/reservas.web.js`: elimina el gate de depósito exacto del 30 % y expone ambos canales según las opciones nativas de Wix. El DTO ya no expone importe de depósito.
- `src/backend/booking/bookingSaga.js` y `bookingCore.js`: eliminan la exigencia de depósito, no envían `depositSelected` y exigen que Cart V2 cobre el total calculado íntegro (`payLater=0`).
- `#html1.txt`: pago presencial por defecto y límite de tres selecciones en la interfaz.
- `src/pages/Calendario de reservas 2.q39h6.js`: validación server-side de máximo tres complementos.
- `src/public/mmUtils.js` y `src/backend/internalConfig.js`: configuración común de máximo tres.
- `src/backend/tests/reservas.web.test.mjs`: pruebas de canales sin fianza y límite configurado.

## Calendario y disponibilidad

El código intersecta el mes solicitado con la ventana de mañana a hoy +15 días. Se detectó que la clave de DAYS_CACHE incluía el mes, pero no los límites exactos de la ventana móvil; podía reutilizar una caché calculada para otro intervalo del mismo mes. La clave ahora incluye `fromLocal` y `toLocal`, y la prueba `RES-DAYS-02` fija el reloj en 29-12-2026: devuelve 2 y 13 de enero y excluye el 14, consultando exactamente del 1 al 13 de enero.

Una consulta real read-only a Wix Bookings V2 para el servicio Corte Clásico, del 30-12-2026 al 13-01-2027, devolvió 11 días con slots, incluidos días de enero. Esto confirma que Wix puede ofrecer disponibilidad en enero; no equivale a Runtime E2E del widget ni demuestra qué servicio concreto originó el incidente. Se conserva el calendario mensual y el límite de 15 días.

## Estado de validación

- Lectura y escritura de configuración Wix: completadas con read-back de 94 servicios.
- Tests offline: pendientes de ejecución por CI de la PR.
- CI: pendiente.
- Runtime Wix autenticado, prueba E2E y publicación: no ejecutados.
- No se ha publicado código ni modificado el sitio publicado mediante despliegue.

