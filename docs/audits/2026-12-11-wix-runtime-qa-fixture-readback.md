# Wix Runtime — read-back de fixtures QA y configuración dual

**Fecha:** 2026-12-11 · **Ejecución:** lectura API Wix, sin mutaciones  
**Sitio:** Marian Madrid · `188bed94-177c-4bc9-a9f0-35080d874f3e`  
**Fixture run:** `MM-QA-RUN-20261211-01` · **Agenda:** 2026-12-12 · `Europe/Madrid`

## Alcance y fuentes

Consultas realizadas con la integración Wix sobre el sitio indicado:

- [Bookings Reader V2 — Query Extended Bookings](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-reader-v2/query-extended-bookings).
- [Bookings Services V2 — Get Service](https://dev.wix.com/docs/api-reference/business-solutions/bookings/services/services-v2/get-service).
- [Wix Data — Query Data Items](https://dev.wix.com/docs/api-reference/business-solutions/cms/data-items/query-data-items).

Todas las respuestas consultadas devolvieron HTTP 200. No se ejecutaron Create/Update/Delete, Bookings Writer, checkout, pagos, webhooks, automatizaciones, cron ni acciones TPV.

## Estado de las reservas nativas

| Fixture | Booking ID | Hora local | Estado | Pago | Demo |
|---|---|---:|---|---|---|
| DUAL_F1 | `f8d90487-7242-46ee-888b-366a80237200` | 08:30–09:00 | CONFIRMED | NOT_PAID | true |
| DUAL_F2 | `a1ceb727-a77d-42a4-a79a-c10e4139d221` | 09:30–10:10 | CONFIRMED | EXEMPT | true |
| SIMPLE | `bdf3d79e-c88b-4e09-95ac-773f4aa54ddc` | 10:30–11:00 | CONFIRMED | NOT_PAID | true |

Los tres identificadores externos conservan el prefijo `MM-QA-`. Las tres reservas se recuperaron individualmente mediante Bookings Reader V2. No se leyeron ni se reprodujeron datos de contacto.

## Configuración nativa de F1/F2

| Campo | F1 · Coloración Raíces Perfectas | F2 · F2-Coloración Raíces Perfectas |
|---|---|---|
| Service ID | `0f7da27a-402e-47ce-9ae1-42881656575d` | `7f9b42e0-53d9-4d45-a2c9-ee1ac219d833` |
| hidden | false | true |
| onlineBooking.enabled | true | false |
| schedule duration | 30 min | 40 min |
| payment.rateType | FIXED | NO_FEE |
| Precio | 42 EUR | Sin tarifa |
| payment.options.online | true | false |
| payment.options.inPerson | true | **true** |

**Discrepancia confirmada:** Wix Bookings devuelve `F2.payment.options.inPerson=true`, mientras CMS `ServiciosCatalogo` declara `inPersonPayment=false`. No se ha cambiado ninguno de los dos sistemas. F2 sigue configurada como `NO_FEE`, oculta y no reservable online; la discrepancia debe resolverse mediante una decisión de configuración explícita y read-back posterior.

## Integridad temporal y recurso de la pareja

- F1: `2026-12-12T07:30:00Z–08:00:00Z`.
- F2: `2026-12-12T08:30:00Z–09:10:00Z`.
- Gap observado: **30 minutos**.
- Ambas reservas nativas tienen el mismo recurso: `e556070a-6d6a-402e-8422-11133033ea76` (`MARIAN MADRID`).
- Los servicios F1 y F2 devuelven la misma lista de tres `staffMemberIds`.

La conversión a `Europe/Madrid` coincide con las horas locales indicadas en la tabla. El read-back demuestra la relación de los fixtures ya creados, no la asignación automática que ejecutaría la saga.

## Proyecciones CMS

Consulta de `CitasF2`: HTTP 200, 20 registros totales y 20 devueltos. Se localizaron las tres proyecciones por `bookingId`:

| Proyección | Booking ID | recordNature | meta.demo | fixtureId |
|---|---|---|---|---|
| F1 | `f8d90487-7242-46ee-888b-366a80237200` | PRUEBA | true | `MM-QA-DUAL-20261212-01-F1` |
| F2 | `a1ceb727-a77d-42a4-a79a-c10e4139d221` | PRUEBA | true | `MM-QA-DUAL-20261212-01-F2` |
| SIMPLE | `bdf3d79e-c88b-4e09-95ac-773f4aa54ddc` | PRUEBA | true | `MM-QA-SIMPLE-20261212-01` |

Las proyecciones F1/F2 comparten `pairToken=MM-QA-DUAL-20261212-01`; sus campos `phase` son F1 y F2 respectivamente. Consulta de `ServiciosCatalogo`: HTTP 200, 95 registros devueltos; se localizaron ambos servicios por `serviceId`. CMS confirma `exposureDuration=30` en F1 y `exposureDuration=0` en F2.

## Límites de la evidencia

- Wix `GetSiteContext` devuelve el sitio en estado **Draft**, Editor Clásico y Velo activo.
- No hay SHA de GitHub acreditado como sincronizado/publicado en Wix.
- El fixture F2 fue creado previamente mediante una excepción administrativa `skipAvailabilityValidation=true`, después de que el writer estándar rechazara ese slot por la configuración oculta. Esta excepción pertenece solo al fixture; no valida el writer productivo ni la saga.
- Esta prueba no valida la UI, `bookingSaga.js`, checkout F1, gratuidad real de F2 en el checkout, locks, idempotencia, compensación, ni la proyección creada por el flujo de negocio.

## Resultado

- [Ejecutado en Wix Runtime — solo lectura] 3/3 reservas recuperadas; 3/3 proyecciones CMS correlacionadas; pareja dual con mismo recurso y gap de 30 min.
- [Verificado en Wix Runtime — configuración] F1 visible/online; F2 oculta/online deshabilitado/NO_FEE.
- [Incidencia abierta] discrepancia F2 `payment.options.inPerson=true` vs CMS `inPersonPayment=false`.
- [No comprobado] ejecución del código Velo sincronizado con GitHub y pruebas funcionales de escritura.

No se modificaron reservas, CMS, servicios, caja, ledger ni configuración fiscal.
