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

#### Diagnóstico estático adicional de H4 (sin lectura del CMS LIVE)

En el código versionado, `src/pages/Calendario de reservas 2.q39h6.js` selecciona `getCertifiedDualSlots()` únicamente cuando `serviceAllowsCombine(currentService)` es verdadero. En caso contrario llama a `getAvailableSlots()`. El backend `_getCertifiedDualSlotsInternal()` vuelve a decidir si consulta F2 a partir de `ServiciosCatalogo.allowCombine`; si es falso, devuelve slots simples F1. La asignación de una booking policy con nombre «Fases F1/F2 vinculadas» no sustituye este campo de configuración del catálogo.

Por tanto, una causa concreta que debe comprobarse primero es que los 24 servicios tengan la política nativa asignada pero `ServiciosCatalogo.allowCombine` esté false/no normalizado, o que `linkedPhases`/duraciones no correspondan. No se afirma que esto ocurra: no se ha leído el registro LIVE.

**Lectura de solo consulta necesaria para confirmar:** para Balayage Signature y los 24 servicios afectados, leer desde la fuente propietaria `ServiciosCatalogo` los campos `serviceId`, `allowCombine`, `linkedPhases`, `clientHidden`, `phase1Duration`, `exposureDuration`, `phase2Duration` y `totalDuration`; contrastarlos con la ficha F2 enlazada y con la asignación de policy nativa. Si `allowCombine=true`, correlacionar logs `[dual] disponibilidad F1/F2 consultada` y `[dual] no se pudieron formar pares F1+F2` para conocer los contadores de F1/F2, recursos comunes y descartes por gap exacto.

**Riesgo estático adicional:** `_sanitizeSlotsForWidget()` permite serializar un elemento con `slotF2=null`; por sí solo no garantiza que un servicio marcado como dual llegue al widget con las dos fases. Antes de endurecerlo hay que verificar los contratos de servicios simples, recomendaciones y los resultados de `processDualBooking`, para evitar regresiones. Criterio final: si `currentService.allowCombine=true`, el widget debe exigir una pareja F1/F2 válida y no presentar F1 aislada como tratamiento dual.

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
- Rama: `main` (HEAD observado: `7dcc8f4eca81d903a45d1791ada15caee1860bd3`)
- SHA: `915401796081cdbe79299c884ce9798bfc360505`
- `src/backend/reservas.web.js` — `_toCustomerVisibleSlots`, `getCertifiedDualSlots`, `getAvailableSlots`.
- `src/backend/internalConfig.js` — `SLOT_SEARCH.DIAS_LIMITE = 15`, `DTO_CONFIG.MINUTOS_INTERVALO_INICIO = 30`.
- `src/backend/booking/bookingCore.js` y `bookingSaga.js` — creación/validación de pareja F1/F2 y persistencia.
- `src/backend/bookingPolicyConfig.js` — ventana de reprogramación de 1.440 minutos.
- `docs/WIX-DEVELOPMENT-CONTRACT.md`, `docs/PROJECT-CANON.md`, `docs/E2E-RESERVAS-MATRIZ.md`.

**Estado de este lote:** documentación de hallazgos propuesta; no se modificó Wix, CMS, reservas, pagos ni configuración productiva. No se ejecutaron pruebas Runtime adicionales.

## Revalidación read-only de configuración Wix — 2026-12-24

### Fuentes y método

- Wix GetSiteContext del sitio Marian Madrid.
- Wix Data API `POST /data/v2/items/query` sobre `ServiciosCatalogo`, con `consistentRead=true`, campos allowlisted y paginación offset; 95 registros devueltos.
- Wix Bookings V2 Get Service para F1 y F2 de Balayage Signature, solicitando `STAFF_MEMBER_DETAILS` y `RESOURCE_DETAILS`.
- Todas las operaciones fueron GET/consulta. No se modificaron CMS, Bookings, horarios, políticas, pagos ni permisos.

### Resultado comprobado

| Campo | Catálogo propio F1 | Bookings V2 F1 | Bookings V2 F2 |
|---|---:|---:|---:|
| Identidad | Balayage Signature | `35db5fcf-c076-4221-81bf-953481d51079` | `207cc0a6-514e-4f81-890f-f95fb847e541` |
| Duración | 50 min (`phase1Duration`) | 40 min | 50 min |
| Exposición | 40 min | — | — |
| Fase 2 | 50 min (`phase2Duration`) | — | — |
| Total catálogo | 130 min | — | — |
| Online | `allowCombine=true` | Habilitado | Deshabilitado |
| Visibilidad | `clientHidden=false` | Visible | Oculto |
| Relación | `linkedPhases` apunta al ID nativo F2 | — | Coincide |
| Staff | — | Los tres IDs configurados | Los mismos tres IDs |

El servicio nativo F2 es `NO_FEE`, hidden y no reservable online, coherente con la invariancia F2 auxiliar. F1 usa precio fijo de 99 EUR. Ambos comparten la política «Política de Reservas — Fases F1/F2 vinculadas».

La política consultada tiene: reserva anticipada máxima de 21.600 minutos (15 días), margen mínimo de 480 minutos (8 horas), cancelación de 1.440 minutos (24 horas), reprogramación deshabilitada y penalización de cancelación deshabilitada.

### Hallazgo nuevo y corrección de hipótesis

1. La hipótesis anterior de que `ServiciosCatalogo.allowCombine` estuviera false/no configurado no se cumple en Balayage Signature: el valor es boolean `true`, `linkedPhases` es válido y coincide con el servicio F2 nativo.
2. Sí existe una desalineación: `ServiciosCatalogo.phase1Duration=50` frente a los 40 minutos de duración nativa F1. La duración F2 coincide (50 minutos) y la exposición está definida en 40 minutos.
3. No se atribuye todavía a esa diferencia la ausencia de `nestedSlots`: el código actual calcula el inicio exacto de F2 como `F1.localEndDate + exposureDuration`. Debe comprobarse qué slots F2 devuelve Wix y por qué se descartan.
4. GetSiteContext devuelve el sitio en estado **Draft**, lo que contradice la evidencia previa de Published. No se declara que el código de GitHub esté sincronizado con el sitio publicado ni que el Runtime observado corresponda al HEAD actual.

### Decisión de seguridad

No corregir automáticamente `phase1Duration` ni ningún servicio del catálogo: hay que comparar los 24 servicios duales y validar el contrato de duraciones antes de cambiar datos compartidos LIVE. No habilitar F2 online, no activar reprogramación nativa, no cambiar políticas, no realizar más reservas y no probar checkout con pagos reales.

**Certeza:** configuración actual de tenant leída directamente; disponibilidad dual, persistencia de F2 y flujo E2E siguen NOT RUN. El siguiente paso es obtener la evidencia diagnóstica de slots F1/F2 y descartes en una ejecución controlada sin efectos de negocio.
