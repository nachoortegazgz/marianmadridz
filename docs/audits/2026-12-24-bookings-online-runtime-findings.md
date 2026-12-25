# Auditoría Runtime de reservas online — 2026-12-24

## Naturaleza y alcance de la evidencia

**Fuente:** observación directa comunicada por el propietario tras completar y cancelar una reserva real de prueba en el sitio online el 2026-12-24.  
**Clasificación:** `RUNTIME WIX — COMUNICADO POR PROPIETARIO; NO REPRODUCIDO INDEPENDIENTEMENTE EN ESTA intervención`.  
**No es evidencia:** lectura directa de tenant, inspección de la cita desde Wix, reproducción independiente ni prueba E2E ejecutada por este agente.  
**Privacidad:** se omiten nombre, email, teléfono e identificador de la cita de prueba.

La reserva observada fue para **Balayage Signature**, 99 EUR, 40 minutos, martes 29-12-2026 a las 11:00, con ANDREA STAFF. El propietario confirma que se creó con pago presencial, sin cobro, y que fue cancelada pocos segundos después. La cita de prueba puede permanecer visible como cancelada en Bookings; no representa una clienta ni una reserva activa. El formulario asociado estaba vacío/no configurado (formId nulo/cero). La reserva pudo completarse con nombre, email y teléfono.

## Hallazgos comunicados

### H1 — La reserva simple F1 funciona

- Se completó una reserva real sin ficha previa.
- El estado inicial fue `CREATED`; el pago fue presencial/offline y no se cobró dinero.
- La cancelación posterior quedó en estado `CANCELED`.
- Esto acredita el flujo observado de creación y cancelación de **una reserva simple F1**, no el flujo dual F1/F2 ni el checkout online.
- La semántica de Wix Bookings distingue creación (`CREATED`) de confirmación; no equiparar ambos estados.

### H2 — Ventana de calendario truncada

- El propietario observó 70 servicios visibles y reservables online, con tres profesionales: MARIAN MADRID, ALBA STAFF y ANDREA STAFF.
- Para el balayage, el 24-12 había slots pero todos eran rechazados por el margen mínimo de 8 horas (`tooLateToBook`).
- 25-12 y 27-12 no ofrecían huecos; el 26-12 sí, desde las 08:30 aunque el horario publicado indicaba apertura a las 10:00.
- Del 28 al 31-12 sí había disponibilidad.
- Desde el 01-01-2027 no aparecían huecos hasta, al menos, el 15-01-2027.
- La ventana máxima observada era de 15 días (21.600 minutos), pero la disponibilidad visible del servicio terminaba el 31-12-2026.
- **Hipótesis por comprobar:** restricción de agenda/horario del recurso, rango de fechas del servicio, disponibilidad nativa de Bookings o filtrado/caché de la capa propia. No atribuirlo todavía a una causa única.

### H3 — Opciones de inicio excesivamente densas

- El calendario ofrecía inicios cada cinco minutos para un servicio de 40 minutos.
- El cliente podía seleccionar opciones que se solapan en el tiempo.
- En `main@7dcc8f4eca81d903a45d1791ada15caee1860bd3`, `src/backend/reservas.web.js` contiene `_toCustomerVisibleSlots()`, que aplica `DTO_CONFIG.MINUTOS_INTERVALO_INICIO`; `src/backend/internalConfig.js` fija esa constante en 30 minutos.
- La evidencia comunicada contradice el comportamiento esperado por el código versionado. **No se ha demostrado** si la causa es falta de sincronización del código al Editor, una ruta de UI alternativa, una respuesta cacheada o un defecto de integración.

### H4 — Los servicios duales no se ofrecen como tratamiento completo

- El propietario informa que 24 servicios utilizan la política «Fases F1/F2 vinculadas».
- En Balayage Signature, el calendario devolvió `nestedSlots` vacío y solo ofreció F1 (40 minutos, 99 EUR).
- Las 24 fichas F2 están ocultas, sin precio y con reserva online desactivada.
- La política y el contrato de proyecto definen F1/F2 como unidad lógica indivisible: F1 visible/comercializable; F2 interna, creada por backend tras F1, mismo recurso e inicio `F1.end + exposureDuration`.
- La reserva observada no acredita que F2 se haya creado. No afirmar que el tratamiento completo se reserva correctamente.
- La configuración F2 oculta/no online-bookable es intencional; no debe corregirse habilitando la reserva directa de F2.

#### Diagnóstico posterior de H4 — lectura directa del tenant y parche de UI

La lectura consistente posterior de `ServiciosCatalogo` y de Bookings V2 descarta que falte la configuración dual de Balayage Signature:

- Catálogo F1: `allowCombine=true`, `clientHidden=false`, `linkedPhases` válido; F1 40 min, exposición 40 min, F2 50 min, total 130 min y precio 99 EUR.
- Bookings V2 F1: 40 min, visible, reserva online habilitada.
- Bookings V2 F2: 50 min, oculta, reserva online deshabilitada y `NO_FEE`.
- Ambos servicios comparten los tres recursos de staff y la misma política nativa.

El catálogo informa de 24 servicios duales, pero la matriz completa de los 24 pares no queda certificada en esta intervención: el intento posterior de comparación exacta de recursos quedó bloqueado por un error 428 al obtener el token Wix. No extrapolar el resultado de Balayage a los otros 23 servicios. No procede una modificación masiva de CMS ni habilitar reserva directa de F2.

Para el hueco observado de Balayage (29-12-2026):
- Wix nativo devuelve F1 11:00–11:40, bookable.
- Wix nativo devuelve F2 12:20–13:10, no bookable exclusivamente por `bookOnlineDisabled=true`; `tooEarlyToBook=false`, `tooLateToBook=false`.
- Ambas fases devuelven el mismo recurso ANDREA STAFF.
- El backend versionado permite precisamente ese estado para F2 interna en `_isUsableAvailabilitySlotForContext()`.

Por tanto, Wix sí devuelve una pareja F1/F2 válida en esa fecha y hora. La ausencia de F2 comunicada en el widget no se explica por `allowCombine`, por la falta de ficha F2 ni por ausencia de disponibilidad nativa en ese hueco. La revisión de sincronización/versión desplegada y la ruta real de respuesta siguen pendientes; GetSiteContext devuelve el sitio **Draft**, no prueba que el HEAD Git esté sincronizado con el Editor o la versión publicada.

**Parche de repositorio incluido en esta PR:** `sanitizeAvailabilityResponse()` pasa el estado dual de `currentService` a `_sanitizeSlotsForWidget()`. Para un servicio dual, cualquier elemento sin `slotF2` se descarta; si el backend devuelve solo elementos F1, el WebMethod responde con `DUAL_AVAILABILITY_INCOMPLETE` en vez de presentar un falso hueco reservable. Servicios simples conservan el comportamiento previo. Se añade contrato offline para esta regla. El backend `processDualBooking` ya exige ambas fases, por lo que el parche alinea la disponibilidad visual con la validación de escritura existente.


### H5 — Reprogramación dual desactivada en el canal cliente

- El propietario informa que la reprogramación está desactivada para los 24 servicios duales.
- En los servicios restantes, reprogramar exige 24 horas de antelación.
- Cancelar está disponible en todos los servicios con 24 horas de margen.
- El código del proyecto ya contempla reprogramación dual custom con Writer V2, locks y journal, pero la aceptación Runtime de ambas fases sigue siendo requisito. La disponibilidad de esta lógica en Git no demuestra que la UI/Runtime permita utilizarla.
- No habilitar reprogramación nativa individual para F1/F2: rompería la indivisibilidad.

### H6 — Política de cancelación incoherente con los medios de cobro

- El texto mostrado al cliente amenaza con perder un depósito si cancela con menos de 24 horas.
- Según la observación, el cobro de cancelación está desactivado, no se guarda tarjeta y el pago online no es obligatorio.
- La reserva de prueba se completó como pago presencial/offline sin cobro.
- Corregir la comunicación comercial y contractual tras confirmar la política real aprobada por el propietario. No activar depósitos, tarjetas guardadas, pagos ni penalizaciones para hacer coincidir el texto.

### H7 — Identificación comercial incompleta de profesionales

- El selector presenta «ALBA STAFF» y «ANDREA STAFF» en lugar de nombres comerciales de estilistas.
- El repositorio contiene `STAFF_DEFAULT_NAME = "STAFF"` y una resolución de nombre desde Bookings Staff; la observación requiere comprobar los datos nativos y el DTO final antes de cambiar el fallback.
- No inventar nombres ni sustituir identidades de recursos sin read-back de Wix.

## Contradicción con el estado documental previo

El corte previo de `docs/STATE-NOW.md` registraba Runtime de reservas y sincronización Editor como NOT RUN y, por tanto, no podía describir esta ejecución real posterior. Este informe añade una observación Runtime comunicada por el propietario, sin convertirla en verificación independiente ni en aceptación E2E.

El código inspeccionado en el SHA indicado ya incluye:
- Ventana de búsqueda de 15 días (`SLOT_SEARCH.DIAS_LIMITE = 15`).
- Filtrado de opciones públicas a un mínimo de 30 minutos entre inicios.
- Lógica de disponibilidad dual y validación de F1/F2.
- Writer/saga de creación dual y lógica de reprogramación dual custom.

Estos elementos de código no prueban sincronización con Wix Editor, configuración efectiva de catálogo/horarios, creación de F2 en Runtime ni disponibilidad visible del calendario.

## Plan de resolución ordenado por riesgo

| Prioridad | Trabajo | Criterio PASS |
|---|---|---|
| P0 | Trazar la ruta real de disponibilidad del widget y la revisión de código activa | La respuesta Runtime procede del WebMethod/versión esperados; slots de cliente respetan 30 min o se documenta una decisión comercial distinta |
| P0 | Diagnosticar por qué no aparece F2 en la disponibilidad dual | El flujo de reserva ofrece el tratamiento completo; F2 no es reservable directamente y se crea por backend tras F1, con mismo recurso y gap exacto |
| P0 | Resolver el corte de disponibilidad el 31-12 | Calendario consistente con los 15 días y la agenda real de los recursos, sin huecos artificiales ni días de más |
| P1 | Comparar horario publicado, horario del recurso y slots del 26-12 | No se ofrece inicio anterior al horario operativo aprobado |
| P1 | Alinear texto de depósito/cancelación con política real | El cliente no recibe amenazas de cobro/retención inexistentes |
| P1 | Habilitar el flujo de reprogramación dual en UI solo cuando Runtime esté probado | F1 y F2 se mueven juntas; ninguna fase puede moverse por separado |
| P2 | Resolver nombres de estilistas | Nombres comerciales correctos desde fuente Wix validada; sin fallback engañoso |

## Restricciones de seguridad

- No crear ni cancelar más reservas reales para reproducir los defectos.
- No escribir en CMS LIVE, ni modificar configuración de Wix Bookings, catálogo, recursos, horarios, políticas, notificaciones, pagos o permisos desde este informe.
- No habilitar online booking en F2 ni reprogramación nativa individual de servicios duales.
- No habilitar depósitos, cobros, penalizaciones, notificaciones ni pagos reales.
- Las pruebas offline deben validar la misma lógica de dominio; las pruebas Runtime requieren un entorno aislado/contención demostrada y autorización específica.
- La reserva de prueba cancelada no debe borrarse ni tratarse como una clienta. No inferir que está conciliada con CitasF2 sin read-back.

## Baseline de código consultada

- Repositorio: `nachoortegazgz/marianmadridz`
- Rama: `main` (baseline de esta auditoría: `50e1e34e076aba52a391b6abdf489ea8a3cceede`; PR #1758 integrada)
- SHA histórico de la auditoría inicial: `915401796081cdbe79299c884ce9798bfc360505`
- `src/backend/reservas.web.js` — `_toCustomerVisibleSlots`, `getCertifiedDualSlots`, `getAvailableSlots`.
- `src/backend/internalConfig.js` — `SLOT_SEARCH.DIAS_LIMITE = 15`, `DTO_CONFIG.MINUTOS_INTERVALO_INICIO = 30`.
- `src/backend/booking/bookingCore.js` y `bookingSaga.js` — creación/validación de pareja F1/F2 y persistencia.
- `src/backend/bookingPolicyConfig.js` — ventana de reprogramación de 1.440 minutos.
- `docs/WIX-DEVELOPMENT-CONTRACT.md`, `docs/PROJECT-CANON.md`, `docs/E2E-RESERVAS-MATRIZ.md`.

**Estado de este lote:** documentación de hallazgos propuesta; no se modificó Wix, CMS, reservas, pagos ni configuración productiva. No se ejecutaron pruebas Runtime adicionales.

## Revalidación read-only posterior del tenant Wix — 2026-12-24

### Fuentes y alcance

- GetSiteContext: sitio en estado **Draft**, Wix Editor clásico, Velo activo, EUR y Europe/Madrid.
- Wix Data API `POST /data/v2/items/query` sobre `ServiciosCatalogo`, `consistentRead=true`: 95 registros.
- Wix Bookings V2 Get Service: 48 servicios (24 F1 + 24 F2), 48/48 respuestas correctas.
- Wix Bookings V2 List Availability Time Slots: consultas read-only para Balayage y fechas de diciembre/enero.
- No se modificaron CMS, Bookings, horarios, políticas, pagos, permisos, reservas ni publicación.

### Integridad de los 24 pares F1/F2

El cruce de los 24 servicios duales con sus fichas F2 nativas obtuvo:
- 24/24 F1 con `allowCombine=true`, visibles y con reserva online habilitada.
- 24/24 F2 existentes, ocultas, con reserva online deshabilitada y sin precio/cobro nativo.
- 24/24 duraciones F1 y F2 de catálogo coincidentes con las duraciones nativas.
- 24/24 pares con el mismo conjunto de tres recursos de staff y la misma policy.
- 0 errores de lectura; 0 discrepancias de duración, staff, policy o estado público/interno.

Balayage Signature, leído de nuevo por slug:
- Catálogo: F1 40 min; exposición 40 min; F2 50 min; total 130 min; 99 EUR; `allowCombine=true`; `clientHidden=false`.
- Bookings F1: 40 min, visible y online habilitado.
- Bookings F2: 50 min, oculta, online deshabilitado y `NO_FEE`.
- `linkedPhases` coincide con el ID nativo de F2. La anterior anotación que indicaba `phase1Duration=50` y una discrepancia con Bookings F1 queda **corregida**: la lectura consistente más reciente devuelve 40/40 min.

### Disponibilidad nativa y pareja exacta de Balayage

El 29-12-2026, en Europe/Madrid:
- Wix devuelve F1 11:00–11:40 como `bookable=true`.
- Wix devuelve F2 12:20–13:10 como `bookable=false`, con `bookOnlineDisabled=true`, `tooEarlyToBook=false` y `tooLateToBook=false`.
- Ambas franjas ofrecen el mismo recurso: ANDREA STAFF.
- El gap entre F1.end y F2.start es exactamente 40 minutos, igual a `exposureDuration`.
- El helper backend `_isUsableAvailabilitySlotForContext()` acepta F2 interna solo cuando la única infracción es `bookOnlineDisabled=true` y las restricciones temporales son false. Esta comprobación se limita a Balayage Signature; la matriz completa de los 24 servicios queda pendiente.

**Conclusión:** Wix nativo sí devuelve una pareja F1/F2 válida para el slot de la prueba. La ausencia de F2 comunicada por el widget no se debe a que Wix carezca de la franja F2, ni a `allowCombine`, ni a una ficha F2 inexistente. Falta correlacionar la respuesta efectiva del WebMethod en el Runtime publicado con la revisión de código cargada en Wix Editor.

### Intervalos de inicio y corte de enero

- La disponibilidad nativa de F1 el 29-12 devolvió 125 franjas en incrementos de cinco minutos; F2 devolvió 123. Esto describe la granularidad nativa, no las opciones finales que debería presentar el widget.
- El backend versionado aplica un mínimo de 30 minutos entre inicios en `_toCustomerVisibleSlots()`. El widget comunicado por el propietario seguía mostrando cinco minutos. Es una discrepancia entre el comportamiento comunicado y el código versionado; no está demostrada la revisión de código cargada en el Editor.
- Disponibilidad nativa de F1: 26-12 = 65 franjas, primera 08:30; 31-12 = 125 franjas, primera 09:00; 01-01, 08-01, 09-01 y 15-01 = 0 franjas.
- Por tanto, el corte después del 31-12 no es solo un filtrado del calendario propio: Wix Bookings tampoco devuelve franjas nativas en las fechas de enero consultadas. La causa (agenda/horarios de negocio o recursos) no se ha aislado; no editar horarios sin aprobación.
- La ventana máxima nativa sigue en 21.600 minutos (15 días), pero no crea disponibilidad en días sin horarios/recursos.

### Política y profesionales

- Policy compartida: anticipación máxima 21.600 min; antelación mínima 480 min; cancelación 1.440 min; reprogramación nativa deshabilitada; `cancellationFeePolicy.enabled=false`; guardado de tarjeta deshabilitado.
- La policy conserva una ventana de 10 EUR y `autoCollectFeeEnabled=true` dentro del objeto de penalización, pero el objeto está deshabilitado (`enabled=false`). No activar ni interpretar esa configuración como cobro efectivo. La discrepancia textual de depósito comunicada requiere revisar el texto exacto mostrado en la versión publicada.
- Los nombres nativos de staff son MARIAN MADRID, ANDREA STAFF y ALBA STAFF. El sufijo STAFF procede de los datos nativos de Wix; no es un fallback que deba reemplazarse inventando nombres.
- Una lectura de eventos `WORKING_HOURS` de Calendar devolvió error de token 428; no se pudo inspeccionar el detalle de las agendas. No se reintentó la llamada sin corregir la precondición.

### Estado y siguiente criterio

- GetSiteContext devuelve **Draft**. No hay prueba de sincronización del SHA GitHub con Editor ni de qué versión sirve el dominio público.
- El cambio de código de esta PR cierra una vía insegura de presentación: servicios duales no mostrarán slots F1-only; si el backend devuelve solo F1, el cliente recibe `DUAL_AVAILABILITY_INCOMPLETE`. Los servicios simples no cambian.
- Criterio de aceptación pendiente: ejecutar el WebMethod desde Preview/Runtime aislado y confirmar que devuelve parejas con `slotF2`; verificar que el widget presenta inicios con separación de 30 minutos; leer el SHA/versión sincronizada del Editor. No crear reservas reales ni activar notificaciones/pagos para esta prueba.

**Estado:** configuración de Balayage y disponibilidad nativa comprobadas en lectura; parche de UI en PR. CI SUCCESS sobre `068cd01dd0b0362d0fcb3bfeed890357711b5c19`: Backend offline 51558950012, Wix platform guards 51558949983 y Documentation quality 51558949989. Preview/Runtime, sincronización Editor y matriz completa de los 24 pares siguen pendientes. No se modificó Wix ni producción.


---

## Revalidación independiente read-only — 2026-12-24 — `main@f6e72035cb84c1749cfffb5b6f20184cb6015c33`

Esta sección **prevalece sobre las lecturas históricas anteriores** de este informe cuando exista contradicción. La revisión se realizó después de la lectura comunicada por el propietario y usa consultas actuales de Wix/GitHub. No se ejecutó ninguna mutación.

### Estado de sitio, código y CI

- GitHub `refs/heads/main`: `f6e72035cb84c1749cfffb5b6f20184cb6015c33`; 0 PR abiertas en la lectura.
- GetSiteContext: sitio **Published**, Wix Editor clásico, Velo activo, EUR y `Europe/Madrid`. Esto no demuestra que el código de Git esté sincronizado con el Editor ni qué revisión exacta sirve el dominio.
- CI del SHA:
  - Backend offline quality gates — run `51670259749`: SUCCESS.
  - Wix platform guards — run `51670259757`: SUCCESS.
  - Wix Booking Preview Runtime read-only — run `51670259753`: FAILURE.
- El job Playwright `159720654296` pasó los 6 contratos offline y falló al inspeccionar la ruta simple con `SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND`. La búsqueda explícita encontró las dos URLs, pero no encontró ningún frame con `#btnConfirm`; QA-011 dual no llegó a ejecutarse. El informe del runner registra `bookingSubmissionAttempted=false`, `bookingCreateRequestsObserved=0` y `businessWritesInvoked=false`. El artefacto del run contiene el informe anonimizado.
- El archivo `#html1.txt` versionado sí contiene `#btnConfirm` y `#heroServiceTitle`; el archivo Velo de Calendario 2 referencia `#html1`. La prueba demuestra que el DOM servido en esa ejecución no expuso el componente esperado; **no permite distinguir por sí sola** entre componente no instalado, contenido antiguo, ruta/versión de Editor o fallo de montaje. No cambiar el selector para convertir el fallo en PASS sin aislar primero esa causa.

### Catálogo y disponibilidad nativa de Balayage Signature

Consulta Wix Bookings V2 read-only: 94 servicios en el catálogo.

- F1 `35db5fcf-c076-4221-81bf-953481d51079`: `Balayage Signature (Degradado Natural)`, APPOINTMENT, visible, reserva online habilitada, 40 min, precio fijo 99 EUR.
- F2 `207cc0a6-514e-4f81-890f-f95fb847e541`: `F2-Balayage Signature (Degradado Natural)`, APPOINTMENT, `hidden=true`, reserva online deshabilitada, 50 min, `NO_FEE`.
- Ambos tienen los mismos tres recursos de staff y la misma policy `bac104b4-3723-4217-a2ef-e6a9d3fe500e`. La policy permite cancelación con 1.440 min y mantiene deshabilitada la reprogramación nativa individual.
- 29-12-2026, Europe/Madrid: F1 11:00–11:40 es bookable; F2 12:20–13:10 no es bookable únicamente por `bookOnlineDisabled=true`. Ambos slots ofrecen el mismo recurso ANDREA STAFF. El gap es exactamente 40 min.
- Disponibilidad nativa F1: 26-12 = 65 slots; 29-12 = 125; 31-12 = 125; 01-01, 08-01, 09-01 y 15-01 = 0. Los slots nativos de 29-12 se generan en incrementos de 5 min.
- El código versionado `src/backend/reservas.web.js::_toCustomerVisibleSlots` aplica `DTO_CONFIG.MINUTOS_INTERVALO_INICIO` (30 min en `internalConfig.js`). Esto acredita el filtro en Git, **no** que el WebMethod/HTML servido en Wix lo esté ejecutando. La aceptación Runtime queda bloqueada por la ausencia del componente en Preview.

### Histórico nativo de F1/F2

Consultas Bookings Reader V2 por serviceId, desde 2026-01-01:

- F1: 45 bookings; 44 CANCELED y 1 CONFIRMED.
- F2: 11 bookings; los 11 CANCELED.
- Al emparejar por mismo recurso y comprobar `F2.start = F1.end + 40 min`, 9/11 parejas cumplen exactamente.
- Dos secuencias F1/F2 candidatas por fecha y recurso incumplen el intervalo, pero **no se pueden certificar como parejas enlazadas**: los cuatro bookings nativos llevan el tag `INDIVIDUAL`, no exponen `pairToken` ni `extendedFields` de correlación y no hay proyección CitasF2 para confirmarlo.
  1. 24-08-2026: F1 07:00–07:40 y F2 07:40–08:30; recurso nulo en ambas; separación 0 min.
  2. 06-10-2026: F1 09:00–09:40 y F2 09:55–10:45; mismo recurso MARIAN MADRID; separación 15 min.
  Son anomalías temporales candidatas del histórico, no prueba de que el writer dual haya creado esas parejas.
- No se ha intentado reparar, cancelar, recrear ni mover ninguna reserva. Son registros cancelados; el hallazgo exige trazabilidad histórica y no autoriza cambios nativos.
- La reserva de prueba comunicada por el propietario para 29-12 a las 11:00 aparece ahora en Bookings Reader V2 como CANCELED, paymentStatus UNDEFINED, 11:00–11:40 con ANDREA STAFF. No aparece booking F2 en esa fecha/hora; no es una reserva activa ni se ha tocado.

### Proyección CMS y alertas

Lecturas consistentes Wix Data API, sin escrituras:

- `CitasF2`: 3 registros en total, los 3 con `bookingType=SIMPLE`; 0 registros DUAL_F1/DUAL_F2. Ninguno de los 11 bookingId nativos F2 consultados tiene una fila de proyección con ese bookingId.
- Esto contradice el inventario versionado en `docs/ESQUEMA_CMS.md`, que declara 12 items para CitasF2. La cifra actual es 3; actualizar la documentación canónica con la nueva lectura, no asumir que el snapshot histórico sigue vigente.
- `ControlOperativo`: 63 registros; WEBHOOK_EVENT=37, WEBHOOK_CLAIM=3, ALERT=20, RATE_LIMIT=3.
- Bookings Reader V2 devuelve 19 reservas CANCELED/PAID desde 2026-01-01. Se encontraron 19 alertas OPEN, cada una correlacionada con uno de esos 19 bookingId y con tipo `CANCELED_PAID_BOOKING_FINANCIAL_REVIEW_REQUIRED`.
- Las 19 alertas siguen abiertas. No se han cerrado ni se ha iniciado refund, devolución, compensación, actualización de proyección o conciliación financiera. Requieren revisión transaccional autorizada y evidencia de Orders/Payments antes de cualquier acción.

### Resultado y acciones pendientes

**NO-GO para aceptar reservas MVP.** Queda verificado el estado de catálogo/slots nativos de Balayage y la reserva de prueba cancelada; no queda validado el widget/Runtime, el ciclo dual completo ni la conciliación histórica.

1. Resolver las 19 alertas de reserva cancelada pagada mediante conciliación de Orders/Payments y ledger; no ejecutar reembolsos ni cerrar alertas por heurística.
2. Investigar las dos parejas históricas canceladas con gap 0/15 min y documentar origen; no modificar reservas.
3. Reconciliar CitasF2 con las 11 reservas nativas F2 y con los 3 registros actuales; preservar trazabilidad y no recrear bookings.
4. Corregir el bloqueo de Preview: comprobar el HtmlComponent `#html1`, su contenido instalado en Wix Editor y la ruta real servida. Repetir el workflow read-only solo después de corregir la causa, y verificar ambos casos simple/dual.
5. Aislar por qué Wix nativo no devuelve disponibilidad en 01-01, 08-01, 09-01 y 15-01; no cambiar agendas/horarios sin autorización.
6. Ejecutar E2E dual con escritura únicamente en entorno realmente aislado, identidad QA y gates explícitos; el workflow actual es read-only y no prueba creación, cancelación, pagos ni reprogramación.

**Límites:** no se crearon/cancelaron reservas, no se modificaron CMS, Bookings, agendas, policy, pagos, notificaciones, permisos ni publicación. No se hicieron escrituras en Wix ni se cambió la configuración fiscal.
