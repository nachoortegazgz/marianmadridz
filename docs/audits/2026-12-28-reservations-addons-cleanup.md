# Auditoría de reservas online y complementos nativos — 2026-12-28

## Alcance y baseline
- Repositorio: `nachoortegazgz/marianmadridz`.
- Baseline inicial del análisis: `a4d4e79ae3bd20e85ade521960a6bdd40294b680`.
- Reconciliación inicial con main: `e9074bd07c64ec20484d2efe9c440bdf4e745483` (incluye el fencing de transacciones de PR #1933).
- Integración final: PR #1949, merge commit `736774f5d7302baed56fd77ed04f5b76855e7059`.
- Rama integrada: `fix/bookings-addons-qa-cleanup-20261228-v8`.
- Alcance: capa de reservas online, selección de complementos Wix Bookings V2 y eliminación de un probe de concurrencia exclusivo de QA.
- Sin publicación Wix, cambios de catálogo, pagos reales, notificaciones ni remisiones fiscales.

## Hallazgos confirmados
1. El catálogo publicado consultado devolvió 94 servicios. En todos los servicios consultados, `addOnGroups` y `addOnDetails` estaban vacíos. Por tanto, actualmente el cliente no tiene complementos nativos configurados que pueda seleccionar. No se debe fabricar contenido comercial para ocultar esta ausencia.
2. El código leía los complementos como una lista plana de `addOnDetails`, perdiendo grupo, prompt, límite por grupo, cantidad y duración.
3. La selección se limitaba artificialmente a cinco opciones globales, sin reflejar el contrato de Wix (hasta 3 grupos por servicio y 7 opciones por grupo).
4. El payload Writer V2 construido por el helper usaba `{ addOnId }`; la forma nativa de `BookedAddOn` requiere `id` y `groupId`, y admite `quantity` para add-ons de cantidad.
5. El precio auxiliar sumaba cada complemento una vez, sin aplicar quantity en los add-ons de cantidad.
6. El resolver de disponibilidad descartaba IDs ajenos al catálogo silenciosamente. Esto podía mostrar disponibilidad del servicio base aunque la selección enviada fuese inválida.
7. Se identificó un endpoint `webhookClaimConcurrencyProbe` de uso exclusivo QA, su test offline y su harness Runtime; no forma parte del flujo productivo de reservas.

## Correcciones en la rama
- Adaptador de catálogo basado en `services.listAddOnGroupsByServiceId`, con validación de estructura, moneda, grupos y opciones.
- DTO de complemento enriquecido con `groupId`, nombre/prompt de grupo, límite, precio, moneda, `durationInMinutes` o `maxQuantity` (exclusivos), con límites de Wix validados.
- Widget agrupado por grupo, con prompt, límite de selección y selector de cantidad cuando corresponde.
- Transporte de `addOnSelections` (addOnId + groupId + quantity opcional) en disponibilidad y reserva; la lista de IDs se conserva para el parámetro nativo de disponibilidad.
- Validación fail-closed en Velo, disponibilidad y Saga: catálogo, pertenencia al grupo, cantidad, límite por grupo y límite técnico global.
- Writer V2 normalizado a `{ id, groupId, quantity? }`.
- Cálculo de importe según el modelo Wix: precio unitario × cantidad; los add-ons de duración se cobran una vez y amplían la duración de la reserva.
- Se expone únicamente `chargeUnit=ONCE`; las opciones `PER_HOUR` y `PER_DAY` se omiten y registran hasta que exista un contrato de cálculo compatible con la duración real.
- Límite global del cliente alineado a 21, sin truncado a cinco.
- El resumen de reserva muestra grupo, cantidad y precio calculado.
- Retirados el endpoint `webhookClaimConcurrencyProbe`, su test offline y su harness Runtime, exclusivos de QA. Se conserva el marcador explícito `PRUEBA`, porque clasifica datos de ensayo y no impide la reserva.

## Límites y aceptación pendiente
- No hay grupos nativos configurados en el catálogo Wix publicado; por ello no es posible demostrar la selección real de complementos en Runtime con los datos actuales.
- Debe verificarse en Preview/Test Site, con un servicio autorizado que tenga Add-On Groups reales: selección, límite de grupo, cantidad, duración adicional, F1.end y desplazamiento F2, importe del carrito, payNow/payLater y lectura posterior de la reserva.
- El efecto de los complementos sobre el depósito online no se declara probado; la validación del checkout existente debe confirmarse con un grupo real y una reserva de prueba controlada. Wix modela los complementos como opciones de cantidad o duración. El MVP no expone `PER_HOUR` ni `PER_DAY` para evitar asumir tarifas o prorrateos no implementados.
- CI pre-merge sobre `4bce138f8a2f70652202c0e1bf6398f04dc7f817`: Layer 1 825/0, Layer 2 414/0, suite consolidada 197 suites / 1.660 PASS / 0 FAIL; Documentation quality y Wix platform guards SUCCESS.
- CI post-merge sobre `736774f5d7302baed56fd77ed04f5b76855e7059`: Backend quality gates, Documentation quality y Wix platform guards SUCCESS.
- PR #1950 integra `RES-DUAL-04D` y la comprobación F1/F2 con add-on de duración. CI pre-merge: Layer 1 826/0, Layer 2 414/0, suite consolidada 197 suites / 1.661 PASS / 0 FAIL. CI post-merge sobre `5823816a08a0209d3e74afd9e636be41b0968037`: Backend quality gates, Documentation quality y Wix platform guards SUCCESS.
- Se conserva `_toPublicError` en la rama de configuración de `reservas.web`; el contrato `publicErrors.contract.test.mjs` pasó en el SHA final.
- La PR de seguimiento añade un contrato F1/F2 para verificar que un add-on de duración desplaza F2 a F1.end + exposición. E2E Runtime y read-back siguen pendientes.
- No se cambia configuración comercial ni se crea ningún grupo/add-on sin definición y aprobación del propietario.

## Invariantes preservados
- F1 visible, reservable y pagada; F2 auxiliar backend, mismo recurso e inicio F1.end + exposiciónDuracion.
- F2 no se ofrece como servicio seleccionable al cliente.
- No se modifican pagos reales, notificaciones, jobs, writers externos, AEAT ni Veri*Factu.
- No se eliminan los marcadores PRUEBA ni los tests offline que ejercitan el código productivo; se retira únicamente el endpoint/harness de concurrencia QA aislado.


## Hallazgo adicional — pérdida del DTO público de complementos (2026-12-28)

- La lectura estática de `_toPublicService` encontró que el allowlist de `addOnOptions` eliminaba `groupId`, nombre/prompt del grupo, límite de selección, `chargeUnit`, `durationInMinutes` y `maxQuantity`.
- El widget `#html1` exige `groupId` para aceptar una opción y construir el grupo visual. Por tanto, aunque Wix devolviera grupos nativos, el DTO público los dejaba inutilizables y el widget terminaba sin opciones visibles. La prueba anterior `RES-DTO-01` solo comprobaba el DTO reducido y no detectaba la pérdida del contrato.
- La corrección quedó integrada en PR #1971 (squash merge `18b150a51ccb7cd81e2ddecda9147bfe42d559ec`). `_toPublicService` conserva únicamente los campos públicos necesarios, valida GUIDs, precio, moneda, unidad `ONCE`, límites y el modelo excluyente duración/cantidad; descarta opciones sin grupo o con `serviceSetupMismatch`.
- Se añaden regresiones para opciones por cantidad y duración y para la integración del widget. El resumen y el cálculo de importe siguen fail-closed con `ONCE`; no se implementa un prorrateo no acreditado para `PER_HOUR/PER_DAY`.
- Lectura Wix REST V2 del catálogo publicado: 94 servicios, 94 en total; 0 con referencias `addOnGroups` y 0 con `addOnDetails`. Por ello, incluso corregido el DTO, hoy no hay grupos nativos configurados que mostrar. No se crearon add-ons ni se modificó el catálogo.
- CI pre-merge y post-merge SUCCESS sobre el SHA final: Layer 1, 62 suites / 828 PASS / 0 FAIL; Layer 2, 43 suites / 419 PASS / 0 FAIL; suite consolidada, 198 suites / 1.676 PASS / 0 FAIL; SDK checks y ESLint SUCCESS; npm audit SUCCESS. Documentation quality y Wix platform guards SUCCESS. Run post-merge: `https://github.com/nachoortegazgz/marianmadridz/actions/runs/52284907939`.
- Pendiente: lectura posterior del DTO en Wix Runtime y prueba visual con un grupo real autorizado. El catálogo no tiene grupos, por lo que esa prueba requiere que el propietario configure opciones comerciales reales. El checkout Bookings de prueba sigue bloqueado por la limitación oficial documentada en #1212; la CI offline no acredita checkout, pago, persistencia ni read-back.

