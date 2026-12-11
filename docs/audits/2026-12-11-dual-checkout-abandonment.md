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
- Los callbacks SDK `abandonedCheckouts.onAbandonedCheckoutCreated/Recovered/Updated/Deleted` existen para apps; la documentación oficial indica que, al extender un sitio Wix, se debe usar Velo backend events y que el registro de callbacks SDK no está soportado para sitios.
- Velo documenta `wixEcom_onAbandonedCheckoutRecovered`, en Developer Preview, para la recuperación; los backend events solo se ejecutan en sitios publicados y no funcionan en Preview. No he encontrado un handler Velo `wixEcom_onAbandonedCheckoutCreated` en el catálogo oficial. Por tanto, en Wix Classic la detección de abandono debe apoyarse en `abandonedCheckouts.queryAbandonedCheckouts` SDK desde backend; no inventar un handler `onCreated`.

## Política de compensación pendiente

No cancelar F1/F2 únicamente porque Bookings muestre `CREATED`, `PENDING` o `NOT_PAID`. Tampoco cancelar inmediatamente al detectar `ABANDONED`: Wix permite recuperar el checkout y el estado puede pasar a `RECOVERED`.

Antes de automatizar cancelaciones, el propietario debe fijar el periodo de gracia desde la creación del abandono. El proceso deberá volver a consultar el estado actual inmediatamente antes de cancelar, verificar que no existe pedido/pago completado y comprobar la pareja completa por `pairToken`, F1 y F2. La cancelación debe ser idempotente, nativa en Bookings V2, sin notificación al cliente durante el periodo de QA y con read-back de ambas reservas y CMS.

## Verificación

- [Verificado en código] `cartId` se obtiene de Cart V2 y se añade a la metadata de F1 en esta rama.
- [Verificado en CI] Backend offline quality gates SUCCESS (run `48784409607`): Layer 1, Layer 2, suite offline completa, tres verificadores SDK y ESLint SUCCESS. `npm audit` y su carga de informe quedaron SKIPPED.
- [Verificado en Runtime read-only] Query Abandoned Checkouts devolvió 1 checkout `ABANDONED`. El `Get Abandoned Checkout` read-only mostró que sus dos líneas pertenecen a Wix Stores (`appId=215238eb-22a5-4c36-9e7b-e7c08025e04e`), no a Wix Bookings (`appId=13d21c63-b5ec-5912-8397-c3a5ddb27a97`); no es un checkout de reserva dual. No se solicitaron ni devolvieron datos del comprador.
- [Verificado en Runtime read-only] `CitasF2`: 17 registros, 0 con `meta.cartId` y 11 con `pairToken`. Las proyecciones históricas no permiten correlacionar por carrito; la persistencia añadida en esta rama habilita la correlación futura. No se atribuye el checkout de Stores a una reserva.
- [Verificado en Runtime read-only] CMS F1: `phase1Duration=30`, `exposureDuration=30`, `phase2Duration=40`, `totalDuration=100`, visible, `allowCombine=true`, online/in-person payment true. CMS F2: duración 40, `clientHidden=true`, online/in-person payment false.
- [Verificado en Runtime read-only] Bookings V2 F1: 30 min, visible, online booking enabled, precio fijo 42 EUR, revisión 25. F2: 40 min, hidden, online booking disabled, `NO_FEE`, revisión 18. El 12-12-2026 F1 08:30–09:00 y F2 09:30–10:10 comparten los mismos tres recursos y mantienen el gap exacto de 30 min. F2 no es reservable online.
- [Verificado en Wix] `GetSiteContext` informa estado Draft. No se acredita que el HEAD GitHub esté sincronizado/desplegado en Wix.
- [No comprobado] Ejecución del handler SDK en Runtime, browser/TPV autenticado y compensación automática de abandono.
- No se ejecutan reservas, pagos, crons ni automatizaciones en esta intervención.