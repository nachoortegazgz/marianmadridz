# Auditoría de reservas — lectura Wix y cobertura E2E

**Fecha:** 2026-12-04  
**Sitio:** `https://www.marianmadrid.es` · Wix Editor clásico / Velo  
**Site ID:** `188bed94-177c-4bc9-a9f0-35080d874f3e`  
**Rama auditada:** `main` · **HEAD:** `a1faa35bbbaf4a5b74fa9c4016e91dc0e9305014`  
**Método:** lectura consistente de Wix Bookings V2, CMS y Members; inspección estática del código.  
**Escrituras:** ninguna. No se crearon, cancelaron ni reprogramaron reservas; no se ejecutaron crons.

## 1. Veredicto

**Hito 2: EN CURSO — NO PASS E2E.**

La proyección actual `CitasF2` supera la comprobación estructural de campos en los 17 registros leídos: 17/17 campos requeridos presentes y con tipos/formatos válidos. Los cuatro pares duales observados respetan profesional y gap configurado. Esto es una comprobación de datos persistidos, no demuestra que todos los recorridos de interfaz funcionen E2E.

Hay bloqueos de consistencia y cobertura:
- 6 proyecciones conservan un estado distinto del Bookings nativo: el booking nativo está `CANCELED`, pero `CitasF2.bookingStatus` no.
- 2 reservas nativas activas no tienen proyección `CitasF2`; una está pagada y requiere revisión financiera, la otra no está pagada y debe pasar por el reconciliador.
- 6 de las 17 proyecciones (todas `SIMPLE`) carecen de identidad completa de miembro/contacto y de evidencia de aviso de privacidad. Tres son de noviembre 14, dos de noviembre 28 y una de diciembre 1; su origen todavía no está clasificado.
- Los 17 registros observados son `PRESENCIAL`: no hay evidencia de reserva `ONLINE`, checkout eCommerce V2 ni add-ons en esta muestra.
- No hay marcador `BOOKING_CANCELED` en los 19 marcadores `WEBHOOK_EVENT` consultados.
- No se ha ejecutado un navegador autenticado ni un flujo de escritura/cancelación en Preview.

## 2. Identidad de miembro

La consulta de Members devuelve un único miembro para la identidad solicitada, con:
- `status=APPROVED`
- `loginEmailVerified=true`
- `activityStatus=ACTIVE`

El `memberId` y `contactId` de esa cuenta coinciden con los almacenados en los registros de reserva asociados. Esto acredita que el miembro existe y está aprobado; **no acredita que el navegador/Preview tenga una sesión autenticada activa**. No se solicitó ni almacenó contraseña. El runtime debe verificar la sesión mediante `getBookingMemberProfile()`.

## 3. Reconciliación Bookings V2 ↔ CitasF2

### 3.1 Volumen y estados nativos

| Medida | Resultado |
|---|---:|
| Reservas nativas Bookings V2 | 365 |
| `CANCELED` nativas | 352 |
| `CREATED` nativas | 2 |
| `CONFIRMED` nativas | 11 |
| Proyecciones `CitasF2` | 17 |
| Proyecciones cuyo `bookingId` existe en Bookings V2 | 17/17 |
| Reservas nativas activas (`CREATED` + `CONFIRMED`) | 13 |
| Reservas activas sin proyección `CitasF2` | 2 |

Las dos reservas activas sin proyección son históricas respecto a la fecha de esta auditoría: una tiene inicio 2026-11-23 y estado financiero `PAID`; otra tiene inicio 2026-09-18 y pago `UNDEFINED`. El reconciliador actual deriva las reservas pagadas a revisión financiera, no a una proyección automática; la no pagada es candidata a reconciliación controlada.

### 3.2 Estado divergente

Seis registros tienen `CitasF2.bookingStatus` distinto del estado nativo:
- 2 reservas pagadas: nativo `CANCELED/PAID`, proyección aún `CONFIRMED/PENDING_LEDGER`.
- 4 reservas no pagadas: nativo `CANCELED`, proyección `CONFIRMED` o `PENDING`.

El código de `reconcileMissingConfirmedBookingProjections()` contempla leer reservas confirmadas y canceladas, actualizar proyecciones canceladas y enviar a revisión financiera las canceladas pagadas. Está programado en `jobs.config` para los minutos 15 y 45 de cada hora. **No se ha ejecutado ni se ha comprobado su ejecución real**. No ejecutar `runPendingCompensationsJob` como sustituto: es otro proceso y mezcla recuperaciones financieras.

### 3.3 Marcadores de eventos

Snapshot de `ControlOperativo`:
- 119 registros totales.
- 19 `WEBHOOK_EVENT`.
- 37 `WEBHOOK_CLAIM`.
- 3 `COMPENSATION/PENDING_RECOVERY`.
- Tipos de evento observados: 10 `BOOKING_CREATED`, 7 `BOOKING_CONFIRMED`, 1 `BOOKING_RESCHEDULED`, 1 `ORDER_REFUND_STATUS_UPDATED`.
- 0 `BOOKING_CANCELED` en los marcadores leídos.

El handler `wixBookingsV2_onBookingCanceled` existe en `src/backend/events.js`. Wix documenta el webhook Bookings V2 `onBookingCanceled` como disparado al cancelar una reserva: [documentación oficial](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/booking-canceled?apiView=SDK). La ausencia de marcadores y las seis divergencias requieren runtime/cron controlado para distinguir entre evento no entregado, evento no desplegado y reconciliación no ejecutada.

## 4. Integridad de los campos de CitasF2

| Comprobación | Resultado |
|---|---:|
| Registros leídos | 17 |
| Campos requeridos completos | 17/17 |
| Tipos y formatos de los campos requeridos | 17/17 |
| `scheduleId` GUID válido | 17/17 |
| `timeZone=Europe/Madrid` | 17/17 |
| `dateYmd` coincide con la fecha local de `slotStart` | 17/17 |
| Identidad `memberId + contactId + email` completa | 11/17 |
| Evidencia `privacyNoticeVersion + privacyNoticeAcceptedAt + privacyNoticePurpose` completa | 11/17 |

Los 6 registros sin identidad/evidencia completa son de tipo `SIMPLE`; los 8 registros `DUAL_F1/DUAL_F2` observados sí la tienen. No se han completado retrospectivamente los seis registros ni se han alterado datos históricos.

### Tipos de flujo observados

| Tipo | Filas |
|---|---:|
| `SIMPLE` | 9 |
| `DUAL_F1` | 4 |
| `DUAL_F2` | 4 |

Los 17 registros tienen canal `PRESENCIAL`. No se encontraron registros `ONLINE`, filas con add-ons ni evidencia de checkout eCommerce en esta muestra. Hay 2 `orderId` asociados a proyecciones pendientes de revisión; no constituyen una prueba de checkout E2E correcto.

## 5. Comprobación de reservas duales

Se identificaron cuatro pares reales, cada uno con F1 y F2:
- 4/4 tienen el mismo `resourceId` en ambas fases.
- 4/4 tienen F2 posterior al final de F1.
- Gap observado: 20, 20, 20 y 40 minutos.
- Los gaps coinciden exactamente con `exposureDuration` de los servicios: 20 minutos para Alisado Espejo Premium y 40 minutos para Balayage Signature.
- F1 conserva el importe total del servicio; F2 registra 0 € como fase interna sin cargo.

**Resultado:** PASS de consistencia de los cuatro pares persistidos; no es una prueba de que el selector de disponibilidad o el submit del navegador generen siempre esos pares.

## 6. Auditoría del E2E presentado desde Cline

El fragmento facilitado por el usuario apunta a `https://www.marianmadrid.es`, pero no se acepta como E2E de negocio:
- `h1Elements.length >= 0` y `mainElements.length >= 0` son aserciones tautológicas.
- `title.toBeDefined()` no valida título no vacío ni identidad del sitio.
- No valida URL final/canonical, login de miembro, disponibilidad, Bookings V2, Cart V2, `CitasF2`, estados, campos ni read-back.
- `beforeEach` repite exactamente la misma inicialización después de un error.
- `afterEach` absorbe errores de limpieza.
- El log declara configuración cacheada y una revisión placeholder `1234567890abcdef`; no demuestra una revisión real de Wix.
- `src/e2e.test.js`, `jest.config.js` y `wix-preview-tester.config.json` no forman parte del árbol `main`; tampoco están esas dependencias/scripts en `package.json`.

La ruta canónica usada por la página de servicio es `/booking-calendar`. El flujo Velo solicita sesión de miembro y llama al WebMethod `processDualBooking`, que vuelve a resolver `memberId/contactId` en servidor. La identidad enviada por el navegador no es autoridad.

## 7. Matriz de aceptación del Hito 2

| Flujo | Evidencia actual | Estado |
|---|---|---|
| Acceso de miembro | Cuenta aprobada/verificada; sesión de navegador no probada | PENDIENTE RUNTIME |
| Reserva simple presencial | 9 filas; 6 sin identidad/evidencia completa | FAIL |
| Reserva dual presencial | 4 pares/8 filas; campos, recurso y gap coherentes | PASS DATOS / PENDIENTE E2E |
| Reserva online + Cart V2 | 0 filas `ONLINE` | NO PROBADO |
| Add-ons | 0 filas con add-ons | NO PROBADO |
| Confirmación y lectura en agenda | Proyecciones existen; UI no comprobada | PENDIENTE RUNTIME |
| Cancelación | 6 estados divergentes; 0 marcadores cancelados | FAIL |
| Reprogramación | 1 marcador; sin read-back E2E | PENDIENTE |
| Read-back de colección | 17/17 campos requeridos válidos | PASS DATOS |

Criterio global de éxito del usuario: 100 % de campos necesarios y formato correcto, además de coherencia Bookings↔CitasF2 y finalización de cada recorrido. **No alcanzado**.

## 8. Normativa de protección de datos

No debe confundirse el registro de una cita con el Registro de Actividades de Tratamiento (RAT). El RGPD, artículo 30, y la LOPDGDD, artículo 31, regulan el RAT; la excepción para organizaciones de menos de 250 personas no cubre tratamientos no ocasionales. Es decir, una peluquería con reservas recurrentes debe revisar y mantener su RAT cuando no resulte aplicable la excepción, pero la norma no impone que cada cita se duplique en una colección Wix concreta.

El artículo 13 RGPD exige facilitar información al recoger los datos. El artículo 6.1.b contempla la ejecución del contrato o medidas precontractuales solicitadas; el artículo 7.4 exige valorar si el servicio se condiciona a consentir tratamientos no necesarios para el contrato. La casilla actual dice «Consiento el tratamiento de mis datos para gestionar la reserva», mientras el código la describe como evidencia del aviso para gestionar la reserva, no como consentimiento de marketing. Requiere revisión de la base jurídica y del texto; no cambiar el copy ni la base legal sin validar la política completa.

Fuentes oficiales:
- [RGPD — Reglamento (UE) 2016/679, artículos 6, 7, 13 y 30 (BOE)](https://www.boe.es/buscar/doc.php?id=DOUE-L-2016-80807)
- [LOPDGDD — Ley Orgánica 3/2018, artículo 31 (BOE)](https://www.boe.es/diario_boe/txt.php?id=BOE-A-2018-16673)

## 9. Próxima ejecución controlada

1. Confirmar en Wix Preview la revisión/código realmente desplegado y abrir sesión de navegador del miembro aprobado. No compartir contraseña; usar almacenamiento de sesión protegido y verificar el perfil desde `getBookingMemberProfile()`.
2. Ejecutar primero un smoke de disponibilidad de solo lectura para una reserva simple y una dual.
3. Antes de crear una reserva sintética, confirmar slot y protección de efectos externos. La web es pública; no crear/cancelar reservas en Published ni enviar avisos reales por defecto.
4. Ejecutar el flujo simple y el dual con identidad de miembro, comprobar Bookings V2 y read-back de cada campo CitasF2.
5. Probar cancelación y reprogramación con notificaciones protegidas; comprobar evento `BOOKING_CANCELED`, estado nativo, proyección y pair sibling.
6. Ejecutar el reconciliador específico solo tras revisar su alcance y aprobar escrituras; no ejecutar el cron global de compensaciones.

No marcar PASS E2E hasta que el runner verifique identidad de miembro, flujo completo, todos los campos, tipos/formatos, estado nativo, proyección, agenda y efectos externos protegidos.
