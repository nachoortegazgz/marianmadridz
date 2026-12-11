# Reserva dual: trazabilidad de checkout abandonado

**Fecha:** 2026-12-11  
**Estado:** enlace de carrito implementado en rama de corrección; compensación automática pendiente de política de expiración.

## Diagnóstico verificado en código

- `src/backend/booking/bookingSaga.js` crea F1 y F2 como dos reservas nativas independientes. Para canal `ONLINE`, crea un Cart V2 que contiene exclusivamente F1.
- `src/backend/booking/bookingCore.js:createBookingCartCheckout()` devuelve el `cartId` exacto de Cart V2.
- La saga ya propagaba el `cartId` en la respuesta al cliente, pero no lo persistía en la proyección F1 de `CitasF2`. Una consulta posterior de checkouts abandonados no podía enlazarlos inequívocamente con la pareja dual.
- `reconcileInconsistentDualPairs()` procesa flags de inconsistencia y no constituye un reconciliador de abandono ordinario.

## Corrección de esta rama

Persistir `cartId` en `CitasF2.meta` de F1 junto a `checkoutUrl`. La identidad del carrito es la clave de unión exacta con el objeto Abandoned Checkout de Wix; F2 sigue vinculada por `pairToken` y `linkedF1BookingId`. No se copia el carrito a F2 ni se crea un segundo checkout.

## Contrato oficial Wix SDK

- [Abandoned Checkouts API](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/purchase-flow/checkout/abandoned-checkout/introduction?apiView=SDK): Wix genera una entidad de checkout abandonado cuando el cliente inicia checkout y no completa la compra; la entidad incluye referencia al carrito/checkout.
- [Query Abandoned Checkouts](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/purchase-flow/checkout/abandoned-checkout/query-abandoned-checkouts?apiView=SDK): SDK `@wix/ecom`, namespace `abandonedCheckouts`; permite consultar por estado y paginar.
- [Get Abandoned Checkout](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/purchase-flow/checkout/abandoned-checkout/get-abandoned-checkout?apiView=SDK): la entidad expone `cartId` y estado `ABANDONED` / `RECOVERED`.
- [Abandoned Checkout Created](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/purchase-flow/checkout/abandoned-checkout/abandoned-checkout-created?apiView=SDK) y [Recovered](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/purchase-flow/checkout/abandoned-checkout/abandoned-checkout-recovered?apiView=SDK) son webhooks del módulo SDK. No se debe asumir que son equivalentes a los handlers Velo `wixEcom_*` existentes en el sitio clásico sin verificar el mecanismo de suscripción y despliegue.

## Política de compensación pendiente

No cancelar F1/F2 únicamente porque Bookings muestre `CREATED`, `PENDING` o `NOT_PAID`. Tampoco cancelar inmediatamente al detectar `ABANDONED`: Wix permite recuperar el checkout y el estado puede pasar a `RECOVERED`.

Antes de automatizar cancelaciones, el propietario debe fijar el periodo de gracia desde la creación del abandono. El proceso deberá volver a consultar el estado actual inmediatamente antes de cancelar, verificar que no existe pedido/pago completado y comprobar la pareja completa por `pairToken`, F1 y F2. La cancelación debe ser idempotente, nativa en Bookings V2, sin notificación al cliente durante el periodo de QA y con read-back de ambas reservas y CMS.

## Verificación

- [Verificado en código] `cartId` se obtiene de Cart V2 y se añade a la metadata de F1 en esta rama.
- [Verificado en CI] Backend offline quality gates SUCCESS (run `48784409607`): Layer 1, Layer 2, suite offline completa, tres verificadores SDK y ESLint SUCCESS. `npm audit` y su carga de informe quedaron SKIPPED.
- [Verificado en Runtime read-only] Query Abandoned Checkouts devolvió 1 checkout `ABANDONED`; su `cartId` no coincide con ningún `meta.cartId` en los 17 registros de `CitasF2` consultados. Sin PII devuelta.
- [Verificado en Runtime read-only] Bookings V2 F1/F2 conservan visibilidad, online booking, precio y `NO_FEE`; los slots de ambas fases comparten los mismos tres recursos. F1 08:30–09:00 y F2 09:30–10:10 mantienen el gap exacto de 30 min; F2 permanece no reservable online.
- [No comprobado] Despliegue del HEAD de GitHub en Wix, ejecución de los handlers SDK en Runtime y compensación de abandono.
- No se ejecutan reservas, pagos, crons ni automatizaciones en esta intervención.