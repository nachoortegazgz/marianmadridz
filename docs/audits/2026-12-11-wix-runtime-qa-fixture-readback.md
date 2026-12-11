# Wix Runtime — read-back de fixtures QA y configuración dual

**Fecha:** 2026-12-11 · **Run:** `MM-QA-RUN-20261211-01` · **Agenda:** 2026-12-12 · `Europe/Madrid`  
**Método:** Bookings Reader V2 y Wix Data API; read-back sin nuevas escrituras.

## Reservas nativas recuperadas

| Fixture | Booking ID | Hora local | Estado | Pago | Demo |
|---|---|---|---|---|---|
| DUAL_F1 | `f8d90487-7242-46ee-888b-366a80237200` | 08:30–09:00 | CONFIRMED | NOT_PAID | true |
| DUAL_F2 | `a1ceb727-a77d-42a4-a79a-c10e4139d221` | 09:30–10:10 | CONFIRMED | EXEMPT | true |
| SIMPLE | `bdf3d79e-c88b-4e09-95ac-773f4aa54ddc` | 10:30–11:00 | CONFIRMED | NOT_PAID | true |

Los tres identificadores externos tienen prefijo `MM-QA-`. Se recuperaron 3/3 reservas individualmente. No se leyeron ni reprodujeron datos de contacto.

## Configuración F1/F2 leída

| Campo | F1 · Coloración Raíces Perfectas | F2 interna |
|---|---|---|
| Service ID | `0f7da27a-402e-47ce-9ae1-42881656575d` | `7f9b42e0-53d9-4d45-a2c9-ee1ac219d833` |
| hidden | false | true |
| onlineBooking.enabled | true | false |
| Duración | 30 min | 40 min |
| Tarifa | FIXED · 42 EUR | NO_FEE |
| Pago online | true | false |
| Pago presencial | true | **true en Wix** |

**Discrepancia pendiente:** Wix devuelve `F2.payment.options.inPerson=true`, mientras CMS `ServiciosCatalogo.inPersonPayment=false`. No se cambió ninguno de los dos sistemas durante este read-back. F2 sigue oculta, NO_FEE y no reservable online.

## Integridad temporal y CMS

- F1: 07:30–08:00 UTC; F2: 08:30–09:10 UTC.
- Gap observado: 30 minutos.
- Ambas reservas nativas comparten el mismo recurso; F1 y F2 devuelven la misma lista de tres recursos. Se omiten nombres y datos de staff en esta evidencia pública.
- Consulta `CitasF2`: HTTP 200; 3/3 proyecciones localizadas por `bookingId`.
- Las tres proyecciones tienen `recordNature=PRUEBA` y `meta.demo=true`.
- F1/F2 comparten `pairToken=MM-QA-DUAL-20261212-01`; sus fases son F1 y F2.
- CMS F1: `phase1Duration=30`, `exposureDuration=30`, `phase2Duration=40`, `totalDuration=100`, `price=42`.
- CMS F2: `clientHidden=true`, `price=0`, `onlinePayment=false`, `exposureDuration=0`.

## Límites

- El sitio devolvió estado Draft; no se acreditó el SHA Velo cargado.
- El fixture F2 se había creado mediante una excepción administrativa `skipAvailabilityValidation=true` después de revalidar el slot exacto. Esa excepción es exclusiva del fixture y no valida la saga ni el writer productivo.
- Este read-back no valida UI, ejecución de `bookingSaga.js`, checkout F1, gratuidad real de F2 en checkout, locks, idempotencia ni compensación.
- No se ejecutaron Create/Update/Delete, Bookings Writer, checkout, pagos, webhooks, automatizaciones, cron ni acciones TPV durante este read-back.

## Resultado

- [Ejecutado en Wix Runtime — solo lectura] 3/3 reservas y 3/3 proyecciones recuperadas.
- [Verificado en Wix] pareja dual con mismo recurso y gap de 30 min.
- [Incidencia abierta] discrepancia F2 `payment.options.inPerson=true` frente a CMS `inPersonPayment=false`.
- [No comprobado] ejecución del código Velo sincronizado y creación de reservas mediante la saga.

