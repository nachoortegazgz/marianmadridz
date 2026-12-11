# Fase 2 — Baseline Wix Bookings V2 y CitasF2

**Fecha:** 2026-12-05 (Europe/Madrid)  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**HEAD base inspeccionado:** `fc8be55d3d831889ebcf7dfb18d82afa83f0d44a`  
**Sitio:** Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`  
**Ejecución:** Wix Data API / Bookings Reader V2, solo lectura. No se escribieron reservas, CMS, pagos, pedidos ni automatizaciones.

## 1. Método y alcance

- Bookings Reader V2: consulta de reservas creadas desde `2026-11-01T00:00:00Z`, paginación de hasta 100.
- Wix Data API: lectura consistente de las 17 filas de `CitasF2`.
- Wix Data API: lectura completa de `ControlOperativo`, 119 filas en dos páginas (100 + 19).
- Comparación por `bookingId`, estado nativo, estado de proyección, tipo de reserva, pairToken, serviceId, resourceId, inicio/fin y traceId.
- No se infiere que una reserva nativa sin proyección sea defecto sin conocer su origen y canal.

Fuentes de API utilizadas:
- [Query Extended Bookings — Bookings Reader V2](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-reader-v2/query-extended-bookings)
- [Query Data Items — Wix Data](https://dev.wix.com/docs/api-reference/business-solutions/cms/data-items/query-data-items)

## 2. Snapshot de Bookings y CitasF2

| Indicador | Resultado |
|---|---:|
| Bookings nativos desde 1-11-2026 | 85 |
| Nativos CONFIRMED | 10 |
| Nativos CREATED | 2 |
| Nativos CANCELED | 73 |
| Nativos con doubleBooked=true | 0 |
| Proyecciones CitasF2 | 17 |
| CitasF2 CONFIRMED | 14 |
| CitasF2 PENDING | 3 |
| BookingIds CitasF2 encontrados en Bookings | 17/17 |

### Divergencias de estado

- Seis proyecciones CitasF2 permanecen CONFIRMED/PENDING mientras Bookings V2 indica CANCELED. Dos corresponden a bookings nativos PAID cuya proyección conserva `PENDING_LEDGER`; cuatro son cancelaciones no pagadas.
- Dos filas CitasF2 en PENDING corresponden a bookings nativos CREATED. Es una traducción de estado y no se clasifica como divergencia defectuosa.
- No se modificaron las proyecciones. Las dos cancelaciones pagadas deben continuar vinculadas a la recuperación financiera pendiente; no se infieren importes ni reembolsos.

### Reservas nativas sin proyección

- 68 bookings nativos de la ventana no tienen fila CitasF2: uno CONFIRMED y 67 CANCELED.
- El booking CONFIRMED sin proyección fue creado por un contexto con `wixUserId`; no presentaba `appId` ni `memberId`. El origen operativo exacto no se ha demostrado.
- Los 67 CANCELED sin proyección no se deben insertar masivamente en CitasF2. Primero hay que clasificar origen, canal y necesidad de proyección.

## 3. Integridad de parejas duales

Se identificaron cuatro parejas `DUAL_F1/DUAL_F2`:
- Tres parejas coinciden en Bookings y CitasF2, comparten resourceId y traceId y presentan un gap de 20 minutos.
- Una pareja tiene ambas reservas nativas CANCELED, pero ambas proyecciones siguen CONFIRMED; el gap almacenado es de 40 minutos.
- No se encontró doble reserva nativa en la consulta.

La coincidencia estructural de tres parejas no sustituye la prueba E2E de selección y confirmación desde la interfaz pública.

## 4. Evidencia de eventos de cancelación

`ControlOperativo`: 119 filas leídas, sin marcador `BOOKING_CANCELED`.

| EventType | Filas |
|---|---:|
| BOOKING_CREATED | 14 |
| BOOKING_CONFIRMED | 11 |
| BOOKING_RESCHEDULED | 2 |
| BOOKING_CANCELED | 0 |

El handler `src/backend/events.js::wixBookingsV2_onBookingCanceled` y sus pruebas offline están presentes en el repositorio. La lectura Runtime no demuestra que Wix haya entregado/procesado los eventos históricos. No reinyectar eventos ni alterar CitasF2 para simular una entrega.

### Contrato oficial Wix y limitación de Preview

- La documentación Velo vigente identifica `wixBookingsV2_onBookingCanceled(event)` como el handler de Bookings V2 y documenta `event.metadata.id` + `event.data.booking._id`. El repositorio exporta ese nombre y normaliza ese payload.
- El handler V1 `wixBookings_onBookingCanceled` está deprecated y su retirada estaba fijada para el 30-06-2026; no debe restaurarse.
- Wix documenta expresamente que los backend events no funcionan en Preview. Por tanto, la aceptación del evento de cancelación debe ejecutarse en el sitio publicado después de desplegar el código; Preview solo sirve para comprobar la interfaz/bridge.
- El nombre y la forma del handler en el repositorio coinciden con la documentación. La ausencia de marcadores no permite concluir que el nombre sea incorrecto; quedan por demostrar despliegue y entrega Runtime del evento.

Referencia oficial: [Velo — Bookings V2 onBookingCanceled](https://dev.wix.com/docs/velo/events-service-plugins/bookings/events/on-booking-canceled) · [Velo — Events introduction and deprecation notice](https://dev.wix.com/docs/velo/apis/wix-bookings-backend/events/introduction?apiView=SDK).

## 5. Estado de issues relacionadas

- [#211 — Campaña E2E Wix Bookings + Wix Payments](https://github.com/nachoortegazgz/marianmadridz/issues/211): abierta; mantiene la aceptación Runtime/browser pendiente.
- [#164 — Validación de MessageEvent.source en calendario](https://github.com/nachoortegazgz/marianmadridz/issues/164): abierta; exige validación en navegador real/Preview.
- [#523 — Reconciliar CitasF2 con cancelaciones nativas](https://github.com/nachoortegazgz/marianmadridz/issues/523): cerrada como implementación de código; su nota de cierre deja explícitamente la ejecución Runtime pendiente.

## 6. Corrección técnica preparada en esta rama

El calendario no estaba alineado con el contrato de transporte ya aplicado al TPV:
- El controlador del calendario habilitaba `allowOpaqueOrigin: true` sin declarar el transporte Wix HtmlComponent ni exigir nonce.
- El iframe `#html1` no generaba ni enviaba nonce de sesión.
- El contexto exitoso de calendario no devolvía el nonce del mensaje `MM_READY`.
- Las respuestas del bridge no propagaban de forma general el nonce de sesión.
- `parseUrlParams()` solo leía `location.url` cuando `location.query()` no contenía ni `serviceId` ni `slug`; un slug de Preview podía impedir leer el `serviceId` explícito de la URL.

La rama incorpora:
- transporte `wix-html-component` y `usePeerBridgeId`;
- `requireNonce` configurable en el bridge, activado para el calendario;
- nonce de 256 bits generado con `crypto.getRandomValues` en el iframe;
- comprobación de nonce, emisor y origen en mensajes entrantes;
- eco de nonce en contexto y respuestas;
- prueba offline de rechazo de solicitudes sin nonce y continuidad del nonce;
- `mergeLocationQuery()` combina `location.query()` con los parámetros explícitos de la URL, dando prioridad a `serviceId`, `slug`, `addOnIds` y `referral` de la URL; prueba regresiva para que el slug de Preview no oculte el identificador de servicio.

El cambio de resolución de parámetros corrige la precedencia de datos a nivel de código, pero no acredita todavía el comportamiento de navegación en Preview real. Este parche tampoco repara las seis proyecciones divergentes ni acredita el Runtime E2E.

### Verificación Capa 0 / GitHub Actions

Commit de código verificado: `5028fc64cc831e27ef8bfd2ab765c79a7a384033`. Los commits posteriores de esta rama solo actualizan documentación y no modifican el código probado.

- Backend offline quality gates: SUCCESS. Layer 1: 40 suites / 523 tests; Layer 2: 18 suites / 291 tests; suite completa: 118 suites / 1.060 tests, 0 fallos.
- Verificación SDK eCommerce cart, eCommerce transactions y TPV: SUCCESS.
- ESLint: SUCCESS.
- Gitleaks full-history scan: SUCCESS.
- Workflow `Wix TPV Runtime E2E`: SUCCESS únicamente en `TPV workflow static contract (no Wix credentials)`; los pasos Playwright autenticados se omitieron por ser un evento pull_request.

**No equivale a Runtime Preview/browser PASS.** La navegación autenticada y las reservas simples/duales siguen pendientes de ejecución en Wix.

## 7. Siguiente secuencia de aceptación de Fase 2

1. [x] Ejecutar CI offline de la rama y corregir la regresión de aserción detectada en el primer run.
2. [ ] Verificar el handshake en Preview y dominio público con sesión autenticada.
3. [ ] Ejecutar una reserva simple desde la interfaz; comprobar Bookings V2 y CitasF2.
4. [ ] Ejecutar una reserva dual con mismo profesional, gap configurado y dos fases; comprobar ambas filas y reservas nativas.
5. [ ] Probar cancelación y reprogramación simple/dual; comprobar eventos, estados y read-back.
6. [ ] Ejecutar replay/idempotencia y timeout incierto sin duplicar reservas.
7. [ ] Cerrar solo con evidencias Runtime correlacionadas por traceId y bookingId.

**Resultado de esta auditoría:** baseline de datos verificada en Wix Runtime, pero aceptación E2E de Fase 2 todavía no acreditada.
