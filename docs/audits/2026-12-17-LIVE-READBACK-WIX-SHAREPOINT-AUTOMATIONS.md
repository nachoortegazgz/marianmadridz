# Revalidación conectada Wix, SharePoint y Automations — 17-12-2026

**Alcance:** lectura autenticada y conteos; sin escrituras Wix, Graph, Automations, Power Automate ni ACL. Sitio Wix: Marian Madrid (188bed94-177c-4bc9-a9f0-35080d874f3e), estado Draft.

## Wix CMS — inventario y conteos

Se listaron las colecciones del sitio mediante Wix Data API y se consultaron recuentos, sin leer registros personales:

| Colección | Recuento |
|---|---:|
| RawSourceOutbox | 0 |
| ControlOperativo | 128 |
| CitasF2 | 20 |
| CajaActual | 1 |
| MovimientosCaja | 1 |
| RegistrosHorariosStaff | 0 |
| HistoricoCierresZ | 1 |
| ServiciosCatalogo | 95 |
| PaquetesGestoria | No existe |

- El inventario devuelve 45 colecciones en total.
- RawSourceOutbox está presente, revisión 19, sin elementos.
- No se modificaron colecciones, permisos, índices ni elementos.
- La ausencia de PaquetesGestoria significa que no hay colección CMS con ese ID; no implica que no exista una carpeta SharePoint con nombre similar.
- Los recuentos no certifican la semántica de Runtime, la persistencia del writer ni el read-back del Outbox.

## SharePoint — sitio y bibliotecas

Sitio resuelto con la conexión delegada marian@marianmadrid.onmicrosoft.com:

- Sitio: MarianMadridCumplimiento — Marian Madrid - Archivo de Cumplimiento.
- Biblioteca canónica: MarianMadrid_RegistroFiscal.
- Drive ID canónico confirmado: b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B.
- La biblioteca Documentos sigue existiendo en el sitio, pero su raíz quedó vacía tras eliminar una carpeta duplicada del proyecto.
- No existe una acción de este conector para eliminar la biblioteca/lista completa; no se afirma que la biblioteca haya sido eliminada.

### Limpieza de contenido duplicado en Documentos

El read-back de la biblioteca Documentos encontró una única carpeta raíz 08_Auditoria_y_Trazabilidad, creada el 17-12-2026. Su único descendiente era 01_Fuentes_Atomicas_Raw, que contenía dos carpetas terminales vacías (03_Pagos_Transacciones y 06_Devoluciones_Reembolsos); ambas tenían childCount=0. No se encontraron archivos.

Con la instrucción previa del propietario de no usar y limpiar Documentos, se eliminó únicamente esa carpeta duplicada. El read-back posterior de la raíz de Documentos devolvió value=[]. No se borraron documentos de negocio ni históricos. La biblioteca permanece vacía y debe eliminarse administrativamente si el propietario mantiene esa decisión; el conector disponible no expone Delete List/Library.

### Biblioteca canónica

El listado de raíz de MarianMadrid_RegistroFiscal devuelve las ocho raíces funcionales:
01_Facturacion_Emitida, 02_Facturacion_Recibida_Proveedores, 03_Cierres_Z_Diarios, 04_Libros_Registro_AEAT, 05_Paquetes_Gestoria_Trimestral, 06_Inventario_y_Stock, 07_Laboral_RD8_2019 y 08_Auditoria_y_Trazabilidad.

No se modificaron carpetas ni permisos en la biblioteca canónica. Esta lectura de raíces no certifica ACL recursiva, herencia, grupos anidados ni permisos app-only.

## Listas técnicas PA — read-back de cinco filas sintéticas

Las cuatro listas existen y fueron leídas con Graph. Solo se devolvieron identificadores y campos técnicos mínimos:

| Lista | Filas | Evidencia |
|---|---:|---|
| MM_IntegrationEvents | 1 | PA-01, título marcado SIMULACRO E2E SIM-PA-20261217-01 |
| MM_IntegrationReconciliation | 2 | PA-02 SHAREPOINT_OBSERVATION_ONLY; PA-03 INCOMPLETE_EVIDENCE / HASH_NOT_VERIFIABLE_NO_BYTES_READ |
| MM_IntegrationDeadLetter | 1 | PA-04 OPEN / SIMULATED_503 |
| MM_IntegrationHealth | 1 | PA-05 WARNING |

- Total: cinco filas sintéticas; no contienen payload de negocio en los campos inspeccionados.
- No se modificaron ni eliminaron estas filas.
- Este read-back confirma el resultado SharePoint de la ejecución sintética documentada en 2026-12-17-POWER-AUTOMATE-PA01-PA05-SYNTHETIC-E2E.md.
- No verifica las definiciones actuales de PA-01..PA-05, owners, connection references ni run history; la administración Power Automate no está expuesta en las herramientas disponibles en esta sesión.
- No demuestra idempotencia concurrente ni ACL/índices físicos de las listas.

## Wix Automations — inventario y estado

Se consultó el catálogo de automatizaciones del sitio, y se hizo Get individual para cada ID devuelto:

- Query: 161 automatizaciones; 161 IDs distintos.
- Get: 161/161 correctos.
- Estado confirmado por Get: siete ACTIVE, 154 INACTIVE.
- Las siete activas son PREINSTALLED y tienen disableStatusChange=true o readonly=true; no se modificaron ni ejecutaron.
- La automatización de aplicación Configuración de control laboral (wix_automations-scheduled_trigger) está INACTIVE.
- Entre las siete preinstaladas activas hay automatizaciones de correo/notificación (confirmación de miembros, reset de contraseña, confirmación de suscripción, notificación Aria y correo de tarea). Su estado activo no equivale a ejecuciones recientes, pero obliga a evitar pruebas que disparen sus eventos hasta disponer de una ventana segura.
- No se lanzó Test Automation, porque ejecuta acciones reales.

## Gates que se mantienen

- RAW_SOURCE_CAPTURE_MODE=disabled
- EXTERNAL_INTEGRATION_READ_ONLY=true
- AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false
- AEAT_TPV_FISCAL_WRITES_ENABLED=false
- LEGACY_CAJAS_FISCAL_WRITES_ENABLED=false
- STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false
- RELEASE=NO-GO

- No se publicó Wix ni se sincronizó el HEAD de una PR en el Editor.
- No se activó captura RAW ni entrega Graph.
- No se ejecutó el script PnP Define-SharePointRoles.ps1 -Apply; ACL intactas.
- No se creó ni modificó ningún flow PA en esta sesión.
- No se modificaron secretos, conexiones ni automatizaciones.
- No se hizo backfill ni se tocaron históricos.

## Próximas acciones

1. Reconciliar las ramas PR #1463 y #1464 con el main actual; finalizar sus CI antes de integrar.
2. Obtener superficie administrativa de Power Automate para releer definición, owner, conexiones y run history de PA-01..PA-05; no confundir las cinco filas con una prueba de estado actual de flows.
3. Ejecutar el script ACL primero en PLAN_ONLY, revisar todas las raíces y herencia; -Apply sigue requiriendo aprobación/ventana y read-back.
4. Verificar app-only Sites.Selected y permiso efectivo del principal Wix desde una identidad autorizada; el conector delegado no lo acredita.
5. Probar Wix Preview autenticado read-only; no ejecutar Test Automation ni disparar eventos que puedan enviar correos/notificaciones.
6. Mantener captura/entrega y release bloqueados hasta completar persistencia CMS Runtime, read-back Graph SHA-256, ACL/índices y aprobación independiente.


## CitasF2 frente a Bookings Reader V2 — divergencia crítica (solo lectura)

Se revalidaron las 20 proyecciones CitasF2 mediante Wix Data API y los 20 IDs mediante Bookings Reader V2. La consulta de CMS proyectó únicamente bookingId, bookingStatus, paymentStatus, recordNature y meta; la consulta nativa devolvió solo booking.id, booking.status y booking.paymentStatus. No se leyeron contactDetails, órdenes ni transacciones.

| Estado | CitasF2 | Bookings nativo |
|---|---:|---:|
| CONFIRMED | 17 | 0 |
| PENDING | 3 | 0 |
| CANCELED | 0 | 20 |
| NOT_PAID | 17 | 14 |
| EXEMPT | 1 | 1 |
| PENDING_LEDGER | 2 | 0 |
| PAID | 0 | 2 |
| UNDEFINED paymentStatus | 0 | 3 |

- 20/20 IDs existen en Bookings Reader V2 y los 20 están nativamente CANCELED; 20/20 proyecciones están desincronizadas (17 CONFIRMED→CANCELED, 3 PENDING→CANCELED).
- Cinco divergencias de paymentStatus; dos bookings nativos PAID conservan PENDING_LEDGER en CitasF2. Deben conciliarse financieramente por separado y relacionarse con issue #416; la cancelación no implica reembolso ni asiento.
- recordNature: 3 PRUEBA y 17 vacío. No hay meta.nativeStatusReconciliation en ninguna de las 20 filas.
- ControlOperativo: 128 filas, 19 WEBHOOK_EVENT; BOOKING_CREATED=10, BOOKING_CONFIRMED=7, ORDER_REFUND_STATUS_UPDATED=1, BOOKING_RESCHEDULED=1; 0 marcadores BOOKING_CANCELED correlacionados con los 20 IDs.
- El sitio permanece Draft. El handler BOOKING_CANCELED y el cron reconcileMissingConfirmedBookingProjections existen en código, pero no hay evidencia de Runtime publicado, entrega de eventos o ejecución del cron.
- El cron es mutador: actualiza CitasF2 y puede crear alertas. No se ejecutó manualmente ni se disparó ningún evento. No se corrigió CMS, no se reinyectaron webhooks y no se tocaron bookings nativos, pagos, movimientos ni ledgers.
- Aunque el propietario ha declarado que los registros del sitio Draft son sintéticos, 17 filas carecen de recordNature y dos casos muestran pago nativo PAID. No se hará una reparación manual hasta completar identificación por fila y conciliación financiera independiente.

Seguimiento: issue #523 (P1). Mantener RELEASE NO-GO.


## Revalidación conectada adicional — 17-12-2026 (solo lectura)

### RawSourceOutbox

- Wix Data API Get Data Collection: revisión 19, colección NATIVE, 35 campos, 0 elementos.
- Permisos nativos: insert/update/remove/read = ADMIN.
- `serialized`: TEXT, required, encrypted=true, immutable=true.
- `payload`: OBJECT, required, encrypted=false; el contrato de productor guarda solo un puntero/checksum, no el payload fuente.
- No se ejecutó insert, update, replay ni limpieza. La lectura no demuestra el comportamiento de `auth.elevate` ni la persistencia del writer en Wix Runtime.

### Reproducción de issue #523

- CitasF2: revisión 61, 20 filas, 20 bookingId únicos. `bookingStatus`: 17 CONFIRMED, 3 PENDING. `paymentStatus`: 17 NOT_PAID, 1 EXEMPT, 2 PENDING_LEDGER. `recordNature`: 3 PRUEBA, 17 sin valor. `meta.nativeStatusReconciliation`: 0 filas.
- Bookings Reader V2: 20/20 IDs correlacionados; 20 CANCELED. Estados de pago nativos: 14 NOT_PAID, 1 EXEMPT, 2 PAID, 3 UNDEFINED.
- Divergencia de estado: 20/20. Divergencia de pago: 5 filas. No se leyeron contactos, órdenes ni transacciones.
- La API Bookings Reader V2 expone `createdDate` y `updatedDate`, pero no una fecha de cancelación independiente. No inferir el momento de cancelación a partir de `updatedDate`.
- No se ejecutó `reconcileMissingConfirmedBookingProjections`, no se reinyectaron eventos y no se modificaron reservas, proyecciones, pagos, compensaciones ni ledgers. Issue #523 sigue abierta P1.

### Estado de integración

- `main`: `d34dafd874b0b9861b6fcea5d9a32612cc0de35f`.
- PR #1463: abierta en Draft, 34 archivos respecto a main y sin divergencia de base; los checks del HEAD actual están en curso. Los checks SUCCESS de HEADs anteriores no acreditan el HEAD actual. Sigue pendiente Wix Preview E2E autenticado y sincronización del código en Editor.
- PR #1473, #1468, #1464 y #1472 fusionadas. #1467 cerrada sin merge.
- La biblioteca Documentos permanece presente y vacía. El script PnP de reciclaje está integrado, no ejecutado y requiere confirmación operativa de dependencias y retención.
- Gates de escritura RAW y externa permanecen deshabilitados; RELEASE NO-GO.


### ControlOperativo — correlación de eventos de las 20 proyecciones

- 128 filas leídas; 20 bookingId únicos en CitasF2.
- 14/20 bookingId tienen al menos un marker correlacionado; 25 filas correlacionadas: BOOKING_CREATED=10, BOOKING_CONFIRMED=7, BOOKING_RESCHEDULED=1 y 7 filas sin eventType clasificable.
- BOOKING_CANCELED correlacionados=0.
- Los 6 bookingId restantes no tienen marker correlacionado en el conjunto leído.
- Esto acredita ausencia de marker de cancelación, no demuestra si Wix no emitió el evento, si no estaba registrado el handler o si el handler falló antes de persistir. La causa requiere inspección del Runtime/registro de eventos y logs en Wix Classic.


### Destino RAW en código — inspección de main

- `src/backend/exports/sharePointGraph.js` fija `TARGET_LIBRARY_NAME = MarianMadrid_RegistroFiscal`, IDs canónicos de sitio/drive y `RAW_LIBRARY_NAME = TARGET_LIBRARY_NAME`.
- `RAW_CANONICAL_ALLOWED_PATHS` solo permite subárboles bajo raíces 08, 06 y 07. No aparecen `RAW_QA_SITE_ID`, `RAW_QA_DRIVE_ID` ni un destino de biblioteca `Documents` en el backend.
- `SYNTHETIC_QA_ROOT = _QA_SINTETICO` permanece como ruta heredada exclusiva de C3; el comentario de código indica expresamente que RAW no la usa. C3 sigue fuera de alcance y bloqueada.
- Los valores de Secrets Manager no se han leído. Los IDs constantes canónicos y el nombre de biblioteca no demuestran que los secretos Runtime, el token app-only o el grant efectivo estén correctos. `EXTERNAL_INTEGRATION_READ_ONLY=true` y `RAW_SOURCE_CAPTURE_MODE=disabled` permanecen activos.


### Modelo de ejecución Wix Editor — bloqueo de Runtime

Documentación oficial vigente consultada:
- [Events](https://dev.wix.com/docs/overview/backend-services/events): Velo backend event handlers de Wix Editor/Wix Studio solo se disparan en el sitio publicado, no en Preview.
- [Test Site Considerations](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/testing-monitoring/test-sites/test-site-considerations): el handler del Test Site requiere que el sitio se haya publicado al menos una vez. La revisión Test Site y la publicada comparten una única base de colecciones CMS.
- [Recurring Tasks](https://dev.wix.com/docs/overview/backend-services/recurring-tasks): scheduled jobs solo se ejecutan en la revisión publicada; los jobs de la revisión Test Site no corren.

GetSiteContext actual: Editor, Velo enabled, Status Draft, updated 15-12-2026. El dominio público `www.marianmadrid.es` devuelve una página pública indexada, lo que acredita que el sitio se publicó al menos una vez; el estado Draft describe la revisión actual del editor y no prueba ausencia de una revisión publicada. No se ha verificado que exista actualmente una revisión Test Site ni su exposición. La falta de markers/cron en este estado no demuestra un defecto del handler. No publicar ni ejecutar escrituras en Test Site: sus colecciones CMS no están aisladas de la revisión publicada. Verificar en Release Manager que existe una revisión Test Site y su exposición; no asumir que CMS Sandbox aísla Test Site, ya que Wix documenta una única base compartida. Mantener el reconciliador sin ejecutar.


### Read-back de raíces y evidencia sintética en SharePoint — 17-12-2026

- Sitio canónico resuelto con la conexión `marian@`; drives enumerados: `MarianMadrid_RegistroFiscal` y `Documentos`.
- La raíz de `Documentos` devolvió 0 elementos. La raíz de `MarianMadrid_RegistroFiscal` devolvió las ocho raíces funcionales aprobadas.
- En `08_Auditoria_y_Trazabilidad` hay cuatro carpetas y nueve archivos: dos `MM_QA_PERMISSION_PROBE*` y siete `SIM-E2E-20261217-01-*`. Se leyeron solo nombres/tipos/tamaños; no se descargó ni inspeccionó contenido. No se movieron ni eliminaron.
- `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw` contiene los ocho dominios. `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw` contiene `Movimientos_Fuente`. `07_Laboral_RD8_2019` contiene `01_Fuentes_Atomicas_Raw` y `2026`.
- No se encontró una carpeta `_QA_SINTETICO` en la raíz de la biblioteca. La presencia de ficheros de evidencia bajo 08 no demuestra que tengan ACL aislada ni que sean entregas RAW.
