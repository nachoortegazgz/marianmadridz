# STATE-NOW — estado consolidado

> **Snapshot GitHub revalidado — 2026-12-23 (posterior a la reconciliación documental anterior).** Esta cabecera sustituye cualquier afirmación histórica inferior sobre HEAD, PR abiertas, estado de #1620/#1622 y checks de main. No actualiza ni renueva las lecturas Wix CMS/Automations históricas que se describen más abajo.

- Repositorio: `nachoortegazgz/marianmadridz`; rama predeterminada: `main`.
- HEAD vivo de `main`: `c58c6938c3771df0acd290097914ac4ebe886fc0` (commit `docs: reconcile pending PRs without overlap`).
- PR abiertas: **0** en la consulta GitHub actual. PR #1620: **CLOSED, no merge** (2026-12-23 00:50:51Z). PR #1622: **CLOSED, no merge** (2026-12-23 00:52:36Z). Ninguna de sus ramas se integra en el HEAD actual.
- Issues abiertas: **31** en la consulta actual; entre las prioritarias siguen abiertas #1616 (autorización TPV), #1403 (registros QA CMS no conformes), #525 (serialización/CAS de CajaActual), #520 (automatizaciones activas), #1212/#1210/#1204 (entorno y lifecycle de reservas duales), #210 (protección de main) y #173 (exportación Wix → SharePoint).
- Checks observados sobre el SHA exacto `c58c6938c3771df0acd290097914ac4ebe886fc0`: **Backend quality gates — SUCCESS** (run `51213028067`, completado 2026-12-23 00:56:02Z) y **Markdown local links — SUCCESS** (run `51213028192`, completado 2026-12-23 00:55:02Z). Estos checks no acreditan Runtime Wix, tenant, E2E, publicación ni aceptación comercial.
- La rama `main` figura **sin protección activa** en la respuesta de GitHub (`protected=false`, checks requeridos no configurados). No se cambió esta configuración; issue #210 permanece abierta. Su modificación requiere autorización específica por afectar a la gobernanza del repositorio.
- Wix Site Context consultado en esta intervención: Marian Madrid, ID `188bed94-177c-4bc9-a9f0-35080d874f3e`, estado **Draft**, Wix Editor clásico, Velo habilitado, zona horaria `Europe/Madrid`; no se publicó ni desplegó.
- La lectura actual de GitHub no vuelve a validar los recuentos CMS, las automatizaciones ni los permisos Runtime descritos en el cuerpo histórico de este documento. Mantener sus límites de evidencia y ejecutar nueva lectura de tenant antes de cualquier QA con escrituras.
- Decisión de seguridad: no alterar guards TPV, reservas, datos CMS, pagos, cierres, automatizaciones, secretos, permisos, AEAT, Graph ni SharePoint durante esta reconciliación. Mantener RELEASE **NO-GO**.

---

**Última reconciliación:** 2026-12-23. **Fuentes:** GitHub main/PR/checks; Wix Site Context; Wix CMS Data Items API v2; Wix Automations V2. Consultas de tenant realizadas en solo lectura.

## GitHub y CI

- **Base main previa a PR #1629:** `67a467e6ce0e5ee81e90218dbe7f8dcfd1930f38`.
- **PR #1617:** MERGED (squash) en `93577e83501f0cb7d5d2179ae0d78349daad9a86`. Consolida el estado canónico y la auditoría TPV; no acredita Runtime.
- **PR #1619:** MERGED (squash) en `127e4c72476565ad96a977eda7107f0034856020`. Añade el dossier técnico fechado y actualiza el índice.
- **PR #1625:** MERGED (squash) en `dd872bdbd955aa65c98d228d48abb39aec2b7b72`. Reutiliza el contexto de autorización staff para atribución TPV, ajusta el envelope de `orders.searchOrders` y acota el read-back de pago. Post-merge: Backend run `51208731445` y Wix platform guards run `51208731427`, ambos SUCCESS; no acredita Runtime.
- `main` avanzó después por `80fd8741f0d7d4c8789d2d303e697c2b1f294070`, `c9763b3e82ac0e24d076afc96f02ec80b5623200` y el HEAD actual `67a467e6ce0e5ee81e90218dbe7f8dcfd1930f38`. CI post-merge del HEAD actual: Backend run `51210214995` y Wix platform guards run `51210215047`, ambos SUCCESS.
- **PR #1622:** OPEN; su rama de trabajo está divergida respecto al HEAD actual de `main`. No integrar sin reconciliar el diff y repetir CI sobre una base actualizada.
- **PR #1629:** MERGED (squash) en `3db246bc4d11b262818ad289a4d1dc3a50629b29`. Elimina la segunda ejecución redundante de ESLint y actualiza este estado; CI post-merge: Documentation run `51210982152` y Backend run `51210982184`, ambos SUCCESS.
- **CI post-merge sobre el SHA exacto de main:** Backend quality gates SUCCESS (2026-12-22 23:30:52Z); Markdown local links SUCCESS (2026-12-22 23:29:44Z); Documentation quality workflow SUCCESS. No hay evidencia Runtime por estos checks.
- **PR #1620:** OPEN, head `68f177e45002fccd45e6c4d716f5ca90f30fae14`, basada en el antiguo main `f64d7af4a1a8603df6c88f1128ff4f2eb2943cb4`. No integrar todavía: introduce `wix-members-backend`, mientras el contrato del proyecto exige JavaScript SDK V2 y prohíbe módulos legacy. La documentación oficial consultada ofrece `currentMember.getRoles()` en Velo `wix-members-backend`, pero no se ha localizado equivalente backend en `@wix/members`. Issue #1616 y PR #1620 documentan el bloqueo. Mantener el guard server-side actualmente integrado; no confiar en roles enviados por el cliente.
- No se ha modificado `main` directamente. Las dos integraciones fueron PR con checks de rama satisfactorios; el SHA final de main tiene checks post-merge SUCCESS.

## Wix tenant y seguridad

- Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`; Site Context: Draft, Wix Editor clásico, Velo habilitado, zona horaria Europe/Madrid. No se publicó ni desplegó.
- **TPV:** el guard backend de main permanece vigente. El requisito de roles nativos Wix no está resuelto bajo el contrato SDK V2; Runtime publicado de MEMBER STAFF, MEMBER PROPIETARIO, USER Admin, miembro sin rol y anónimo: NOT RUN.
- **Automations V2:** consulta por estado ACTIVE seguida de Get Automation por cada ID confirmó siete automatizaciones PREINSTALLED ACTIVE, todas con `settings.disableStatusChange=true`. Incluyen acciones de email y notificación para guardado de tarjeta, tareas/agente, Aria, confirmación de miembro, suscripción, aviso de límite CMS y reset de contraseña. La automatización APPLICATION `Configuración de control laboral` (ID `6e80b403-4903-4c5a-bfb7-d3b40ed014be`) está INACTIVE, revisión 5. No se intentó cambiar las siete preinstaladas. No se inspeccionó el historial de ejecuciones; no disparar E2E que pueda activar estos efectos. Issue #520 OPEN.
- No se ejecutaron cobros, devoluciones, reservas, cierres, notificaciones, escritores fiscales, remisiones AEAT ni sincronizaciones SharePoint.

## Wix CMS — lectura actual 2026-12-23

Consulta de colecciones exactas descubiertas mediante List Data Collections y Query Data Items v2, con recuento total y campos mínimos:

| Colección | Elementos actuales | Resultado |
|---|---:|---|
| CajaActual | 0 | No existe singleton operativo que pueda abrirse/cerrarse ni sobre el que probar concurrencia |
| ControlOperativo | 1 | Un `RATE_LIMIT/ACTIVE`; cero `COMPENSATION` |
| MovimientosCaja | 1 | Registro sintético QA no conforme |
| HistoricoCierresZ | 0 | Sin cierres persistidos |
| LibroAsientosContablesDetalle | 0 | Sin asientos persistidos |
| AeatFiscalLedger | 0 | Sin registros fiscales |
| AeatFiscalOutbox | 0 | Sin entregas fiscales |
| QAE2ESimulaciones | 8 | Anotaciones QA históricas no conformes |

- El único elemento de `MovimientosCaja` tiene `recordNature=qa-evidence`, `environment=synthetic`, `recordSource=qa`, `cashOperationType=operacion-tpv`, `cashMovementType=efectivo`, `testRunId=TPV-1797976047595`, `fixtureId=TPV-1797976047595` y `commitSha=main`.
- Las ocho anotaciones de `QAE2ESimulaciones` comparten ese testRunId y declaran `recordNature=qa-evidence`, `environment=synthetic`, `status=passed`, `commitSha=main` y un qaMarker descriptivo. No cumplen el contrato canónico del writer: testRunId no UUID, marcador/naturaleza/estado/entorno no canónicos y commitSha no inmutable. No constituyen evidencia de TPV Runtime ni de E2E real.
- No se modificaron ni borraron esos nueve registros. El cleanup canónico debe rechazarlos; cualquier retirada requiere procedimiento específico, trazable y aprobado. Issue #1403 OPEN.
- La evidencia histórica de issue #416 (tres compensaciones PENDING_RECOVERY y CajaActual abierta con 300 EUR, 2026-11-17) ya no coincide con la consulta actual: hoy hay cero compensaciones y cero CajaActual. El único movimiento sintético permanece sin modificar. Issue #416 sigue OPEN hasta clasificar completamente ese registro y documentar formalmente el estado de caja no operativo.
- Las consultas se hicieron por Wix Data Items API v2; no se leyeron PII, tokens ni datos de clientes.

## Estado de aceptación y bloqueos

- **TPV:** CI offline PASS en SHA main; autorización por roles nativos bloqueada por contrato de API (#1616); concurrencia real CajaActual pendiente (#525), además CajaActual está vacía; anotaciones canónicas create/read-back/cleanup/read-back NOT RUN. No declarar TPV E2E PASS.
- **CMS Draft:** 8 anotaciones no conformes y 1 movimiento sintético no conforme; mantenimiento controlado y cleanup Runtime pendientes (#1403).
- **Automations:** siete preinstaladas ACTIVE no modificables por API; evitar eventos que disparen efectos externos (#520).
- **Reservas duales:** F1/F2 conservan la arquitectura definida; lifecycle F2 tras pago F1, pago tardío y entorno no productivo de checkout Bookings no están demostrados (#1210, #1204, #1212). No crear reservas ni pagos de prueba en este sitio.
- **Fiscalidad:** AEAT/Veri*Factu fuera del MVP operativo; producción fiscal y remisiones bloqueadas. Sin ledger/outbox actual; no crear configuración, movimientos ni compensaciones artificiales. #415 y #209 siguen pendientes de definición y aceptación profesional.
- **SharePoint/M365:** writer Graph, upload/read-back y conciliación E2E no certificados; sync permanece deshabilitada (#173).
- **Release:** NO-GO global. No se ha probado Wix Runtime publicado, permisos efectivos de identidades reales, flujos nativos Bookings/checkout, hardware, pagos sandbox, read-back E2E ni rollback de publicación.

## Próxima secuencia obligatoria

1. Resolver el contrato de autorización #1616 sin introducir módulo legacy ni eliminar guard server-side.
2. Resolver el tratamiento auditable de los registros sintéticos no conformes #1403 y #416; no borrarlos ni alterarlos de forma improvisada.
3. Preparar entorno no productivo válido para Bookings y neutralización soportada de efectos externos antes de cualquier E2E.
4. Ejecutar concurrencia de caja, TPV y anotaciones canónicas solo cuando exista data plane controlado y fixtures válidos.
5. Cerrar gates de AEAT y SharePoint por separado; no habilitar producción fiscal ni sync externa.
6. Actualizar este documento únicamente con SHA, pruebas y read-back observados. CI PASS no equivale a Runtime ni a aceptación de release.

## Evidencia histórica (no usar como estado actual)

### F1-T5 — estado documentado en cortes anteriores

**Código de motor y preflight integrados; aceptación Runtime/E2E pendiente.**

- El motor incremental y runSharePointSyncDryRun cubren ocho dominios. El worker normal usa _updatedDate, solapamiento/retraso de seguridad, paginación, lock CAS en ControlOperativo y cursor CAS.
- El dry-run lee fuentes Wix, calcula SHA-256 y verifica rutas mediante Graph GET. No escribe en Wix CMS/ControlOperativo, no adquiere locks, no sube archivos, no avanza cursores ni emite alertas.
- SHAREPOINT_SYNC_CONFIG.ENABLED=false; el cron syncSharePointRegistryJob está declarado y fail-closed. No forzar su activación.
- Los artefactos actuales son JSON con rawPayload; el mapping campo→destino, finalidad/base jurídica/retención y aprobación profesional siguen pendientes. No son libros Excel legales aprobados.
- **Runtime Wix/Graph, upload/read-back desde Wix y conciliación E2E: NOT RUN** en esta intervención. CI offline no acredita estos niveles.

## Preview TPV — PR #1601

- validateWixPreviewUrl admite https://www.marianmadrid.es solo con un único parámetro rc=test-site; mantiene la allowlist del Wix Editor External Preview.
- El runner identifica Test Site como CMS compartido con Published y lo limita a read-only; el modo E2E con escrituras sigue reservado al Wix Editor Preview.
- La ruta TPV se navega preservando rc=test-site. Los tests unitarios/contractuales y los gates PR pasaron; no se ejecutó Wix Runtime ni se autorizaron escrituras.
- Test Site no es un entorno de datos aislado y comparte CMS con Published. El propietario confirma que CMS Sandbox se ha eliminado; las colecciones propias se usan en LIVE. Wix Apps (Bookings, Orders, Payments) también permanecen LIVE. No clasificar Editor Preview como Sandbox.

## Preview Bookings Read-Only — PR #1603

- La batería `wix-preview-readonly-battery.yml` ejecuta TPV y Bookings en jobs independientes; no hay dependencia `needs` ni override de ejecución secuencial.
- El crawler inspecciona todos los `page.frames()` y prioriza `/catalogo`, `/service-page/` y `/booking-calendar/`.
- Redirecciones a `users.wix.com` / `manage.wix.com`, respuestas HTTP 401/403 y páginas de login/acceso denegado generan `PREVIEW_AUTH_REQUIRED` antes de declarar rutas no descubiertas. También se inspeccionan URLs de servicio explícitas y frames embebidos.
- `wix-booking-preview-runtime.yml` es exclusivamente `workflow_dispatch`; no se modificó ni se añadió trigger `push`. El workflow de escritura ahora se identifica como `live-synthetic-write`, conserva dos aprobaciones explícitas y no se ha despachado.
- Los runs históricos `51098283412`, `51098282080` y `51098283976` devuelven HTTP 404; no hay estado final ni logs recuperables. No interpretar 404 como fallo.
- **Batería Read-Only post-merge: NOT RUN.** El workflow requiere `workflow_dispatch`; no hay acción de dispatch disponible en esta conexión. CI offline no sustituye Runtime, y no se atribuye PASS E2E.
- No se ejecutaron reservas, pagos, notificaciones ni escrituras CMS. `RELEASE: NO-GO` permanece.

## Runtime QA readiness — 2026-12-22 17:43 UTC+1

**Reconciliación conectada de solo lectura; no es una ejecución E2E.**

- El sitio Wix continúa en estado **Draft**, Editor clásico, Velo y Bookings instalados. La cuenta muestra dos sitios (Marian Madrid Peluquería y Estética y ortega nacho cv web); no se ha identificado un segundo sitio QA aislado.
- La batería .github/workflows/wix-preview-readonly-battery.yml existe en main, usa workflow_dispatch y separa los jobs TPV autenticado read-only y Bookings availability read-only. No se lanzó: la conexión GitHub disponible en esta sesión no expone una acción de dispatch. No se alteró el workflow para ejecutarlo en push. La existencia de WIX_TPV_STORAGE_STATE_JSON no quedó verificada.
- Inventario CMS conectado actual: 44 colecciones. El propietario confirma CMS Sandbox eliminado y colecciones propias en LIVE. Los contadores Site Data Usage LIVE/SANDBOX de la auditoría anterior son históricos y no se usan como estado actual.
- Colecciones: CitasF2 LIVE 0 / SANDBOX 0; ControlOperativo LIVE 1 / SANDBOX 0; RegistroIntegracion LIVE 0 / SANDBOX 0. Conteo recordNature=SYNTHETIC_TEST: 0 en las tres.
- Bookings: 0 reservas con inicio entre 2026-12-22T00:00:00.000Z y 2027-03-22T23:59:59.999Z. No se crearon reservas.
- Automatizaciones Wix: inventario paginado de 162; 67 con disparadores relacionados con Bookings, pagos, pedidos, CMS o confirmación de miembros; GET de estado efectivo completado para las 67 (0 fallos). Siete automatizaciones aparecen activas en el inventario total. Entre las 67 relevantes, solo están activas la confirmación de email de miembros y la alerta de límite CMS; ninguna automatización con trigger de reserva/pago/pedido aparece activa. Esto no demuestra contención de efectos nativos de Wix Bookings ni permite inferir destinatarios de acciones APP_DEFINED.
- Test Site comparte CMS con Published; Wix Apps, incluidas Bookings, permanecen en LIVE desde Editor Preview. El propietario declara que el sitio no tiene actividad comercial real y autoriza anotaciones sintéticas identificadas en CMS LIVE. Esta declaración no demuestra contención de notificaciones nativas.
- **Decisión:** agenda F1/F2 sigue BLOCKED_NOT_WRITTEN: crear reservas es una operación de negocio, no una anotación. Las anotaciones CMS LIVE están autorizadas por el propietario, pero no existe colección QA genérica; no reutilizar CitasF2, ControlOperativo, RegistroIntegracion ni ledgers operativos. El contrato de QAE2ESimulaciones (NATIVE, ADMIN/PRIVILEGED, qaMarker canónico, sin PII, limpieza por testRunId) está definido en PR #1605; revisión del propietario, provisión Wix y read-back siguen pendientes. No se han realizado escrituras Wix (0).
- Evidencia documental de esta reconciliación: https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento/MarianMadrid_RegistroFiscal/08_Auditoria_y_Trazabilidad/MM-RUNTIME-SAFE-ANNOTATIONS-20261222-03.json, SharePoint item 01KPIOMP5NXDI7EXUOXRAZZH2U7S6NU4GF; lectura posterior de contenido y metadatos: PASS.

**Estado:** GitHub/CI según ejecuciones identificadas PASS; inventario y lectura Wix PASS; batería Runtime UI NOT RUN; anotaciones Wix bloqueadas; RELEASE: NO-GO.

## Arquitectura y gates

- Wix Apps/CMS conserva la autoridad de cada hecho de negocio. SharePoint es custodia documental; Graph writer desde Wix. Power Automate solo alertas/conciliación auxiliar.
- RawSourceOutbox y su circuito de captura/recovery/parity están retirados; no recrearlos. rawSharePointRouting.js permanece como resolver puro, sin I/O.
- **AEAT sigue bloqueado:** AEAT_TPV_FISCAL_WRITES_ENABLED=false, AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false, AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false; solo TEST_EXTERNAL figura permitido. No hay remisión ni comunicación externa autorizada.
- No se modifican reservas, TPV transaccional, cierres Z, fiscalidad, secretos, permisos, ACL, automatizaciones ni jobs productivos.
- **RELEASE: NO-GO.** No se acredita Runtime/E2E, aceptación fiscal/operativa ni publicación Wix.

## Siguiente trabajo autorizado y bloqueos

1. Ejecutar manualmente la batería Read-Only cuando esté disponible el dispatch; revisar artefactos TPV/Bookings y confirmar que auth expirado devuelve PREVIEW_AUTH_REQUIRED. Hasta entonces Runtime UI permanece NOT RUN.
2. Ejecutar preflight F1-T5 Runtime read-only con identidad Admin/Manager; verificar resumen por dominio, rutas y SHA-256, cero escrituras CMS/ControlOperativo, cero locks, uploads ni cursores avanzados.
3. Completar pruebas por origen de late-arrival, replay, duplicados, paginación y concurrencia; revisar límites y recuperación.
4. Aprobar mapping campo→destino, finalidad/base jurídica/retención antes de generar libros o hacer upload/read-back con datos identificados PRUEBA.
5. Mantener ENABLED=false, comunicaciones exteriores bloqueadas y sin publicar ni remitir a AEAT. Las anotaciones CMS LIVE se harán solo en una colección QA dedicada y reseteable tras aprobar su esquema.

---
## Evidencia histórica (no usar como estado vigente)
## Rectificación operativa — retirada del circuito RAW/Outbox y origen Wix — 2026-12-22

**Decisión del propietario:** no existe ni debe reintroducirse una capa RawSourceOutbox, dispatcher RAW, snapshots laterales ni recovery/parity endpoints asociados. Los hechos se conservan en sus colecciones Wix personalizadas originales; SharePoint recibe una copia externa mediante un mapeo explícito, sin modificar ni sustituir los registros fuente.

**Reconciliación live Wix (solo lectura):**
- Sitio Draft 188bed94-177c-4bc9-a9f0-35080d874f3e.
- GET pre-borrado /data/v2/collections/RawSourceOutbox: HTTP 200; colección NATIVE, revisión 19 y 35 campos.
- POST pre-borrado /wix-data/v2/items/count: HTTP 200, totalCount=0.
- DELETE /data/v2/collections/RawSourceOutbox: HTTP 200.
- GET post-borrado: HTTP 404, WDE0025 (The RawSourceOutbox collection does not exist). La ausencia queda verificada.
- No se leyeron payloads de negocio ni se modificó ninguna colección fuente; la única mutación CMS fue borrar esta colección vacía.

**Retirada de código integrada:** PR #1584 squash-merged en main, merge SHA 27d3caf68f48d573fcf0e44f3162aeb931566ea4 (SHA validado de PR: 5b9cddfa1e440b57097a9ab06d21372d6fe25f93). Backend quality gates, platform-guards y Markdown local links fueron SUCCESS tanto sobre el SHA de PR como sobre el merge commit 27d3caf68f48d573fcf0e44f3162aeb931566ea4. Wix Classic Runtime aún no está sincronizado ni validado.
- Se eliminan dispatchers, writers, Outbox, recovery/lock, handlers de reconciliación, endpoint HTTP, parity/metrics/recovery WebMethods, controles del panel y cron.
- Se retiran llamadas laterales de events.js, booking/bookingSaga.js y horario.web.js.
- Se elimina la constante/allowlist y política de escritura de RawSourceOutbox.
- Se conservan las escrituras nativas de Bookings, RegistrosHorariosStaff, TransaccionesTPV, MovimientosCaja, CajaActual y cierre Z; se conserva el flujo C3 separado de RegistroIntegracion y Graph, que no es el Outbox RAW.
- Se conserva src/backend/exports/rawSharePointRouting.js sin cambios como resolver determinista de rutas (10 dominios, esquema físico de ocho raíces); no realiza I/O, no autoriza escrituras ni crea carpetas.
- Se añade contrato offline que impide reintroducir el circuito y comprueba que las escrituras nativas permanecen.

**Arquitectura de destino:** colecciones Wix originales → lector/exportador Wix → mapping de campos/versionado aprobado → Microsoft Graph → biblioteca SharePoint canónica. No se crea una colección espejo ni se recalculan valores comerciales, pagos, cierres o impuestos. La exportación general de colecciones a SharePoint y su read-back aún no están implementados/certificados. Power Automate queda limitado a alertas y conciliación auxiliar.

**Release:** NO-GO. PR #1584 está integrada en main y PR #1585 actualizó el estado; no implica sync del código al Runtime Wix, escrituras SharePoint ni publicación Live.

## Snapshot histórico de RawSourceOutbox — 2026-12-22 (SUPERSEDIDO por la retirada documentada a continuación)

Lecturas realizadas contra el sitio Wix Draft `Marian Madrid Peluquería y Estética` (site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`), sin mutaciones:

- `GET /data/v2/collections/RawSourceOutbox`: HTTP 200; colección existente `RawSourceOutbox`, tipo `NATIVE`, revisión `19`, **35 campos**, última actualización declarada `2026-12-13T20:14:41.374Z`.
- Permisos de colección declarados: `read/insert/update/remove=ADMIN`. El campo `serialized` es TEXT, requerido, cifrado e inmutable; `payload` es OBJECT requerido y no cifrado. El adaptador conserva el payload completo en `serialized` y coloca en `payload` solo un puntero/checksum.
- `POST /wix-data/v2/items/search` con límite 1 y selección exclusiva de metadatos: HTTP 200, `total=0`, `count=0`. No se leyeron sobres serializados ni datos personales. No se insertó ni modificó ningún registro.
- El inventario confirma que **no hay que crear una segunda colección ni modificar su esquema**. El contrato de 35 campos ya coincide con el adaptador y su política física; los tests offline `rawSourceOutbox.test.mjs` ejercitan la reserva y recibos con memoryStore, no el comportamiento Runtime de Wix.
- El writer público `rawSourceWriter.js` sigue fijando `environment: "synthetic-qa"` y no inyecta el adaptador; `rawSourceWriterCore.js` exige `reserveEvent` y `markDelivered`. Los productores de dominio ya invocan el dispatcher, pero el camino ordinario termina en `NOT_QUEUED / RAW_OUTBOX_ATOMIC_ADAPTER_REQUIRED`.
- La búsqueda completa de `src/backend/data.js` no encontró hooks `RawSourceOutbox_beforeInsert/Update/Remove`. El control visible está en `dataAccessPolicy.js` y en el DAL `dataAccess.js`; por tanto, la referencia previa a «autorizar el hook RawSourceOutbox» en la trazabilidad era imprecisa y se corrige para apuntar al control real.
- No se conecta automáticamente el adaptador a los productores: el wrapper convierte cualquier evento recibido en `synthetic-qa`; conectarlo sin un canal aislado que solo acepte fixtures explícitas `PRUEBA` podría archivar payloads de negocio reales bajo una etiqueta sintética. La separación de QA es un control necesario, no una pausa burocrática.
- La colección está vacía y disponible para la prueba sintética controlada; falta ejecutar en Wix Runtime el insert/read-back por ID determinista y la colisión concurrente. Graph/App-Only y SharePoint delivery permanecen separados y sin activar.

**Resultado histórico, invalidado por la retirada posterior:** la afirmación de que la colección seguía disponible no describe el estado final. Prevalece la evidencia posterior de DELETE HTTP 200 y GET HTTP 404 WDE0025 en la sección «Rectificación operativa — retirada del circuito RAW/Outbox». No recrear la colección.

---

## Corrección de evidencia conectada — 2026-12-22 12:11 UTC

Esta nota complementa el addendum de las 12:10 sin borrar su evidencia ni mezclar dos sitios SharePoint distintos.

### Wix Runtime → Microsoft Graph
- La ejecución posterior de `runSharePointAppOnlyPreflight` comunicada por el operador tiene `checkedAt=2026-12-22T12:06:26.786Z` en la salida inicial y una segunda ejecución completa a las `12:11:09.988Z`. La segunda devolvió `status=OK`, `roles=[Sites.Selected]`, `aud=https://graph.microsoft.com`, `appid=7f2fe5bf-b5b2-483a-bafd-d3479e11ffef`, Graph root HTTP 200, enumeración de drive HTTP 200 y `writesPerformed=0`.
- Esta ejecución posterior acredita que el código de diagnóstico integrado en #1579 devolvió los campos de claims aplanados. PASS limitado a autenticación App-Only y lectura de raíz/descubrimiento de drive; no acredita escritura, read-back/hash ni E2E.
- Evidencia detallada, trace ID e inventario vinculado: [auditoría Graph preflight e inventario residual](audits/2026-12-22-GRAPH-PREFLIGHT-SHAREPOINT-QA-INVENTORY.md), PR #1581. En el SHA `17e68ce353b73e61b22845cd0d6c37e4ec31c337`, Documentation quality y Backend offline quality gates finalizaron SUCCESS.

### Dos sitios SharePoint — no fusionar observaciones
- La inspección del addendum de las 12:10 corresponde a `/sites/MarianMadridCumplimiento` y a su biblioteca `MarianMadrid_RegistroFiscal`; sus ocho raíces canónicas y la biblioteca separada `Documentos` permanecen como observadas en ese contexto.
- El inventario posterior de la auditoría #1581 corresponde a `/sites/MarianMadrid`, site ID `a69260a4-d593-433a-9be6-ffe2c94f9647`, y a una biblioteca con el mismo nombre `MarianMadrid_RegistroFiscal`, pero distinto contexto de sitio/drive. En esa biblioteca la raíz devolvió `_QA_SINTETICO` (9 carpetas, 0 archivos devueltos; 2 hojas vacías). No se eliminó: el intento por ruta devolvió HTTP 404 `itemNotFound`.
- Por tanto, las observaciones «ocho raíces sin _QA_SINTETICO» y «_QA_SINTETICO presente» no se contradicen: pertenecen a sitios SharePoint diferentes. No declarar retirada global de QA ni borrar elementos de ninguno de los sitios por homonimia.
- Retirada: la acción SharePoint `delete_item` por ruta devolvió HTTP 404 `itemNotFound`. Se revalidó el elemento exacto mediante `list_folder_items` y `get_drive_item`: drive ID `b!pGCSppPVOkOb5v_iyU-WRy65rmAfKkdPjkyyP3WIGq60D2KSizr9RK7JZhR_d__A`, item ID `015MPBPOP7VASPPOGVGVCZOE7AE2BXWFXD`, eTag `"{F724A8FF-D5B8-4535-9713-E026837B16E3},2"`, tipo `documentLibrary`, `childCount=1`. La tentativa adicional `delete_drive_item` con esos IDs exactos y `If-Match` devolvió HTTP 400 `ObjectHandle is Invalid` (request ID `0efdac53-7fad-4a1d-bfae-60a45cabdd37`); no eliminó el elemento. La acción de eliminación por ID está limitada a OneDrive personal y no resuelve este drive de biblioteca. No volver a probar con rutas ni IDs de otro drive; el borrado queda bloqueado hasta disponer de una acción Graph site-drive compatible.

### Estado y siguiente trabajo
- Graph App-Only read-only para el destino del preflight: **PASS**.
- Inventario de `_QA_SINTETICO` en `/sites/MarianMadrid`: **COMPLETE** en el alcance enumerado; retirada: **NOT DONE**.
- Upload/read-back Wix Runtime, permisos efectivos app-only de escritura, Runtime sincronizado con Wix Draft y E2E: **NOT RUN / NOT VERIFIED**.
- Power Automate live flows: **NOT READ**; no afirmar estado tenant a partir de contratos o snapshots históricos.
- Release permanece **NO-GO**. No se modificaron ACL, secretos, flujos, datos transaccionales ni publicación.

---

## Addendum de reconciliación — 2026-12-22 12:10 (UTC+1)

**HEAD main verificado:** `4ad32446a75d799c99680885c74da1d3ff5e366d` (squash merge PR #1579).
**PR #1579:** MERGED. Los workflows `Wix platform guards` (run 51053030845) y `Backend offline quality gates` (run 51053030863) terminaron SUCCESS sobre el HEAD de PR `1219edacffb6023038b9342fd48d7dcad9431c5c`. Esta evidencia CI corresponde al SHA de PR, no a una ejecución push sobre el merge commit.

### Wix y Graph — lectura Runtime comunicada por el operador
- Sitio `Marian Madrid Peluquería y Estética`, ID `188bed94-177c-4bc9-a9f0-35080d874f3e`: Wix MCP devuelve Draft, Premium, Editor Classic y Velo habilitado. No se publicó ni desplegó el sitio.
- Preflight `runSharePointAppOnlyPreflight` comunicado con `checkedAt=2026-12-22T12:06:26.786Z`: `status=OK`; cinco secretos presentes; destino `canonicalMatch=true`, biblioteca `MarianMadrid_RegistroFiscal`; token App-Only con `roles=["Sites.Selected"]`, `scopes=[]`; Graph root GET HTTP 200, `accessible=true`, `itemIdPresent=true`; enumeración de drives HTTP 200 y `driveFound=true`; `writesPerformed=0`.
- El preflight de las 12:06 precede al merge de #1579 (12:08). Por tanto, no acredita todavía la ejecución Runtime de los campos aplanados `oauthAud`, `oauthAppId`, `oauthAzp` y `graphHttpStatus` del código recién integrado. Repetir preflight después de sincronizar el código Wix Draft; no afirmar sincronización Git→Wix hasta comprobarla.
- El resultado confirma acceso de lectura App-Only al drive configurado. No acredita carga, read-back/hash, permisos de escritura efectiva ni flujo E2E.

### SharePoint — inspección delegada GET-only
- Sitio real confirmado: `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`; mismo Site ID observado desde cuentas conectadas `marian@` y `admin@`.
- `list_site_drives` devolvió dos bibliotecas: `MarianMadrid_RegistroFiscal` (destino canónico) y `Documentos` (no sustituir el destino canónico).
- La raíz de `MarianMadrid_RegistroFiscal` contiene las ocho raíces históricas aprobadas: `01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `05_Paquetes_Gestoria_Trimestral`, `06_Inventario_y_Stock`, `07_Laboral_RD8_2019` y `08_Auditoria_y_Trazabilidad`. La respuesta no mostró `_QA_SINTETICO`.
- En la biblioteca separada `Documentos` se observó una carpeta anidada también llamada `MarianMadrid_RegistroFiscal`, con cuatro carpetas (`01`, `06`, `07`, `08`), creada el 2026-12-22 entre 02:57 y 03:46 UTC y atribuida a Microsoft Graph/Marian Madrid. La inspección inmediata mostró que la copia `01` contiene solo `2026`; `06`, solo `03_Fuentes_Atomicas_Raw`; `07`, solo `2027`; y `08`, solo `01_Fuentes_Atomicas_Raw`. La estructura no coincide con la biblioteca canónica (por ejemplo, faltan ramas de inventario y laboral visibles en la canónica). Es una duplicidad estructural parcial; no se ha comparado contenido más profundo ni probado su finalidad. No mover, borrar ni renombrar hasta comparar e identificar dependencias.
- La consulta de permisos de la biblioteca devolvió entradas con `roles=[]` en la normalización del conector; esa salida no permite certificar niveles efectivos. No se modificaron ACL ni permisos.
- Todas las operaciones SharePoint de esta inspección fueron de lectura. No se crearon, actualizaron ni eliminaron elementos.

### Límites y siguientes gates
- Wix MCP no proporciona invocación directa del Runtime Velo de Wix Classic ni sincronización automática del código del repositorio al sitio. La verificación post-merge debe hacerse en Wix Editor/Preview mediante el procedimiento disponible al operador.
- No hay conector Power Automate Management disponible en esta sesión; no se inspeccionaron ni modificaron flujos.
- No se ejecutó escritura sintética: requiere un caso de prueba aprobado, destino/ubicación inequívocos, idempotencia, marcador `PRUEBA` y read-back/hash; la autorización genérica de autonomía no habilita escrituras externas reales.
- Release permanece **NO-GO**. No hubo publicación Live, escrituras SharePoint, cambios de permisos/ACL, activación de jobs/flows, cobros, notificaciones ni remisiones AEAT.

---

## Snapshot histórico de configuración/operación — 2026-12-22 (supersedido; consultar el bloque inicial)

**HEAD main verificado:** `bf2388b639418b64e2e58873c3731aeaa640618a`. El contenido posterior conserva historia; sus SHA, listas de PR y prioridades antiguas no describen el HEAD actual.

- **Wix — único sitio en alcance:** Marian Madrid, Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`. GetSiteContext devuelve Draft, Velo enabled y plan Premium sin identificar el tier comercial exacto. No se inspeccionan otros sitios.
- **CMS:** consulta `data/v2/collections` devolvió 45/45, sin paginación pendiente: 16 NATIVE y 29 WIX_APP. De las 45: 20 tienen ADMIN en las cuatro operaciones; 23 tienen read=ANYONE; Members/PrivateMembersData tiene read=SITE_MEMBER_AUTHOR; Forms/subscribers03 permite insert=ANYONE. Las 16 NATIVE tienen ADMIN en read/insert/update/remove.
- **Members:** lectura item-level confirma Members/FullData y Members/PublicData itemRead=ANYONE; Members/PrivateMembersData itemRead=SITE_MEMBER_AUTHOR. No se leyeron registros ni se cambiaron permisos. Los campos de perfil público que contengan PII requieren revisión humana de configuración/dependencias; no se retiró ningún campo.
- **Rutas:** SEO API devuelve Privacidad y Cookies `/politica-privacidad-texto`, coincidente con `PRIVACY_POLICY` en `src/public/widgetBridge.js`; ListStaticPages devuelve TPV `/tpv` y ZONA MARIAN `/zona-marian`. La respuesta marca `published=false`; no acredita visibilidad en el menú público.
- **Consentimiento y bridge:** `src/pages/Privacidad y Cookies.vd6cx.js` no contiene llamadas a `consentPolicy`. `widgetBridge.js` documenta que el wrapper Wix HtmlComponent `onMessage` expone `event.data` y no define `event.origin` como origen autenticador; no se cambió el protocolo.
- **Jobs:** `src/backend/jobs.config` contiene 16 jobs y 0 cron subhorarios; todas las programaciones tienen intervalos de al menos 1 hora. Esta es una lectura estática del archivo versionado, no evidencia de activación ni ejecución en Wix Runtime.
- **Código integrado:** #1574 habilita el workflow AEAT/UBL para PR que cambian builder, tests, generador y XSD; #1575 valida fechas calendario reales en el pre-cutover gate. Ambos fusionados en main. `clockingPolicy.js` ya contiene export CSV con protección de fórmulas y el test CLOCK-12. UBL 2.1 Invoice/CreditNote mantiene XSD OASIS local; CI offline no acredita conformidad fiscal/AEAT.
- **SharePoint:** `get_site` confirmó `Marian Madrid - Archivo de Cumplimiento` en `/sites/MarianMadridCumplimiento`; `list_site_drives` devolvió las bibliotecas `MarianMadrid_RegistroFiscal` y `Documentos`. El drive ID canónico coincide con el configurado en la PR #1572. `list_folder_items` confirmó las ocho raíces canónicas: `01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `05_Paquetes_Gestoria_Trimestral`, `06_Inventario_y_Stock`, `07_Laboral_RD8_2019` y `08_Auditoria_y_Trazabilidad`. La última contiene 13 elementos; la lectura mostró las evidencias QA/SIM existentes, sin leer sus contenidos. `Documentos` existe como biblioteca aparte y no se modificó. No se tocaron ACLs, no se creó `_QA_SINTETICO` y no se escribió contenido.
- **Invocación Wix:** Wix MCP permite contexto y APIs REST documentadas, pero no ofrece invocación directa del runtime Velo/Preview del sitio Classic. No se publicó Live ni se ejecutó un WebMethod desde Preview.
- **PRs:** #1574 y #1575 están MERGED. #1576 cerrada por duplicidad con #1574. #1573 cerrada por base no mergeable; su contenido corregido se traslada en #1577, PR documental de este corte. #1572 sigue Draft: probe App-Only SharePoint con flag false y CI offline PASS. No se fusiona porque su diff toca `src/backend/internalConfig.js`, protegido en este perímetro; no se ejecutó PUT/read-back real.
- **Release:** NO-GO. Sin publicación Live, mutación CMS, escritura SharePoint, cambio ACL, creación de `_QA_SINTETICO` ni activación de jobs.


---

## Addendum final — 2026-12-22, integración offline completada

**HEAD main verificado:** `b58ae0997e31f8760db69d04fd3265ad9732ea5a`.

- #1540 UBL 2.1 R1–R5 + XSD offline, #1546 retirada RAW ventas, #1547 retirada RAW cierre Z, #1549 consistencia/pagos y #1553 widgets están **MERGED**.
- #1534 integró el gate pre-cutover, diseño CMS Test/Live, diseño de consolidación Graph y el informe de triage; #1532 integró guardas de consentimiento/consistencia. #1548 consolidó STATE-NOW/AI-CONTEXT; #1552 integró Pages/Stores; #1556 consolidó README/INDEX y retiró la checklist PA obsoleta.
- #1530 está cerrada sin merge; no atribuirle cambios a main. `clockingPolicy.js` ya existía en main y #1542 corrigió su guard CSV; las pruebas CLOCK-10/CLOCK-12 pasan en CI de la corrección. La validación no certifica el runtime laboral completo.
- Orden real de integración TPV: #1522/#1546 → #1526/#1553 → #1523/#1547 → #1525/#1549. #1553 era independiente y se integró antes de cierre Z y consistencia; no hay conflicto de archivos.
- #1529 se sustituyó por #1552. La ruta `.t7n5u.js` y la página de cookies `.a4j7m.js` son observaciones confirmadas por el operador en Wix Test Site; el export Git conserva `.gn7mx.js` y no contiene `.a4j7m.js`. No se renombra ni inventa código hasta sincronizar el export.
- `widgetBridge.js` conserva la ruta de privacidad verificada `/politica-privacidad-texto`; no se cambió a una ruta no verificada.
- Los módulos RAW compartidos siguen teniendo consumidores Bookings, E-commerce y Laboral. No se ha hecho una retirada global ni se borran dispatcher, outbox, recovery, cron o endpoint mientras esos call sites sigan vivos.
- Runtime Wix Preview, OAuth app-only Wix→Graph, SharePoint upload/read-back, publicación, automatizaciones y aceptación fiscal no se han certificado.

**RELEASE: NO-GO.** CI offline PASS no equivale a Runtime PASS. Esta reconciliación documental se integra mediante PR #1561; verificar su estado directamente en GitHub.

---

## Snapshot histórico de estado operativo — 2026-12-22 08:04 UTC (supersedido)

**HEAD main:** `b58ae0997e31f8760db69d04fd3265ad9732ea5a`  
**Baseline funcional verificado:** `0781c4fac0bf1866df61c8569234209d75475f39` (incluye preflight app-only read-only). PR CI en HEAD `860e3741`: 200 suites / 1.651 tests PASS; Wix platform guards y Documentation quality PASS. Push CI sobre `b58ae099` se reejecuta tras cancelación por commits posteriores.  
**Release:** **NO-GO**. La integración Git/CI no acredita Wix Runtime, M365/Graph, publicación ni cumplimiento fiscal operativo.

## Estado actual de PRs — fuente vigente

Informe completo: [PR-CONSOLIDATION-2026-12-22](audits/PR-CONSOLIDATION-2026-12-22.md).

### PRs fusionadas en el corte
- #1552 inventario Pages/Stores — `beefbfc0d472ce84b1195ec7ae11d32d56939351`.
- #1551 roadmap cierre MVP — `053b6e1c61a1bd8ee320ec67b3c43d39b2b7ad57`.
- #1532 guardas de consentimiento/consistencia — `4be6defa11a2238537182fba373e4f3c9ca0295b`.
- #1534 gate pre-cutover, aislamiento CMS Test/Live, diseño Graph y triage — `75304f02ec4059f8e8ea0f1fcc4f9d4969cfb2a4`.
- #1548 consolidación STATE-NOW/AI-CONTEXT — `d1753ca17565be1333ac575d1aec056728616aeb`.
- #1546 retirada sidecar RAW de ventas TPV — `b6eb116b58ec0da95a4918628ad6be3abcb5b7aa`.
- #1540 UBL 2.1 / CreditNote R1–R5 con XSD offline — `edbd18bdf9502f76634d264e39640fe1260b55bb`.
- #1550 linaje estático de siete dominios — `cbf18f1829906f2e72d61e270d5b1c2643e2f616`.
- #1554 figura MERGED en GitHub con diff final 0 archivos; no añade cambio funcional neto.
- #1556 índice Wix-first, checklist supersedida y backlog documental — `b58ae0997e31f8760db69d04fd3265ad9732ea5a`.

### PRs integradas en el corte final
- #1540 UBL 2.1 R1–R5 + XSD offline.
- #1546 RAW ventas; #1547 RAW cierre Z; #1549 consistencia/pagos; #1553 widgets.
- #1534 gate pre-cutover/CMS Test-Live/Graph; #1532 guardas de consentimiento/consistencia; #1548 estado documental; #1552 Pages/Stores; #1556 índice Wix-first.
- PRs antiguas sustituidas: #1522, #1523, #1525, #1526, #1529, #1530, #1531 y #1533 cerradas sin merge o sustituidas; consultar PR-CONSOLIDATION para la trazabilidad.

## Arquitectura externa y límites

- Wix continúa como SSOT de operaciones y datos transaccionales.
- Microsoft 365/SharePoint es la capa externa de custodia y consulta prevista; #1559 incorpora un preflight admin-only de solo lectura, sin cambios de tenant, permisos, ACL ni contenido.
- El código de preflight está integrado; su ejecución en Wix Runtime, la comprobación de permisos efectivos, carga/read-back SHA-256 y evento `C3_PACKAGE_VERIFIED` siguen NOT RUN.
- No se publicaron cambios Wix ni se activaron cron/jobs.
- UBL/XSD offline no significa Schematron EN 16931 completo, firma XAdES, aceptación AEAT ni remisión fiscal.
- Los inventarios y mapas de linaje son evidencia estática; no prueban Runtime ni sincronización del Test Site con Git.

**Prioridades:** ejecutar el preflight en Wix Preview cuando se autorice la prueba controlada; verificar permisos efectivos y completar E2E SharePoint read-back en fase autorizada. Mantener RELEASE NO-GO.

---

> El contenido histórico que sigue se conserva para trazabilidad, pero sus SHA, listas de PR abiertas, prioridades y estados anteriores están supersedidos por este encabezado y por el informe de consolidación enlazado.

# STATE-NOW — estado operativo

**Corte verificado:** 2026-12-22 07:51 UTC  
**Repo:** `nachoortegazgz/marianmadridz` · **rama:** `main` · **SHA:** `6eee91127b335e50dba03b7541d906e5a15b7abf`  
**Release:** **NO-GO**. No autoriza publicación Wix, producción fiscal, cobros reales, notificaciones, escritores externos, jobs ni cambios de tenant.

## Estado de integración verificado

PR fusionadas en esta secuencia (solo GitHub; no implica Runtime ni despliegue Wix):
- #1527 — borradores legales internos y checklist; commit `d64267280ebdd68768075b336411c93cad1db34c`. No publicados; requieren revisión jurídica y datos societarios.
- #1536 — corrección inicial de política laboral; commit `081c97851e3656942965a8c7d647043ef212e940`. La CI posterior mostró que la regex CSV aún era inválida; no considerar este commit como corrección definitiva.
- #1520 — documentación de entrega de Wix Backend Events y restricciones npm/Velo; commit `bfcfa3771c281ca7595aacfbbca0f0e583277276`.
- #1521 — inventario estático de 1.230 campos CMS y contrato de placeholders; commit `d64876efd7fd76530d12b994a7c394ff0c017151`. No aprueba mappings legales ni columnas destino.
- #1542 — corrección definitiva de la regex CSV, commit `6eee91127b335e50dba03b7541d906e5a15b7abf`. PR CI: Layer 1, Layer 2, suite offline completa, pruebas P0, SDK checks, ESLint y Wix platform guards SUCCESS en HEAD `ae4cca2f4391b9038a1bfabd2c4a7da78734915c`. La fuente en main contiene `/^[\\s]*[=+@-]/`. El workflow push posterior a merge aún no tiene evidencia de ejecución final en esta lectura.

## Arquitectura externa — diseño vs implementación

- **Autoridad:** Wix Apps/CMS son SSOT de los hechos operativos por dominio. SharePoint es custodia documental/evidencial; Excel es derivado reconstruible, no ledger.
- **Diseño objetivo:** backend Wix como writer externo único mediante Microsoft Graph v1.0; Power Automate auxiliar para alertas y conciliación. No se autoriza un writer Power Automate alternativo.
- **No implementado/verificado:** Graph app-only desde Wix Runtime, generación XLSX compatible con Velo, carga/read-back/hash en SharePoint y E2E completo.
- **Retirada de código integrada en main (PR #1584, SHA 27d3caf68f48d573fcf0e44f3162aeb931566ea4):** se eliminaron callsites, módulos, endpoints, panel y cron RAW sin cambiar las escrituras nativas. La colección CMS está eliminada y su ausencia verificada (DELETE 200; GET 404 WDE0025; 0 registros antes del borrado). Falta sincronizar y validar el código en Wix Classic Runtime. No existe aún un exportador general Wix→SharePoint certificado.
- **Biblioteca documental:** `MarianMadrid_RegistroFiscal` es la referencia de diseño documentada; su configuración, ACL y estado tenant deben revalidarse mediante lectura actual antes de cualquier operación.

## Inventario y linaje

- Snapshot CMS versionado: 45 colecciones (16 NATIVE, 29 WIX_APP), 1.230 campos; corte 2026-12-17. No es lectura live actual.
- Registro canónico incorporado en #1521: todos los campos permanecen `INVENTORIADO_NOT_MAPPED`, sin columna destino ni mapping legal aprobado.
- Linaje estático documentado en PR #1513: 7 colecciones/481 campos; 357 con referencias literales y 124 sin coincidencia en módulos inspeccionados; 749 restantes no inspeccionados. Las 9.758 coincidencias textuales no prueban semántica, ejecución ni Runtime. #1513 sigue pendiente de CI final e integración.

## PRs abiertas y bloqueos observados

- #1513 linaje estático: CI en reejecución tras actualizar base; no fusionar hasta PASS.
- #1514 roadmap MVP: CI en reejecución; documento de planificación, no autorización de efectos.
- #1539 inventario Pages/Stores: CI en reejecución; distingue rutas Git de observaciones Test Site.
- #1540 UBL 2.1 / CreditNote R1–R5: CI en reejecución; mantener aislado y sin integración con remisión AEAT. XSD no equivale a Schematron EN 16931 ni a conformidad fiscal completa.
- #1525 correcciones TPV: tests offline SUCCESS en HEAD previo; requiere revisar rate limiting anónimo y confirmar firmas SDK antes de integración.
- #1526 widgets: tests offline SUCCESS en HEAD previo; dirección y cambios de HTML requieren verificación contra datos oficiales/Editor Wix.
- #1522 y #1523 retirada de sidecars RAW: no integrar hasta que la captura externa durable alternativa esté implementada y probada; la persistencia nativa Wix debe seguir íntegra.
- #1515–#1519, #1524: documentación con solapamientos/arquitectura histórica; consolidar antes de integrar. No fusionar borradores obsoletos de PA-01..PA-05 como diseños activos.

## Gates permanentes

- Reservas duales F1/F2 conservan Bookings V2 y la saga; no sustituir por multi-service.
- TPV: efectivo, tarjeta externa, Bizum, mixtos secuenciales, devoluciones, movimientos, arqueo X, cierre Z e histórico; segundo recuento prevalece. `tpvCierres.web.js` es único responsable del cierre Z; histórico solo lectura.
- Acceso TPV: roles Wix `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`; no duplicar autorización.
- Veri*Factu fuera del MVP; solo `TEST_EXTERNAL`. Producción fiscal bloqueada.
- No ejecutar cobros/capturas reales, notificaciones, automatizaciones/jobs, writers externos, remisiones AEAT, cambios ACL/secretos ni publicación sin autorización y gates.
- CI/offline no demuestra Wix Runtime, tenant, Preview/Published, permisos efectivos, E2E, SharePoint read-back ni release.

**Siguiente prioridad:** mantener main con CI íntegra; completar #1513/#1539/#1514 tras CI; revisar #1540 como componente aislado; corregir PRs TPV sin pérdida de captura; consolidar documentación canónica y actualizar este archivo con SHA/checks exactos.

---

## Historial documental anterior (conservar como evidencia, no como estado vigente)


**Corte de reconciliación documental:** 2026-12-22  
**Repo:** `nachoortegazgz/marianmadridz` · **rama:** `main`  
**HEAD funcional verificado tras merge PR #1507 (2026-12-22):** `c974da46936a1afc6e4051f70c85820e88c86366`  
**HEAD base de la reconciliación documental anterior:** `e4b70d9a928fc8be8295e78549520bcb08407b2d`  
**Baseline funcional previo a barreras de seguridad verificado:** `b4c6b495c49b4bcf462686b06608d0c91e8d7220` (referencia histórica de comparación; no es HEAD ni acredita runtime actual).  
Release comercial permanece **NO-GO**. No autoriza publicación Wix, producción, pagos, notificaciones, writers fiscales ni automatizaciones.

## Snapshot histórico — 2026-12-21 (superseded; no usar como estado actual)
- GitHub Branch API confirma el HEAD indicado; commit: `Remove Gitleaks from verification workflows (#1497)`, 2026-12-19.
- Backend offline quality: run [50504183607](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50504183607) **SUCCESS**. Solo acredita los controles ejecutados en ese workflow/SHA.
- PR #1497 retiró `.github/workflows/secret-scan.yml`. No declarar secret scanning actual PASS; los resultados históricos no son un control vigente.
- Wix Test Site: run [50434428940](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50434428940) **FAILURE**. La evidencia de PR #1495 atribuye el bloqueo a sitio Draft / HTTP 404.
- PR #1496 integró diagnóstico de navegación; falta dispatch manual autenticado para obtener/verificar el origen real del frame.
- No hay evidencia de Wix Runtime PASS, E2E autenticado ni read-back que permita declarar GO.
- PR #1498 está abierta y marcada Ready for review (no Draft); contiene únicamente documentación y archivo histórico. No está fusionada. Consultar el HEAD y los checks vigentes directamente en [PR #1498](https://github.com/nachoortegazgz/marianmadridz/pull/1498); no fijar aquí el SHA de la rama para evitar autodesactualización.
- Documentation quality run [50891818729](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50891818729) y Backend offline quality run [50891818507](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50891818507) terminaron SUCCESS sobre el SHA `ea4c2ea040709202daf30e1a0e86af705c404a47`, no sobre commits posteriores. En el backend, audit de dependencias y publicación de informe npm quedaron SKIPPED; no interpretar como audit PASS.

## Invariantes de datos confirmados por contrato
- La topología confirmada es la misma colección física `MovimientosCaja`. No hay dos colecciones físicas ni una caja unificada. Mantener esta distinción al leer contratos históricos y código.

## Decisiones operativas heredadas — revalidar contra addenda posteriores
- CI/offline, smoke público read-only, Wix Preview/Runtime y tenant son capas distintas.
- No confundir Editor Preview con Test Site ni asumir aislamiento CMS por URL.
- No ejecutar escrituras E2E contra LIVE ni habilitar efectos externos por pasar CI.
- Mantener gates fiscales, pagos, notificaciones y writers según su configuración efectiva; comprobar código/configuración antes de cambiarlos.
- No modificar Wix CMS, publicar sitio, activar flujos/jobs, realizar pagos ni remitir AEAT en esta intervención.

## Prioridades registradas en el snapshot histórico — no vigentes
1. Revisar PR #1498 y sus checks sobre el SHA final; el primer backend gate falló por ausencia de la baseline funcional e invariantes de `MovimientosCaja` en este documento.
2. Ejecutar el procedimiento manual autenticado permitido para diagnóstico Wix, solo read-only; registrar resultado y origen observado.
3. Revalidar inventario CMS y permisos mediante lectura Wix actual antes de actualizar el diccionario; snapshots antiguos no son inventario live.
4. Revisar PR/issues abiertas y clasificar bloqueos por evidencia.
5. Mantener NO-GO hasta Runtime/E2E, permisos, integraciones y aceptación requeridos.

## Límites del snapshot histórico del 2026-12-21
No se ejecutó Wix Runtime, Preview autenticado, E2E, escritura CMS, SharePoint write/read-back, pagos, notificaciones, AEAT ni despliegue en esta intervención. No se verificó un run Documentation quality para el HEAD. La retirada de Gitleaks implica que no existe un PASS de secret scanning vigente en este HEAD.

**Historial y decisiones previas:** [AI-HISTORY](AI-HISTORY.md).  
**Snapshot operativo anterior:** [archivo 2026-12-18](archive/STATE-NOW-2026-12-18.md), solo evidencia histórica; revalidar todo dato externo.  
**Contratos y procedimientos:** [INDEX](INDEX.md).


## Addendum documental y Wix read-only — 2026-12-21

### Contratos documentales
- Se añadieron [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md) y [WIX-DEVELOPMENT-CONTRACT](WIX-DEVELOPMENT-CONTRACT.md) para separar instrucciones al agente de reglas de plataforma.
- README, INDEX, AI-CONTEXT, AGENTE y DOCUMENTATION-POLICY se actualizaron para establecer una secuencia única de lectura y precedencia documental. Los documentos históricos no se eliminaron.
- Fuentes Wix consultadas para esta alineación: [About Extending Wix Sites](https://dev.wix.com/docs/api-reference/articles/platform-overview/about-wix-site-development), [Develop with the SDK](https://dev.wix.com/docs/api-reference/articles/sdk-setup-and-usage/develop-with-the-sdk), [Identities](https://dev.wix.com/docs/overview/auth-permissions/identities), [Permission elevation](https://dev.wix.com/docs/overview/auth-permissions/elevation), [Data Permissions](https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/data-permissions/introduction). Las firmas Bookings V2 y APIs específicas siguen sujetas a verificación por método y versión instalada.

### Wix Automations — lectura autenticada
- Sitio consultado: Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`; GetSiteContext devolvió Draft.
- Query Automations V2 filtrada por estado ACTIVE y archived=false devolvió 7 registros, todos `origin=PREINSTALLED`; los siete presentan `settings.disableStatusChange=true`. No se modificaron.
- Consulta individual de `6e80b403-4903-4c5a-bfb7-d3b40ed014be` (Configuración de control laboral) devolvió `INACTIVE`, `origin=APPLICATION`, trigger programado y acción `agent_maker-delegate_to_llm`. La evidencia anterior ACTIVE está supersedida.
- Evidencia registrada en [issue #520](https://github.com/nachoortegazgz/marianmadridz/issues/520). No se leyó historial de ejecuciones ni se demostró envío de notificaciones.

### PR documental #1498
- Rama: `docs/reconcile-main-evidence-20261221`; PR abierta, no fusionada. La base main usada por esta intervención fue `70eaf572a201e3e935a381328b3a8003cb0c1db1`.
- Los workflows del SHA previo a esta nueva tanda documental no sustituyen los checks que deben ejecutarse sobre el HEAD final. Consultar el estado vivo de la PR y sus checks; no trasladar PASS de un SHA anterior.
- No se modificó código funcional, CMS, Wix Apps, automatizaciones, SharePoint, pagos ni configuración de producción.

### Límites
- No se ejecutó Wix Runtime/Preview, E2E, escrituras CMS, pagos, notificaciones, AEAT ni despliegue.
- Release comercial permanece **NO-GO**. La contención de efectos de las siete automatizaciones activas y la prueba Runtime de permisos siguen pendientes.


## Addendum de trazabilidad de implementación — 2026-12-21

- La PR #1498 tiene Documentation quality y Backend offline quality **SUCCESS** sobre HEAD `242159430447cff4bb6d4c5c847b04bc7ef759d4`. Evidencia limitada a workflows CI de ese SHA; no acredita Runtime ni tenant.
- Se creó [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md), que enlaza contratos, código y suites para CMS, seguridad, reservas, TPV y M365.
- CMS Draft: `Permissions.Anyone` en WebMethods no equivale a acceso anónimo autorizado; los guards backend usan `auth.getTokenInfo()` y vinculación staff/rol. El modo Draft es config-driven, no verifica el lifecycle Published/Draft de Wix. El puente de hook usa Map en memoria y su ejecución entre instancias Runtime no está comprobada. CRUD no es uniforme por colección; ver matriz CMS.
- M365 RAW: existen call sites de productores en eventos, saga de reservas y TPV, pero el writer predeterminado no crea/injecta un Outbox adapter. El core exige ese adaptador, por lo que la ruta por defecto no persiste eventos. No conectar transporte ni cambiar el modo sintético sin diseño y gates.
- Reservas y TPV tienen suites offline incluidas en Layer 1/2, pero no hay evidencia de E2E Runtime y read-back de este corte.
- Issues relacionadas continúan abiertas: [#1403 CMS Draft](https://github.com/nachoortegazgz/marianmadridz/issues/1403), [#173 M365](https://github.com/nachoortegazgz/marianmadridz/issues/173), [#523 CitasF2](https://github.com/nachoortegazgz/marianmadridz/issues/523), [#525 CajaActual](https://github.com/nachoortegazgz/marianmadridz/issues/525), [#522 Bookings payment flags](https://github.com/nachoortegazgz/marianmadridz/issues/522), [#471 TPV Sandbox](https://github.com/nachoortegazgz/marianmadridz/issues/471), [#435 TPV Runtime](https://github.com/nachoortegazgz/marianmadridz/issues/435).
- Release comercial permanece **NO-GO**. No se modificó código funcional, CMS, SharePoint, permisos, automatizaciones, pagos ni configuración Wix.

- Reconciliadas las guías operativas M365/RAW que aún citaban latches globales retirados: `OPERATIONS-QUICK-REFERENCE`, `M365-RAW-BACKLOG`, preflight M365, Phase 3, matriz Wix-SharePoint y contratos RAW ahora apuntan al estado efectivo y al bloqueo del adaptador Outbox. Las auditorías fechadas conservan su evidencia histórica.
- Contrato Wix refinado: `@wix/data` Items dispara hooks; el DAL actual no pasa `suppressHooks`. La opción Velo `WixDataOptions.suppressHooks` no debe extrapolarse al SDK sin schema específico.

- Documentation quality run [50895241191](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50895241191) terminó SUCCESS sobre SHA `20f813376847507ef67d40b797d1320e975e8951`; el checker incremental de enlaces pasó. Backend offline run [50895241212](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50895241212) terminó CANCELLED tras Layer 1 y Layer 2 SUCCESS; la suite offline completa fue cancelada por commits posteriores. Estos resultados no son evidencia del HEAD posterior `0eb40ea8201be0498e09256658fc72b056c7363b`.

## Validación final de trazabilidad — 2026-12-21

- La referencia de HEAD vigente es la cabecera de [PR #1498](https://github.com/nachoortegazgz/marianmadridz/pull/1498); no duplicar SHA móvil aquí. La última validación terminal completa corresponde al SHA `6dcf7fed485469e01f8b0930eb4deb415f2fd395`; los commits posteriores solo modifican documentación.
- Documentation quality [50896456534](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50896456534): SUCCESS; `Markdown local links` SUCCESS; barrido integral SKIPPED por evento pull_request.
- Backend offline quality gates [50896456682](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50896456682): SUCCESS; Layer 1, Layer 2, suite offline completa, P0 tests, verificaciones SDK y ESLint SUCCESS. Audit de dependencias e informe npm SKIPPED.
- Tras la última rectificación documental, la nueva ejecución Documentation quality debe consultarse en la cabecera actual de la PR; no se extrapola el estado de runs de commits anteriores.
- Los PASS anteriores no acreditan Wix Runtime, identidad/ACL efectiva, persistencia CMS, SharePoint/Graph, Power Automate ni E2E.
- PR #1498 sigue abierta y no fusionada. Release comercial permanece **NO-GO**.


## Reconciliación conectada — 2026-12-22

**Precedencia:** este addendum es la referencia documental más reciente para el corte 2026-12-22 y prevalece sobre el snapshot histórico inicial de 2026-12-21. El HEAD citado en la cabecera es la base de la PR de reconciliación, no el SHA posterior de merge. La configuración live de Power Automate no pudo releerse por agotamiento de cuota; por tanto, no se afirma un estado actual de flows.

Esta sección supersede cualquier estado/identificador anterior que discrepe. La evidencia distingue inventario documental, lectura efectiva y elementos no verificables:

- Power Automate: el inventario actual no pudo ejecutarse porque FlowStudio devolvió el límite MCP Starter 100/100, 0 llamadas restantes. No se afirma un estado live actual de PA-01..PA-05. Último read-back admin disponible (2026-12-18): PA-02 1025e1f2-d07a-ca1e-3a70-88feb0177d1c, PA-03 28f4d409-9c3b-4db6-1ab0-b3db774c2c03 y PA-05 8634131e-c739-ced0-7ef6-632b81772396 estaban Stopped; PA-01 y PA-04 no estaban creados. La documentación anterior que dice 0 flows o tres flows es un snapshot fechado, no estado live de hoy. PA-01/PA-04 se especifican en el repositorio, pero no se declaran desplegados.
- GUID actuales: MM_IntegrationEvents 60c686d6-bd3e-4701-b5f7-ffd4c543e060; MM_IntegrationReconciliation 819ecc1a-621a-4af7-bb58-f5f028970eb2; MM_IntegrationDeadLetter 818151b5-b90f-4835-9121-fe8e262baddf; MM_IntegrationHealth b05eea01-5c64-4a66-9d2a-c31b2ce56b2b; lista MarianMadrid_RegistroFiscal e5041520-5d71-46fa-9553-cb2c74faaf01; Drive ID b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B.
- Particiones: 2026/12 read-back 10/10; 2027/01 read-back 0/10. El script de provisión usa -Periods, no -Months.
- Permisos Integrantes: write en raíces 01–04 y 06, read en 08. No afirmar hardening aplicado. Define-SharePointRoles.ps1 recibe -ClientId, no -PnPClientId; su Apply no crea el rol append-only Wix.
- Identidad QA Wix: contacto único por email+tlf, display Nacho Ortega, Contact ID 8ab85259-018b-4efe-a988-97dfa2cf6a87, email nachoortegazgz@gmail.com, teléfono +34666724634; Member APPROVED. Reservas: 0 activas; 23 canceladas históricas, de las cuales 2 conservan paymentStatus=PAID. No se modificó contacto ni reservas.
- Límite operativo: FlowStudio MCP Starter 100/100 agotado; no se pudieron consultar ni modificar flows. No confundir contratos versionados con despliegue tenant.
- Gates: PA-01..PA-05 deben permanecer OFF/Stopped al crearse. Sin conectores HTTP/Premium. No se autoriza ni infiere activación, notificaciones, escritura RAW, writer externo ni efecto fiscal. RELEASE: NO-GO.

### Parámetros operativos canónicos
- Provision-SharePointMonthlyPartitions.ps1: -Mode Audit|Apply -TenantId <GUID> -Periods @('2027/01').
- Define-SharePointRoles.ps1: -SiteUrl <canonical> -ClientId <APP-REGISTRATION-GUID> -Tenant marianmadrid.onmicrosoft.com -LibraryName MarianMadrid_RegistroFiscal; -Apply solo tras revisar preflight. El script configura Integrantes Read y versionado/NoCrawl, pero no crea el rol Wix append-only.

### Contratos PA-01 / PA-04
Los contratos cerrados y el manifiesto están en PA-01-PA-04-APPLY-MANIFEST.json, PA-01-MM-Raw-Ingest-Monitor.md y PA-04-MM-Raw-DeadLetter.md. PA-01 admite diez rutas canónicas y periodos explícitos 2026/12 o 2027/01; valida ruta relativa y segmentos exactos. PA-04 valida allowlist cerrada, minimiza datos y deduplica. Son artefactos preparados para aplicación, no prueba de que los flows estén importados o guardados en el tenant.

## Verificación posterior de reconciliación — 2026-12-22

- PR #1504 integrada por squash; merge commit y HEAD de main: `bc3fe7515e3d6893263aa8fdf273ebf686e3eb99`. La PR solo modificó documentación; no cambió Wix, M365, flows, permisos, datos ni gates.
- Backend offline quality gates PR #1504: run [50938062799](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50938062799) **SUCCESS** sobre head `7282bc5289637fe34153ed52cba8f91b948b9bd3`; Layer 1, Layer 2, suite offline completa, tests P0 cambiados, contratos SDK y ESLint finalizaron SUCCESS. Audit de dependencias e informe npm quedaron SKIPPED.
- Documentation quality PR #1504: run [50938062897](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50938062897) **SUCCESS** sobre el mismo head.
- Documentation quality post-merge: run [50938320021](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50938320021) **SUCCESS** sobre main `bc3fe7515e3d6893263aa8fdf273ebf686e3eb99`.
- Backend offline quality gates post-merge run [50938319948](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50938319948): **SUCCESS** sobre main `bc3fe7515e3d6893263aa8fdf273ebf686e3eb99`.
- Wix Automations: la lectura conectada del 2026-12-22 confirma siete automatizaciones ACTIVE PREINSTALLED y el workflow de control laboral `6e80b403-4903-4c5a-bfb7-d3b40ed014be` en INACTIVE. El detalle y límites están en [issue #520](https://github.com/nachoortegazgz/marianmadridz/issues/520).
- RELEASE permanece **NO-GO**. No se ha ejecutado E2E, pago, notificación, escritura CMS, cambio de permisos, activación de automatizaciones ni despliegue Wix.


## Addendum — CMS Sandbox / Live y corrección de clasificación Preview (2026-12-22)

### Integración de seguridad CMS
- PR #1507 [fix(qa): separate Wix Preview CMS Sandbox from Live app data](https://github.com/nachoortegazgz/marianmadridz/pull/1507) fusionada por squash; merge SHA / HEAD funcional verificado: `c974da46936a1afc6e4051f70c85820e88c86366`.
- Backend offline CI PR [50940834508](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50940834508): SUCCESS sobre SHA exacto `84934d50042ff5e4044a62dc523a8ea971aae168`.
- Documentation quality PR [50940834543](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50940834543): SUCCESS sobre el mismo SHA.
- Backend offline post-merge CI [50941076704](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50941076704): SUCCESS sobre main `c974da46936a1afc6e4051f70c85820e88c86366`.
- Documentation quality post-merge [50941076723](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50941076723): SUCCESS sobre el mismo SHA.
- PR #1506 [fix(cms): require durable scope for site owner hooks](https://github.com/nachoortegazgz/marianmadridz/pull/1506) fusionada por squash; merge SHA / HEAD main: `e61125eb6f082b9b10b098c30db9e475e16f084f`.
- Backend offline CI PR [50939083270](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50939083270): SUCCESS sobre SHA exacto `e48db2a287bc5190be9e7ec72e0d20d21b27d2ea`.
- Backend offline post-merge CI [50939532660](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50939532660): SUCCESS sobre main `e61125eb6f082b9b10b098c30db9e475e16f084f`.
- PR elimina el bypass de `siteOwner` sin scope server-side durable y actualiza el contrato/test de `CajaActual`. Runtime Wix y la prueba de vinculación de scope a Site ID/Draft siguen pendientes.

### Wix Editor Preview — aislamiento de datos
- GetSiteContext autenticado: Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`, Wix Editor clásico, Velo enabled, estado Draft.
- Get Site Data Usage con `consistentRead=true`: HTTP 200. Las 16 colecciones propias aparecen como `NATIVE`; LIVE 140 items / 215.687 bytes y SANDBOX 148 items / 222.294 bytes. La API no expone el estado actual del interruptor Sandbox; Wix conserva los datos sandbox hasta 7 días tras desactivarlo, por lo que la habilitación actual requiere comprobación visual en CMS Advanced Settings antes de cualquier escritura.
- Lecturas diferenciales especialmente relevantes: `ControlOperativo` LIVE 1 / SANDBOX 9; `CajaActual` LIVE 0 / SANDBOX 1. No se modificaron datos ni se sincronizó Sandbox → Live.
- Dictamen y desglose: [auditoría de aislamiento Wix Editor Preview Sandbox/Live](audits/2026-12-22-wix-editor-preview-sandbox-live-isolation.md).
- Wix documenta que Editor Preview usa Sandbox para colecciones CMS nativas cuando está habilitado. Las colecciones de Wix Apps solo tienen versión LIVE y sus cambios en Preview se reflejan en el sitio publicado. Por tanto, Sandbox CMS no aísla Orders, Bookings, Payments ni otras colecciones administradas por Apps.
- El workflow TPV usaba una URL `external_preview` del mismo Site ID, no un sitio Wix independiente. PR #1507 corrige el nombre del entorno, informa que Wix Apps permanecen LIVE y añade gates de atestación del interruptor Sandbox y reconocimiento explícito de escrituras E2E sobre Wix App collections LIVE. PR fusionada y CI PR/post-merge SUCCESS; ver detalle arriba.
- Siete automatizaciones preinstaladas permanecen ACTIVE según la lectura Wix del 2026-12-22; no se modificaron. La contención total de notificaciones/efectos sigue sin demostrarse.
- Runtime Preview con lectura/escritura controlada y read-back comparativo Sandbox/LIVE: NOT RUN. E2E con escrituras de Wix Apps: BLOCKED hasta demostrar contención de efectos externos y obtener las confirmaciones de riesgo requeridas.
- RELEASE permanece **NO-GO**. No ejecutar sync Sandbox → Live, publicar, activar automatizaciones, cobros reales, notificaciones ni escritores fiscales.

## Addendum — autorización y comprobación de capa externa (2026-12-22)

- HEAD real de `main` consultado mediante Branch API: `767b736e43161a931ddb619535dbdb2c8bcd4080` (merge PR #1509). La referencia anterior a `e61125eb` en el encabezado/addenda está supersedida por este HEAD.
- PR #1510 corrige el ámbito de `safeUrl`; CI Backend run `50957685479` terminó SUCCESS sobre commit `bf73d4de535a076dec3722372f7d55bde218d43e`. La PR sigue abierta y no está integrada. Preview Runtime autenticado y E2E TPV continúan sin verificar.
- Se verificaron las conexiones SharePoint `marian@` y `admin@`. `marian@` se utilizó para escritura documental; `admin@` para leer la matriz ACL. Ambas identidades tienen `write` en las ocho raíces y el subárbol RAW. No se cambiaron ACL porque no faltaba el permiso solicitado.
- Matriz y alcance por raíz, diez rutas RAW, particiones 2026/12, ausencia de 2027/01, resultado del intento de aprovisionamiento y límites de la prueba delegada quedan registrados en [auditoría de autenticación, ACL y rutas](audits/2026-12-22-CAPA-EXTERNA-AUTH-ACL-ROUTING.md).
- Se subió con `marian@` una copia de la evidencia a `MarianMadrid_RegistroFiscal/08_Auditoria_y_Trazabilidad/ADRs_Decisiones_Arquitectura/MM-CAPA-EXTERNA-AUTH-ACL-ROUTING-20261222.md`. El item fue creado por Marian Madrid y quedó en versión 1.0.
- La prueba delegada de archivo `PRUEBA-ROUNDTRIP-CAPA3-20261222-v2.json` mantiene SHA-256 coincidente tras read-back. No acredita el principal app-only de Wix.
- El writer Wix → Graph sigue bloqueado por ausencia del adaptador Outbox predeterminado; el wrapper fuerza `synthetic-qa` y los productores de negocio no inyectan el adaptador. No conectarlo a eventos reales hasta disponer de una vía de QA aislada que solo acepte fixtures `PRUEBA`.
- Las diez particiones 2026/12 existen. 2027/01 no existe en las rutas inspeccionadas. El intento de crear carpetas no tuvo éxito (NOT_FOUND al no poder seleccionar el Drive canónico con esa acción; última llamada 429). No se creó ninguna carpeta.
- No se modificaron colecciones Wix, datos transaccionales, secretos, permisos, automatizaciones ni flujos. No se desplegó código. RELEASE permanece **NO-GO**.


## Addendum — integración TPV #1547 y #1549 (2026-12-22)

- PR #1547 **MERGED** a las 08:07:24Z. Merge commit `36e784ec7aed2d2c9388aa4cdbc1df3914e546ac`; retirado el sidecar RAW no durable de cierre Z. El commit pasó a ser la nueva base de `main`.
- PR #1549 **MERGED** a las 08:08:02Z. Merge commit `efce65bf1e1a2c74423d143929d4a9de839c933c`; padres verificados: `36e784ec7aed2d2c9388aa4cdbc1df3914e546ac` (main con #1547) y `955e48d22e36985ec0117cc4d0bcb0fb8ced8b29` (HEAD validado de #1549).
- Checks sobre el HEAD exacto de #1549: Backend quality gates **SUCCESS** y platform-guards **SUCCESS**. GitHub confirmó `mergeable=true`, `mergeable_state=clean` antes de la integración concurrente.
- El diff del merge final de #1549 contiene únicamente consistencia fuerte, payment intents y contratos/rate-limit asociados; no reintroduce `tpvCierres.web.js` ni el sidecar RAW retirado por #1547.
- `main` verificado tras ambas integraciones: `efce65bf1e1a2c74423d143929d4a9de839c933c`.
- Estas integraciones son cambios de código/contratos con CI offline. No acreditan pruebas Runtime Wix, publicación, pagos reales, ni certificación OAuth app-only Wix → Graph → SharePoint.
- La certificación Wix–Graph–SharePoint permanece **PENDIENTE**. No se modificaron secretos, ACL, datos CMS, automatizaciones ni publicación Wix. RELEASE permanece **NO-GO**.

## Addendum final de merges y gates — 2026-12-22

- #1546 HEAD `59b0b241`: Backend 196 suites / 1.631 PASS; platform-guards PASS. Merge `b6eb116b`.
- #1553 HEAD `2aaebfee`: Backend 199 suites / 1.647 PASS; platform-guards PASS. Merge `e1c9da5e`.
- #1547 HEAD `f8557405`: Backend 198 suites / 1.644 PASS; platform-guards PASS. Merge `36e784ec`.
- #1549 HEAD `955e48d2`: Backend 200 suites / 1.651 PASS; platform-guards PASS. Merge `efce65bf`.
- #1540 HEAD `2d3c7f37`: Backend 198 suites / 1.644 PASS; validator/gateway PASS; 15 XSD files, 2 root schemas, network disabled; Python suites 18 + 21 tests PASS. Merge `edbd18bd`.
- #1534: gate pre-cutover (3 tests PASS), diseño CMS Test/Live y Graph; #1532: guardas de consentimiento/consistencia. #1548: consolidación documental STATE-NOW/AI-CONTEXT; #1552: auditoría Pages/Stores. Todos MERGED.

La certificación Runtime Wix/M365/AEAT continúa pendiente. No lanzar writes ni publicar por inferencia de CI.


---

## Reconciliación documental de PR — 2026-12-23 (actualización posterior)

- HEAD de `main` utilizado como base de la reconciliación: `18aacc0749bbafda3f0a2d3ae6d2cbea11b12346`. PR #1629 ya estaba integrada. Sus checks post-merge Backend offline quality gates y Documentation quality: SUCCESS sobre ese SHA.
- PR #1620: CLOSED sin merge por introducir `wix-members-backend`, incompatible con el contrato Wix Classic + Velo + JavaScript SDK V2 vigente. No se elimina ni debilita el guard backend TPV.
- PR #1622: no integrar directamente; base antigua `377b98068e953a5c819a209fc16d02a8817bb1e9`, 13 commits ahead y 6 behind. El cambio de workflow está supersedido por #1629. La sustitución completa de este STATE-NOW se descarta para no perder addenda posteriores a aquella base.
- Se conserva este documento íntegro. Snapshot previo exacto archivado en `archive/STATE-NOW-2026-12-23-pre-reconciliation.md` dentro de la PR documental nueva.
- La PR documental nueva no altera Wix, CMS, pagos, reservas, automatizaciones, secretos, permisos, fiscalidad ni SharePoint. Runtime/E2E siguen sujetos a los gates y limitaciones ya indicados en este documento.
