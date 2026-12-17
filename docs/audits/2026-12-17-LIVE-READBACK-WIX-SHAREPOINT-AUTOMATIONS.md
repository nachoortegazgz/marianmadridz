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
