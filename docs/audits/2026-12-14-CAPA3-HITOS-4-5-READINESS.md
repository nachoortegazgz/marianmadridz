# Capa 3 — evaluación de cierre de Hitos 4 y 5

Fecha: 2026-12-14
Base revisada: `main` en `11fe82a2b64a83b23fbfe067d36fb1dcee9ee264`.

## Resultado

**NO-GO para declarar Hitos 4 y 5 completados.** Este informe evita convertir verificaciones de código en afirmaciones de runtime o tenant no demostradas.

## Evidencia comprobada

- `src/backend/jobs.config` usa `Europe/Madrid`; no contiene un job RAW recovery.
- `src/backend/exports/rawSourceRecoveryAdmin.web.js` ya tiene una recuperación manual, pero usa `Permissions.Admin`, no la superficie SiteMember + staff + manager solicitada.
- `runRawSourceRecoveryWithLock` implementa el lock CAS con propietario, renovación y liberación condicionada.
- `recoverPendingRawSourceEvents` limita por parámetro, emite eventos inmutables de intento/resultado y exige read-back verificado. La reserva original no se modifica.
- `rawSourceWriter.js` devuelve `NOT_QUEUED` con `EXTERNAL_INTEGRATION_READ_ONLY` salvo el modo sintético expresamente habilitado. La captura está deshabilitada por defecto.
- El mapa oficial sitúa las fuentes operativas bajo las raíces 05/06/07/08; el propio documento declara que no existe `_QA_SINTETICO` en ninguna de esas raíces.
- `scripts/m365/Provision-MarianaMadridRawQaTree.ps1` apunta a un SiteId QA antiguo y a un DriveId cuyo nombre esperado es `Documents`. No es el sitio/biblioteca canónicos.
- Los identificadores canónicos del repositorio están en `scripts/m365/Provision-MarianaMadridFiscalFolders.ps1`: SiteId `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`; DriveId `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`; biblioteca `MarianMadrid_RegistroFiscal`.

## Bloqueos que impiden completar con seguridad

1. **Cron RAW:** programarlo con el gate cerrado solo produce ejecuciones bloqueadas. Abrir la recuperación HTTP exigiría cambiar la política de seguridad y el gate de runtime; no se hace. Antes de programarlo como activo, el worker debe demostrar gate fail-closed antes de cualquier acceso/transporte, lock CAS, lote <=25 y liberación por propietario. Mientras el gate siga cerrado, el job debe permanecer deshabilitado o ser explícitamente observacional.
2. **Consola Marian:** falta la comprobación de staff colaborador en el método existente y la autorización debe mantener `requireMarianManager`. La interfaz HTML/bridge no se puede modificar a ciegas: requiere inspeccionar y validar el documento HTML real y su contrato `version:1`, `nonce`, `bridgeId`. El controlador de página actual solo cablea acciones C3.
3. **Productores:** no se han conectado reservas, TPV, cierres, fichajes ni snapshots a `rawSourceWriter`. Hacerlo requiere payloads fuente canónicos, claves de idempotencia, rutas del mapa y pruebas de no-regresión best-effort por productor. El núcleo AEAT no debe modificarse.
4. **VerifyOnly / Sites.Selected:** el script debe usar los IDs canónicos anteriores, comprobar en modo estrictamente GET las cuatro raíces y sus subárboles QA, y comprobar la concesión efectiva de la aplicación mediante su ClientId. El grant de `Sites.Selected` no se puede inferir de scopes delegados ni del nombre del sitio; la comprobación debe fallar cerrada si la aplicación no aparece con rol suficiente.
5. **Round-trip E2E:** los tests unitarios actuales cubren outbox, recuperación, lock y transporte en suites separadas. No se ha demostrado todavía una prueba integrada única Productor → reserva → lock → Graph mock → read-back SHA-256 → recibo inmutable → cuarentena.

## Invariantes preservados

- `EXTERNAL_INTEGRATION_READ_ONLY=true` permanece como gate de producción; no se ha cambiado en esta rama.
- No se ha habilitado cron RAW ni se ha realizado ninguna escritura en Wix CMS, SharePoint o Power Automate.
- No se han modificado los módulos oficiales AEAT ni `services/aeat_validator/`.
- No se ha cambiado ACL ni se han cargado secretos.

## Acciones humanas exactas pendientes en M365 / Wix

1. Ejecutar el script corregido con `-VerifyOnly` desde una sesión PowerShell 7 autenticada en el tenant correcto, una vez incorporado el ClientId de la aplicación de integración.
2. Confirmar que existen `_QA_SINTETICO` y los subárboles autorizados bajo 05, 06, 07 y 08; si faltan, aprobar/provisionar las carpetas mediante un cambio separado y auditado.
3. En Entra ID, verificar el permiso de aplicación `Sites.Selected` y conceder explícitamente acceso al sitio canónico `MarianMadridCumplimiento` con el rol mínimo requerido; guardar evidencia del grant efectivo.
4. En Wix Secrets Manager, cargar/validar el ClientId, TenantId y ClientSecret de la aplicación autorizada. No copiar secretos al repositorio ni al chat.
5. Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true` hasta que ACL, subárbol QA, round-trip sintético, idempotencia, cuarentena y aprobación operativa estén verificados.

## Decisión

No declarar CAPA 3 completada en runtime. Hitos 1–3 siguen siendo el alcance integrado previamente verificado; Hitos 4–5 permanecen abiertos hasta resolver los bloqueos anteriores y obtener CI verde sobre la implementación real.


## Progreso de implementación en PR #1356 (revisión posterior)

Se añadieron cambios de ingeniería en la misma rama:

- `recoverRawSourceOutboxJob` en `crons.js`, programado cada dos horas. El gate `EXTERNAL_INTEGRATION_READ_ONLY === true` se comprueba antes de construir el adaptador, leer CMS, tomar el lock o invocar Graph. Si está cerrado, retorna `BLOCKED_READ_ONLY`. Cuando el gate se habilite mediante una decisión separada, el worker usa lock CAS/fencing y lote máximo 25.
- `exportService.web.js`: consulta de métricas de pendientes, entregados y cuarentena; recuperación manual limitada a 25. Ambas operaciones exigen identidad de colaborador y rol ADMIN/GESTION además de `requireMarianManager`. La recuperación retorna BLOCKED antes de cualquier acceso al outbox mientras el gate está cerrado.
- `ZONA MARIAN.gn7mx.js` y `#htmlAdmin.txt`: controles y mensajes de bridge v1 para métricas y recuperación, conservando el nonce y bridgeId gestionados por `createWidgetBridge`.
- `Provision-MarianaMadridRawQaTree.ps1`: reescrito con IDs canónicos, biblioteca exacta y `-VerifyOnly` GET-only; la verificación exige ClientId y busca el grant efectivo de aplicación con rol write/owner en las cuatro raíces QA.
- `rawSourceRecovery.e2e.offline.test.mjs`: prueba integrada con productor sintético, reserva inmutable, lock, Graph simulado, SHA-256, recibo y cuarentena; añadida a Layer 2.

### Estado residual — no ocultar

- No se conectaron aún los productores reales de reservas, TPV, cierres, fichajes ni snapshot fiscal. Esos puntos requieren seleccionar eventos de negocio canónicos, claves de idempotencia y fixtures de no-regresión por dominio. El helper RAW no debe añadirse a un camino de negocio sin esas pruebas.
- La consola permite métricas y recuperación, pero no reprocesa cuarentena. Reprocesar requiere crear un nuevo evento vinculado al original, nunca editar la reserva ni levantar la cuarentena sin corregir la causa.
- `-VerifyOnly` no se ha ejecutado en el tenant; no hay evidencia de subárboles QA ni de grant Sites.Selected efectivo.
- No se ha cargado ni validado ningún secreto en Wix.
- El cron queda programado pero inerte bajo el gate actual. No habilita escrituras ni demuestra Graph Runtime.

**Por tanto, el alcance de esta PR es una implementación parcial segura y verificable; todavía no autoriza declarar Capa 3 completada.**


## Revalidación de estado y CI — PR #1357 (2026-12-14)

La implementación parcial descrita arriba se encuentra ahora en la PR #1357 (rama `feat/capa3-hitos-4-5-clean-20261214`), HEAD `4658572102f7a089272c016f029db568dfde52cf`. La revisión de workflows asociados a ese SHA confirma:

- Backend offline quality gates, run `49193591985`: SUCCESS. Layer 1, Layer 2, suite offline completa, pruebas P0 modificadas, verificadores SDK Wix y ESLint finalizaron SUCCESS.
- Secret scanning full-history, run `49193591944`: SUCCESS.
- SharePoint PowerShell syntax, run `49193591927`: SUCCESS.
- Documentation quality, run `49193591939`: SUCCESS para los enlaces Markdown cambiados; el chequeo global aparece SKIPPED.
- `npm audit` y la carga del informe aparecen SKIPPED en el workflow; no se declara auditoría de dependencias limpia.

Esta evidencia sustituye las menciones históricas a PR #1356 como rama vigente. La PR #1357 sigue abierta y Draft, no está fusionada.

### Pendientes que siguen siendo bloqueantes

1. Productores reales: no hay llamadas conectadas desde handlers Bookings/eCommerce, TPV/caja, fichajes o snapshots al writer RAW. El inventario P0-01 identifica los hechos fuente, pero no autoriza copiar DTOs sin minimización/whitelist, clasificación de PII, claves idempotentes por revisión y pruebas de no-abort. El gate actual y el modo disabled se mantienen.
2. Reproceso de cuarentena: no existe aún un comando de replay. La cuarentena actual suprime la reserva original sin mutarla; un replay seguro debe insertar un evento nuevo enlazado y tener idempotencia independiente, revisión de causa, autorización, prevención de doble envío y pruebas de concurrencia. No se simula con una recuperación normal.
3. M365: el script `-VerifyOnly` no se ha ejecutado en el tenant con ClientId real. No existe evidencia nueva del grant efectivo `Sites.Selected` ni de los subárboles QA.
4. Wix: no se ha validado en runtime el job, los secretos Graph ni la entrega CMS/Graph. La colección/outbox y las rutas QA físicas requieren comprobación viva antes de cualquier round-trip.
5. Cron: el código está programado pero retorna `BLOCKED_READ_ONLY` mientras el latch siga activo. No es una automatización operativa ni debe habilitarse por el mero hecho de pasar CI.

**Decisión vigente: NO-GO para cierre completo de Capa 3 y NO-GO para producción.** La validación CI offline de la implementación parcial es satisfactoria, pero no sustituye las pruebas físicas ni los controles externos. No cambiar `EXTERNAL_INTEGRATION_READ_ONLY=true`, `RAW_SOURCE_CAPTURE_MODE="disabled"`, ni el núcleo AEAT.


## Comprobación externa SharePoint en vivo — solo lectura (2026-12-14)

Se usó la conexión delegada Microsoft SharePoint asociada a `marian@marianmadrid.onmicrosoft.com` para resolver el sitio y enumerar la biblioteca, sin crear, modificar ni eliminar elementos.

### Identidad y biblioteca resueltas

- Sitio: `MarianMadridCumplimiento`, URL `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`.
- Tenant observado: `f1524d4e-8509-4e25-b280-dc69d338c1f5`.
- Biblioteca encontrada: `MarianMadrid_RegistroFiscal`; DriveId coincide exactamente con el ID canónico registrado en el proyecto: `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.
- La biblioteca `Documentos` también existe, pero no es el destino canónico.

### Hallazgos estructurales

- La enumeración del raíz devuelve seis carpetas: `01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `06_Inventario_y_Stock` y `08_Auditoria_y_Trazabilidad`.
- No aparecen en el raíz las raíces `05_Paquetes_Gestoria_Trimestral` ni `07_Laboral_RD8_2019`. Los intentos de lectura directa devuelven 404 `itemNotFound`.
- En `08_Auditoria_y_Trazabilidad` existe `01_Fuentes_Atomicas_Raw` y las ocho carpetas de dominio previstas (`01_Reservas`…`08_Documentos`), pero todas muestran `childCount: 0`.
- En `06_Inventario_y_Stock` existe `03_Fuentes_Atomicas_Raw/Movimientos_Fuente`, también vacía.
- Las cuatro ubicaciones `_QA_SINTETICO` comprobadas bajo las raíces previstas no existen (404). No se crearon durante esta comprobación.

### Permisos: alcance de la evidencia

Graph delegated permite listar entradas de permisos visibles en la biblioteca y en el RAW root, pero la respuesta no expone roles efectivos legibles (roles vacíos) ni el grant de aplicación `Sites.Selected`. Por tanto, esta conexión no acredita el permiso de aplicación `write` que requiere el proceso automatizado. La prueba `-VerifyOnly` con ClientId real y consulta de permisos de aplicación sigue pendiente.

### Decisión operativa

La conexión delegada, el sitio y la biblioteca canónica están confirmados; la estructura física aún no cumple el mapa de ocho raíces y no existen subárboles QA en las rutas consultadas. **NO-GO** para round-trip RAW físico, cron, captura productiva y cierre de Capa 3. No se han realizado escrituras. No crear raíces ausentes ni carpetas QA fuera del script aprobado; primero resolver la discrepancia del mapa y ejecutar la verificación de grant de aplicación con identidad/ClientId autorizados.


## Reconciliación Wix Runtime/CMS — lectura real del sitio (2026-12-14)

Se resolvió el sitio Wix `Marian Madrid Peluquería y Estética` mediante la cuenta conectada `nach`, siteId `188bed94-177c-4bc9-a9f0-35080d874f3e`. Contexto del sitio: Draft, Premium, Velo enabled, zona `Europe/Madrid`, EUR; última actualización visible del sitio: 2026-12-09 16:28. No se ha demostrado que el HEAD Git de la PR esté publicado ni desplegado en Runtime.

La API oficial CMS Data Collections, en lectura, devolvió 45 colecciones. Entre ellas:

- `RawSourceOutbox` existe físicamente; revisión `19`, tipo `NATIVE`, nombre `RAW Source Outbox — eventos originales`.
- Campos clave presentes: `eventKey`, `eventId`, `serialized`, `contentChecksum`, `environment`, `status`, `relativePath`, `fileName`, `idempotencyKey`, `payload`, `deliveryStatus`, `deliveryAttempts`, `transportItemId`, `testRunId` y metadatos de fuente.
- `serialized` está marcado `encrypted: true`; `payload` y metadatos están sin cifrar. El código debe seguir guardando únicamente el puntero/checksum no sensible en `payload` y el envelope completo en `serialized`.
- Permisos efectivos declarados por la colección: insert/update/remove/read = `ADMIN`. Es un ACL de colección de Wix CMS; no demuestra que los WebMethods/runtime tengan el contexto efectivo ni que el writer pueda operar con su identidad. Tampoco equivale a permisos Graph/SharePoint.
- También existen las colecciones `CitasF2`, `ControlOperativo`, `MovimientosCaja`, `RegistrosHorariosStaff` y `TransaccionesTPV`, con esquemas devueltos por la API.

**Corrección de evidencia previa:** la frase histórica de auditoría que afirmaba que la colección `RawSourceOutbox` faltaba en CMS queda supersedida por esta comprobación directa. La existencia de la colección y su esquema sí están confirmados; la existencia de registros, permisos efectivos en Runtime, wiring de productores y round-trip siguen sin acreditarse. No se creó ni modificó ninguna colección o elemento.

### Estado Wix/SharePoint consolidado

- Wix: el sitio correcto está resuelto, pero figura Draft y no se probó publicación/deploy ni secretos en Runtime. No leer ni exponer valores de secretos; su validación requiere comprobación de presencia/uso desde un entorno autorizado y prueba controlada sin revelar contenido.
- SharePoint: sitio y biblioteca canónica confirmados por lectura; raíces físicas 05 y 07 y carpetas QA siguen ausentes en las rutas consultadas; RAW domain folders existentes están vacías. Grant de aplicación `Sites.Selected: write` sigue sin evidencia.
- No se ejecutó ninguna escritura Wix o SharePoint. Se mantienen los gates de solo lectura y captura deshabilitada.

**NO-GO** para cron activo, captura productiva, entrega Graph, replay de cuarentena y cierre de Capa 3 hasta que las comprobaciones de identidad/permisos, despliegue, productores y round-trip se completen.


### Verificación de registros CMS RAW (solo lectura)

Se ejecutó `POST /wix-data/v2/items/query` sobre `RawSourceOutbox`, con `paging.limit=1`, selección limitada de metadatos y `returnTotalCount=true`. Resultado: `total=0`, `count=0`, sin siguiente página. No se descargó ni expuso ningún payload y no se realizaron escrituras.

Esto confirma que la colección existe y su esquema está provisionado, pero está vacía: no hay reservas RAW persistidas ni recibos/eventos de recuperación en CMS. Es consistente con que no se ha conectado ningún productor Runtime y con que los gates siguen cerrados. No confundir la prueba de existencia de colección con una prueba de captura, recuperación o entrega.
