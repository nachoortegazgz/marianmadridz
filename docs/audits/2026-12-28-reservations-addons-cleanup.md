# Auditoría de reservas online y complementos nativos — 2026-12-28

## Alcance y baseline
- Repositorio: `nachoortegazgz/marianmadridz`.
- Baseline de `main`: `e9074bd07c64ec20484d2efe9c440bdf4e745483`.
- Rama aislada: `fix/bookings-addons-cleanup-20261228-r3`.
- Alcance: capa de reservas online, selección de complementos Wix Bookings V2 y eliminación de un probe de concurrencia exclusivo de QA.
- Sin publicación Wix, cambios de catálogo, pagos reales, notificaciones ni remisiones fiscales.

## Hallazgos confirmados
1. El catálogo publicado consultado devolvió 94 servicios. En todos los servicios consultados, `addOnGroups` y `addOnDetails` estaban vacíos. Por tanto, actualmente el cliente no tiene complementos nativos configurados que pueda seleccionar. No se debe fabricar contenido comercial para ocultar esta ausencia.
2. El código leía los complementos como una lista plana de `addOnDetails`, perdiendo grupo, prompt, límite por grupo, cantidad y duración.
3. La selección se limitaba artificialmente a cinco opciones globales, sin reflejar el contrato de Wix (hasta 3 grupos por servicio y 7 opciones por grupo).
4. El payload Writer V2 construido por el helper usaba `{ addOnId }`; la forma nativa de `BookedAddOn` requiere `_id` y `groupId`, y admite `quantity` para add-ons de cantidad.
5. El precio auxiliar no aplicaba las unidades `ONCE`, `PER_HOUR` y `PER_DAY`; tampoco usaba el intervalo F1 extendido para las tarifas por tiempo.
6. El resolver de disponibilidad descartaba IDs ajenos al catálogo silenciosamente. Esto podía mostrar disponibilidad del servicio base aunque la selección enviada fuese inválida.
7. Se identificó un endpoint `webhookClaimConcurrencyProbe` de uso exclusivo QA, su test offline y su harness Runtime; no forma parte del flujo productivo de reservas.

## Correcciones en la rama
- Adaptador de catálogo basado en `services.listAddOnGroupsByServiceId`, con validación de estructura, moneda, grupos y opciones.
- DTO de complemento enriquecido con `groupId`, nombre/prompt de grupo, límite, precio, moneda, `chargeUnit`, `durationInMinutes` o `maxQuantity` (exclusivos), y `serviceSetupMismatch` filtrado.
- Widget agrupado por grupo, con prompt, límite de selección y selector de cantidad cuando corresponde.
- Transporte de `addOnSelections` (addOnId + groupId + quantity opcional) en disponibilidad y reserva; la lista de IDs se conserva para el parámetro nativo de disponibilidad.
- Validación fail-closed en Velo, disponibilidad y Saga: catálogo, pertenencia al grupo, cantidad, límite por grupo y límite técnico global.
- Writer V2 normalizado a `{ _id, groupId, quantity? }`, según el esquema oficial vigente.
- Cálculo de importe según el modelo Wix: `ONCE` = precio × cantidad; `PER_HOUR` = precio × horas × cantidad; `PER_DAY` = precio × días × cantidad. Para `PER_HOUR/PER_DAY` se usa el intervalo F1 real revalidado. Los add-ons de duración se cobran una vez y amplían la duración nativa de la reserva. También se incluyen en servicios duales: la consulta nativa de disponibilidad recibe `customerChoices.addOnIds`, Wix calcula la duración total y el algoritmo de pares deriva F2 desde el `localEndDate` devuelto para F1 más `exposureDuration`.
- Límite global del cliente alineado a 21, sin truncado a cinco.
- El resumen de reserva muestra grupo, cantidad, duración adicional, unidad de cobro y precio calculado.
- Retirada prevista del probe QA y sus pruebas/harness exclusivos. Se conserva el marcador explícito `PRUEBA`, porque clasifica datos de ensayo y no impide la reserva.

## Límites y aceptación pendiente
- No hay grupos nativos configurados en el catálogo Wix publicado; por ello no es posible demostrar la selección real de complementos en Runtime con los datos actuales.
- Debe verificarse en Preview/Test Site, con un servicio autorizado que tenga Add-On Groups reales: selección, límite de grupo, cantidad, duración adicional, F1 extendido y desplazamiento exacto F2 = F1.end + exposición, importe del carrito, payNow/payLater y lectura posterior de la reserva.
- El efecto de los complementos sobre el depósito online no se declara probado; la validación del checkout existente debe confirmarse con un grupo real y una reserva de prueba controlada.
- CI, E2E Runtime y read-back siguen pendientes hasta completar los checks del SHA final.
- No se cambia configuración comercial ni se crea ningún grupo/add-on sin definición y aprobación del propietario.

## Invariantes preservados
- F1 visible, reservable y pagada; F2 auxiliar backend, mismo recurso e inicio F1.end + exposiciónDuracion.
- F2 no se ofrece como servicio seleccionable al cliente.
- No se modifican pagos reales, notificaciones, jobs, writers externos, AEAT ni Veri*Factu.
- No se eliminan los marcadores PRUEBA ni los tests offline que ejercitan el código productivo; se retira únicamente el endpoint/harness de concurrencia QA aislado.


### Verificación de catálogo Wix (solo lectura, 2026-12-28)
- `Query Services`: HTTP 200; 94 servicios, `total=94`, offset 0, sin página siguiente.
- Servicios con `addOnGroups`: 0. Grupos devueltos: 0. Complementos devueltos: 0.
- Resultado funcional actual: ningún servicio publicado ofrece complementos porque el catálogo nativo Wix no tiene grupos configurados. El widget muestra el aviso de que el servicio no tiene complementos configurados.
- No se crearon ni modificaron grupos, complementos, precios o servicios. La prueba Runtime de selección real queda bloqueada hasta que el propietario configure al menos un grupo nativo en un servicio de prueba/aceptación.
