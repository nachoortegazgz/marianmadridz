# Reserva dual: trazabilidad de checkout abandonado

**Fecha de decisión:** 2026-12-13  
**Política aprobada:** ventana de retención de 10 minutos desde el inicio del checkout.  
**Estado:** política funcional fijada; compensación automática aún no implementada ni validada en Runtime.

## Diagnóstico verificado en código

- `src/backend/booking/bookingSaga.js` crea F1 y F2 como dos reservas nativas independientes. Para canal `ONLINE`, crea un Cart V2 que contiene exclusivamente F1.
- `src/backend/booking/bookingCore.js:createBookingCartCheckout()` devuelve el `cartId` exacto de Cart V2.
- La saga persiste el `cartId` en la metadata de la proyección F1 de `CitasF2`; F2 se relaciona mediante `pairToken` y `linkedF1BookingId`.
- `reconcileInconsistentDualPairs()` procesa flags de inconsistencia y no constituye un reconciliador de abandono ordinario.
- No se ha verificado un mecanismo completo que libere ambas reservas cuando el checkout no se paga.

## Política aprobada: 10 minutos

El periodo empieza cuando el backend crea el checkout Cart V2 y entrega al cliente el acceso al checkout. No empieza cuando Wix termina clasificándolo como `ABANDONED`, porque ese estado puede aparecer después y no representa el momento en que comenzó la retención.

Contrato requerido para F1:

- Persistir `cartId` y `checkoutStartedAt` (timestamp UTC generado por backend al crear Cart V2).
- F2 no recibe un segundo carrito ni genera otro checkout; se vincula a F1 por `pairToken`.
- F1 y F2 permanecen bloqueadas durante 10 minutos completos desde `checkoutStartedAt`.
- Al superar los 10 minutos, el reconciliador debe consultar de nuevo el estado actual del checkout/carrito y del pedido/pago antes de tomar cualquier decisión.
- Si el checkout está recuperado, existe un pedido pagado, el pago está en curso/resultado incierto o no se puede verificar el estado, conservar las dos reservas y reintentar la reconciliación; nunca liberar por incertidumbre.
- Solo si se verifica que no hay pedido/pago completado ni recuperación y que el checkout sigue abandonado/no recuperado, cancelar F1 y F2 nativamente, de forma coordinada e idempotente.
- Verificar por lectura posterior que ambas reservas nativas están canceladas y que ambas proyecciones CMS reflejan el estado correcto. Si solo una fase se cancela o la lectura falla, marcar `REPAIR_REQUIRED`, alertar y no declarar liberado el hueco.
- Una llegada tardía de pago o recuperación debe bloquear la cancelación si se detecta antes de ejecutar el cambio nativo. Si el pago se confirma después de una cancelación ya completada, escalar a recuperación operativa; no recrear reservas automáticamente sin revalidar disponibilidad.
- El estado comercial de pago de la venta dual no debe confundirse con el estado de pago nativo de F2: F1 contiene el importe completo; F2 es técnica y `NO_FEE`, sin segundo cargo.

## Contrato oficial Wix SDK

- [Abandoned Checkouts API](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/purchase-flow/checkout/abandoned-checkout/introduction?apiView=SDK): Wix genera una entidad de checkout abandonado cuando el cliente inicia checkout y no completa la compra; la entidad incluye referencia al carrito/checkout.
- [Query Abandoned Checkouts](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/purchase-flow/checkout/abandoned-checkout/query-abandoned-checkouts?apiView=SDK): SDK `@wix/ecom`, namespace `abandonedCheckouts`; permite consultar por estado y paginar.
- [Get Abandoned Checkout](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/purchase-flow/checkout/abandoned-checkout/get-abandoned-checkout?apiView=SDK): la entidad expone `cartId` y estado `ABANDONED` / `RECOVERED`.
- Los callbacks SDK `abandonedCheckouts.onAbandonedCheckoutCreated/Recovered/Updated/Deleted` existen para apps; la documentación oficial indica que, al extender un sitio Wix, se debe usar Velo backend events y que el registro de callbacks SDK no está soportado para sitios.
- Velo documenta `wixEcom_onAbandonedCheckoutRecovered`, en Developer Preview, para la recuperación; los backend events solo se ejecutan en sitios publicados y no funcionan en Preview. No se debe inventar un handler Velo `wixEcom_onAbandonedCheckoutCreated`. La detección debe apoyarse en las capacidades SDK efectivamente disponibles en el sitio Wix Classic.

## Implementación pendiente

1. Confirmar el contrato real de `abandonedCheckouts.queryAbandonedCheckouts` y cómo obtener el estado más reciente por `cartId` en la versión SDK instalada; no asumir que el objeto Abandoned Checkout existe exactamente al crear Cart V2.
2. Persistir `checkoutStartedAt` en F1 antes de devolver el checkout al cliente, con escritura idempotente y zona UTC.
3. Añadir un job de reconciliación frecuente (objetivo: cada minuto; la precisión real depende del scheduler Wix) que seleccione parejas vencidas por `checkoutStartedAt + 10 min`.
4. Comprobar pedido/pago, estado de recuperación, pairToken y las dos reservas nativas inmediatamente antes de cancelar.
5. Cancelar F1 y F2 con control de concurrencia, idempotencia y compensación; confirmar por read-back las dos reservas y sus proyecciones CMS.
6. Si la consulta externa es ambigua, el pedido está en estado intermedio, la pareja está incompleta o falla una escritura/lectura, conservar el bloqueo y abrir reparación/alerta.
7. Añadir pruebas para: pago antes de 10 min, pago justo al vencer, checkout recuperado, abandono real, duplicado de job, webhook duplicado, respuesta Wix incierta, cancelación parcial y pago tardío.
8. No notificar al cliente ni ejecutar reservas/pagos reales durante QA; usar datos sintéticos y Preview/runtime seguro.

## Verificación y límites

- [Verificado en código] `cartId` se obtiene de Cart V2 y se añade a la metadata de F1 en la rama de corrección.
- [Verificado en Runtime read-only] Una consulta anterior devolvió un checkout `ABANDONED` cuyas líneas pertenecían a Wix Stores, no a Wix Bookings; no era un checkout de reserva dual. No se atribuye ese checkout a una reserva.
- [Verificado en Runtime read-only] Las configuraciones observadas de F1/F2 eran F1 con precio y F2 oculta `NO_FEE`; esto no demuestra por sí solo el comportamiento de la saga completa.
- [No comprobado] Ejecución del reconciliador propuesto en Runtime, expiración real, cancelación nativa coordinada y read-back.
- Esta decisión documenta la política; no declara implementada la liberación automática.
