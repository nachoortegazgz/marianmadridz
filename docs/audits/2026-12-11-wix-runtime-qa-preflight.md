# Preflight Runtime QA Wix — 2026-12-11

**Resultado:** preflight y lecturas completados; dos correcciones de configuración de servicios aplicadas por API Wix y verificadas por read-back. **No se crearon reservas, pedidos, pagos ni movimientos TPV.**

## Sitio y automatizaciones

- Sitio: `188bed94-177c-4bc9-a9f0-35080d874f3e`; contexto Wix: Draft, Editor clásico, Velo habilitado, `Europe/Madrid`, EUR. Última actualización indicada por Wix: 2026-12-09.
- El SHA de GitHub observado durante el preflight era posterior a la última actualización indicada por Wix. No se acreditó qué SHA ejecutaba el Editor.
- Consulta de automatizaciones: 161 leídas, 10 ACTIVE, 0 errores de lectura. No se modificó, desactivó ni ejecutó ninguna.
- Entre las activas había avisos de tarjeta, recuperación de carrito, SMS de cursos Bookings, emails de miembros, notificaciones de suscripciones y avisos internos. No se demostró el aislamiento absoluto de todas las notificaciones.
- **Gate de escritura: BLOCKED.** No crear carritos, guardar tarjetas, modificar cursos/suscripciones ni registrar miembros durante las pruebas hasta verificar todos los canales de notificación.

## Reserva simple — precheck

- Servicio Corte Clásico: `9c98d417-c6ff-4ac0-a410-f7f953c98dbd`, 30 min, 19 EUR.
- Pago online/presencial permitido; depósito desactivado.
- Slot consultado: 2026-12-12, 08:30–09:00, Europe/Madrid; `bookable=true`.
- Tres recursos disponibles. No se creó la reserva; la consulta no bloqueó agenda.

## Reserva dual F1 + gap + F2

**Servicios:**
- F1 Coloración Raíces Perfectas: `0f7da27a-402e-47ce-9ae1-42881656575d`.
- F2 interna: `7f9b42e0-53d9-4d45-a2c9-ee1ac219d833`.

**Correcciones aplicadas en Wix y verificadas:**
1. F1 tenía duración nativa de 100 min mientras CMS/código definían 30 min. Tras consultar reservas nativas (12 F1 y 4 F2, todas CANCELED; ninguna activa/futura), Bookings Services V2 actualizó únicamente `schedule.availabilityConstraints.sessionDurations` de `[100]` a `[30]`. HTTP 200; revisión 24 → 25. Se preservaron visibilidad, reserva online, precio 42 EUR, pagos y recursos.
2. F2 tenía `onlineBooking.enabled=true`, aunque debía ser interna y no reservable directamente. Bookings Services V2 la cambió a `false`. HTTP 200; revisión 17 → 18. Se preservaron `hidden=true`, 40 min, `NO_FEE`, pago online desactivado y recursos.

**Read-back posterior:**
- F1: 30 min, visible, reserva online habilitada, 42 EUR.
- Gap: 30 min desde `ServiciosCatalogo.exposureDuration`.
- F2: 40 min, oculta, reserva online deshabilitada, `NO_FEE`, pago online desactivado.
- CMS F1: `phase1Duration=30`, `exposureDuration=30`, `phase2Duration=40`, `totalDuration=100`, `price=42`.
- CMS F2: `clientHidden=true`, `price=0`, `onlinePayment=false`.
- Slots consultados el 2026-12-12: F1 08:30–09:00 (`bookable=true`); F2 09:30–10:10 (`bookable=false` únicamente por `bookOnlineDisabled=true`). Gap exacto: 30 min. Ambos comparten tres recursos.

**Contrato de código:** `bookingSaga.js` construye F1 con `phase1Duration`, calcula F2 desde `F1.end + exposureDuration` y valida el gap exacto. F2 usa pago OFFLINE y no genera un segundo checkout; Cart V2 se crea solo para F1. Esto no sustituye un E2E Runtime.

## Pagos y TPV

- No se invocó PSP, autorización/captura bancaria ni Wix Payments.
- No se abrió caja, creó pedido, registró pago, devolución ni Cierre Z.
- Para QA de TPV, el medio disponible es registro manual/offline sintético; no debe describirse como prueba de pasarela.

## Decisión y límites

**NO-GO para escrituras Runtime en este preflight.**

- [Verificado en Wix, lectura] Contexto del sitio, automatizaciones, servicios, disponibilidad y read-back de CMS.
- [Verificado en Wix, escritura controlada] Dos cambios de configuración de servicios Bookings descritos arriba.
- [Verificado en código] Contrato F1/gap/F2 y checkout único F1.
- [No comprobado] SHA cargado en Wix, autenticación de la identidad QA, ausencia total de notificaciones, creación de reservas, persistencia de nuevas proyecciones, TPV Runtime y conciliación.
- No se ejecutó ningún cron, job, automatización, checkout ni acción de publicación.

## Fuentes Wix

- [Bookings Reader V2 — Query Extended Bookings](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-reader-v2/query-extended-bookings).
- [Bookings Services V2 — Get Service](https://dev.wix.com/docs/api-reference/business-solutions/bookings/services/services-v2/get-service).
- [Wix Data — Query Data Items](https://dev.wix.com/docs/api-reference/business-solutions/cms/data-items/query-data-items).
