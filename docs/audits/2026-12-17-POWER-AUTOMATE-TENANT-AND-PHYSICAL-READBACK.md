# Read-back real de Power Automate y rutas SharePoint — 2026-12-17

## Dictamen

**La implementación PA sigue incompleta, pero hay una superficie de lectura y administración de flows expuesta a esta sesión mediante FlowStudio.** El inventario admin del entorno Default-f1524d4e-8509-4e25-b280-dc69d338c1f5 devuelve 0 flows. Las conexiones y los metadatos de entorno son consultables; se puede leer/actualizar flows existentes, pero no se ha creado ni activado ninguno. El inventario de 0 flows debe interpretarse junto con la confirmación previa del operador de que los flows heredados se eliminaron. FlowStudio expone update_live_flow, que crea un flow nuevo si se omite flowName; la capacidad está confirmada por su esquema, pero no se ha invocado y no se ha creado ningún flow.

Se ejecutaron lecturas reales de Wix y SharePoint para cerrar los prerequisitos técnicos y detectar bloqueos concretos. No se modificaron flujos, listas, carpetas, permisos, conexiones ni datos.

## 1. Recursos disponibles y límites

| Recurso | Resultado |
|---|---|
| Wix MCP | Disponible; lectura autenticada del sitio y APIs Wix |
| SharePoint connector | Disponible; lectura Graph de sitio, listas, carpetas y permisos de elementos |
| GitHub connector | Disponible; lectura y cambios controlados en repositorio |
| FlowStudio Power Automate | Disponible; inventario owner/admin, lectura, actualización y run history |
| Power Platform Admin V2 | Conexión registrada como Connected; sin operación de test de conexión declarada |
| Creación de flows nuevos | No se ha acreditado acción directa de creación; PA-01..PA-05 siguen sin desplegarse |
| HTTP arbitrario desde SharePoint connector | Existe la acción SharePoint Send an HTTP request to SharePoint dentro de flujos; no se ha ejecutado ni se ha creado un flow para probarla |

No debe confundirse una conexión delegada funcional con el grant app-only de Wix. El inventario administrativo de flows y la lectura de conexiones son evidencia del entorno, no prueba de ejecución de los flujos de negocio.

## 2. Read-back de la biblioteca canónica

Identidad usada: conexión SharePoint ADMIN (admin@marianmadrid.es).

- Sitio resuelto por Graph: MarianMadridCumplimiento.
- Biblioteca: MarianMadrid_RegistroFiscal.
- Drive ID: b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B.
- List ID: e5041520-5d71-46fa-9553-cb2c74faaf01.
- El inventario del sitio devuelve dos bibliotecas visibles: Documentos y MarianMadrid_RegistroFiscal. El destino aprobado sigue siendo únicamente la segunda.
- Existen las cuatro listas técnicas MM_IntegrationEvents, MM_IntegrationReconciliation, MM_IntegrationDeadLetter y MM_IntegrationHealth, verificadas por Graph el 17-12-2026. El inventario actual devuelve 0 filas en cada una. La consulta read_live_table también devuelve columns: []; por tanto, el esquema físico de columnas, tipos, opciones, unicidad e índices continúa sin verificarse.

### Estructura física observada

Las ocho carpetas raíz canónicas existen:

1. 01_Facturacion_Emitida
2. 02_Facturacion_Recibida_Proveedores
3. 03_Cierres_Z_Diarios
4. 04_Libros_Registro_AEAT
5. 05_Paquetes_Gestoria_Trimestral
6. 06_Inventario_y_Stock
7. 07_Laboral_RD8_2019
8. 08_Auditoria_y_Trazabilidad

Bajo 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw existen las ocho carpetas terminales:
- 01_Reservas
- 02_Pedidos
- 03_Pagos_Transacciones
- 04_TPV
- 05_Caja_Movimientos
- 06_Devoluciones_Reembolsos
- 07_Facturas
- 08_Documentos

Las ocho carpetas terminales contienen la partición 2026/12. Se ha leído cada carpeta 2026 y se ha confirmado el subdirectorio 12 con childCount=0. No se observó 2027/01 en las raíces consultadas.

Inventario:
- 06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/2026/12 existe y está vacía (childCount=0).
- 07_Laboral_RD8_2019/2026/Registros_Horarios_Mensuales/12 existe y está vacía (childCount=0).
- También existe una carpeta legacy vacía 07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw; no forma parte de la ruta canónica del router y no debe usarse.
- No se observó _QA_SINTETICO en la raíz ni en los subárboles consultados.

**Consecuencia:** la jerarquía base coincide con el router, pero no hay destinos mensuales terminales disponibles. Como el writer y PA no crean carpetas, un evento RAW con ruta mensual ausente debe fallar cerrado como MISSING_CANONICAL_FOLDER. No se han creado carpetas para forzar una prueba.

## 3. Read-back Wix

- Sitio: 188bed94-177c-4bc9-a9f0-35080d874f3e.
- Colección: RawSourceOutbox.
- Conteo ejecutado con Wix Data API y consistentRead=true: **0 elementos**.
- El código actual de src/backend/exports/rawSourceOutbox.js todavía limita la consulta de pendientes a environment = synthetic-qa.
- src/backend/exports/exportService.web.js expone métricas de Outbox limitadas a synthetic-qa y una operación de verificación de paridad con permisos de usuario miembro/staff; no expone un contrato dedicado de lectura de recibos para identidad de servicio Power Automate.
- El endpoint GET-only autenticado, minimizado y de servicio a servicio que necesita PA-02 no está implementado ni desplegado.

**Consecuencia:** PA-02 no puede conciliar eventos Wix con archivos SharePoint. No hay filas Outbox que conciliar y no existe el endpoint de servicio requerido. No debe inferir conciliación completa a partir de un disparador SharePoint.

## 4. Estado de cada flujo

| Flujo | Estado real y bloqueo |
|---|---|
| PA-01 MM-Raw-Ingest-Monitor | Diseño definido; no creado en tenant. El trigger properties-only puede observar archivos, pero no existen listas de observación ni acción de creación de flow desde esta sesión. |
| PA-02 MM-Raw-Reconcile | Bloqueado por endpoint Wix GET-only ausente, Outbox vacía y falta de acción de administración PA. |
| PA-03 MM-Raw-Document-Verify | Diseño definido; no creado. Requiere PA child flow y evidencia de checksum/read-back del writer. |
| PA-04 MM-Raw-DeadLetter | Diseño definido; no creado. Requiere child flow y lista técnica aprobada. |
| PA-05 MM-Raw-Health | Diseño definido; no creado. Requiere listas/telemetría de los flujos y acción de administración PA. |

Los flujos históricos citados por el propietario (Wix Fiscal España, Gestor Wix Microsoft, FLUJO CIERRE Z DIARIO, FLUJO REGISTRO CONTA) siguen sin inventario ni definición verificados. No se han tocado.

## 5. Camino técnicamente correcto para cerrar la implementación

1. **Habilitar una superficie administrativa PA invocable**: Power Automate Management / Power Platform Admin V2 con las acciones List flows as Admin, Get flow as Admin (incluida definición), List owners, List connections y run history, o proporcionar un export de solución del entorno Default. No se necesita volver a autenticar las conexiones ya existentes; se necesita que la sesión tenga las acciones disponibles.
2. **Inventariar antes de editar** los cuatro flujos históricos y cualquier otro flow, incluidos desactivados/soft-deleted dentro del alcance. Exportar Flow ID, owner/co-owner, trigger, acciones, connection references, permisos, estado y run history; sanitizar tokens y secretos.
3. **Crear/actualizar dentro de una solución Power Platform** PA-01..PA-05 con connection references y variables no secretas declaradas. Mantener todos los flujos inactivos hasta validación. PA-01/03/04 solo se despliegan cuando las listas técnicas estén creadas con esquema, unicidad, retención y ACL aprobados.
4. **Resolver PA-02 sin endpoint público**: implementar un canal Wix autenticado de servicio a servicio, de solo lectura y con proyección minimizada, usando una credencial/flujo de autenticación admitido por las licencias y DLP del tenant. No usar HTTP Anyone. Si el tenant no dispone de conector estándar adecuado, PA-02 permanece en SHAREPOINT_OBSERVATION_ONLY hasta aprobar licencia/conector.
5. **No crear particiones automáticamente**. El dueño de la biblioteca debe provisionar y verificar por separado las particiones requeridas antes de cualquier captura; esta auditoría no autoriza hacerlo.
6. Ejecutar pruebas de solución en modo inactivo con datos sintéticos aislados y run history; probar rutas ausentes, idempotencia, dead-letter y ausencia de escrituras de archivo. No usar la biblioteca productiva para datos de prueba.

## 6. Gates mantenidos

- RAW_SOURCE_CAPTURE_MODE=disabled
- EXTERNAL_INTEGRATION_READ_ONLY=true
- AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false
- AEAT_TPV_FISCAL_WRITES_ENABLED=false
- LEGACY_CAJAS_FISCAL_WRITES_ENABLED=false
- STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false
- BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED=false
- RELEASE: NO-GO

**Resultado final:** read-back Wix/SharePoint ejecutado y bloqueos concretos documentados. Diseño PA sigue alineado, pero implementación tenant y conciliación end-to-end no completadas. No se ha simulado éxito ni se han realizado cambios de producción.


## Addendum de revalidación conectada — 2026-12-17, sesión posterior

Esta comprobación posterior dispone de acciones FlowStudio para lectura del entorno Power Platform. Prevalece sobre las afirmaciones anteriores de que no había ninguna acción invocable para listar flujos o conexiones; no convierte el diseño PA en una implementación desplegada.

### Power Automate / Power Apps

- Entorno consultado: `Default-f1524d4e-8509-4e25-b280-dc69d338c1f5`.
- `list_live_flows` en modo `admin`: 0 flujos.
- `list_live_flows` en modo `owner`: 0 flujos.
- `list_canvas_apps`: 0 aplicaciones Canvas.
- `list_live_connections`: 15 conexiones; todas devuelven estado `Connected`.
- Las tres conexiones SharePoint devuelven prueba de conexión HTTP 200 y enumeran el sitio canónico. Dos muestran `expirationTime` anteriores en sus metadatos, pero la prueba operativa sigue siendo 200; no se ha forzado una reautenticación.
- No se ha encontrado ningún flujo PA-01..PA-05 ni flujo histórico activo que modificar. No se ha creado ni activado ninguno.

### Listas técnicas

Las cuatro listas existen y sus lecturas GET devuelven cero elementos:

| Lista | List ID | Elementos |
|---|---|---:|
| MM_IntegrationEvents | `60c686d6-bd3e-4701-b5f7-ffd4c543e060` | 0 |
| MM_IntegrationReconciliation | `819ecc1a-621a-4af7-bb58-f5f028970eb2` | 0 |
| MM_IntegrationDeadLetter | `818151b5-b90f-4835-9121-fe8e262baddf` | 0 |
| MM_IntegrationHealth | `b05eea01-5c64-4a66-9d2a-c31b2ce56b2b` | 0 |

La lectura de tabla del conector devuelve `columns=[]` al no haber filas; por tanto, no acredita el esquema físico de columnas, tipos, unicidad, índices ni ACL de estas listas. El esquema documental de `docs/power-automate/SCHEMAS.md` sigue siendo el contrato esperado, no una prueba del esquema aplicado.

### Particiones RAW y permisos observados

- Las ocho carpetas terminales de dominio RAW tienen partición física `2026/12`; las ocho lecturas de esa partición devuelven cero archivos. Esta observación corrige la afirmación anterior de que no existía ninguna partición mensual. No se ha verificado aquí `2027/01`, inventario ni laboral.
- En las ocho carpetas terminales, `list_item_permissions` devuelve el mismo patrón: grupo Owners con `owner`, grupo `Integrantes` con `read`, dos asignaciones directas de cuentas humanas con `write`, una identidad federada con `owner` y un enlace `existingAccess` con `read`.
- No aparece un principal de aplicación Wix en esas concesiones de elemento. Esta lectura delegada no sustituye `GET /sites/{site-id}/permissions` y no permite concluir que el grant app-only `Sites.Selected` falte.
- Las tres conexiones SharePoint son delegadas; su HTTP 200 no acredita el principal de servicio de Wix ni su acceso app-only.

### Corrección de seguridad del script ACL

La versión anterior de `scripts/m365/Define-SharePointRoles.ps1` podía conceder el rol `Wix_AppendOnly_SinBorrado` —con capacidad de alta de elementos— al grupo general `Integrantes`. Eso ampliaba la capacidad de escritura a los miembros del grupo y no respetaba el modelo de writer único Wix.

La versión corregida:
- conserva `Integrantes` en `Read`;
- elimina asignaciones `Contribute`, `Write`, `Edit` y el rol append-only heredado cuando se ejecute con `-Apply`;
- incluye `07_Laboral_RD8_2019`;
- no concede escritura a usuarios ni aplicaciones;
- exige read-back y mantiene `-Apply` como acción explícita.

El script solo se ha modificado en GitHub. No se ha ejecutado contra SharePoint.

### Bloqueos que siguen abiertos

1. Grant app-only `Sites.Selected` y rol `write` del principal `7f2fe5bf-b5b2-483a-bafd-d3479e11ffef`: requiere lectura autoritativa Entra/Graph del sitio. No hay herramienta de administración Entra disponible en esta sesión.
2. Secret Wix `MM_RAW_RECONCILE_API_TOKEN`: no se ha verificado su provisión en Wix Secrets Manager. El endpoint GET-only `get_rawSourceReconcile` existe en el código, pero no se ha probado en Runtime ni sincronizado en esta sesión.
3. Esquemas físicos y ACL de las cuatro listas técnicas: requieren lectura de columnas y permisos con Graph/SharePoint REST o PnP.PowerShell.
4. Captura y entrega RAW siguen deshabilitadas; Outbox no tiene eventos que conciliar. No habilitar para compensar los bloqueos anteriores.

**Resultado de esta revalidación:** inventario Power Automate/Power Apps y conexiones realizado; listas y particiones consultadas; política ACL del grupo corregida en código. Sin cambios en recursos M365, sin creación/activación de flows, sin cambios de secretos o permisos y sin apertura de gates.


### Wix Secrets Manager — revalidación posterior

Se intentó consultar únicamente los metadatos de secretos mediante la operación oficial List Secret Info. La identidad Wix conectada devolvió HTTP 403; no se leyó ningún valor secreto ni se modificó configuración. Por tanto, la presencia actual de `MM_RAW_RECONCILE_API_TOKEN` no pudo revalidarse en esta sesión. El último inventario documentado de nombres no lo incluía; sigue pendiente de provisión/verificación por el operador en Wix Secrets Manager.


### Ampliación de particiones operativas — ocho dominios RAW

La lectura de los ocho directorios de dominio confirma que cada uno contiene únicamente la carpeta de año `2026`; dentro de ella solo aparece `12`. Las ocho particiones `2026/12` están vacías. No aparece carpeta `2027` ni partición `2027/01` en ninguno de los ocho dominios. No se crearon carpetas. Inventario y laboral siguen sin relectura completa en esta ampliación.


### Requisito de autorización para verificar el grant app-only del sitio

La documentación oficial de Microsoft Graph v1.0 confirma que `GET /sites/{siteId}/permissions` no admite permisos delegados; requiere permiso de aplicación `Sites.FullControl.All`. Por ello, las conexiones SharePoint delegadas que sí devuelven HTTP 200 no pueden verificar de forma concluyente el grant app-only de `wix-marianmadrid-capa3-sync`. No se debe añadir `Sites.FullControl.All` a la aplicación Wix: manténgase `Sites.Selected` y verifíquese el grant desde una identidad de auditoría app-only autorizada o desde el centro de administración de SharePoint.

La lectura de ACL de listas tiene un endpoint distinto (`GET /sites/{siteId}/lists/{listId}/permissions`), cuyo permiso delegado mínimo documentado es `Sites.Read.All`; el conector SharePoint disponible en esta sesión no expone ese endpoint ni la lectura de columnas. Fuentes: [Microsoft Graph — List permissions on a site](https://learn.microsoft.com/en-us/graph/api/site-list-permissions?view=graph-rest-1.0) y [List permissions on a list](https://learn.microsoft.com/en-us/graph/api/list-list-permissions?view=graph-rest-1.0).


### Límite de recuperación histórica — eventos ausentes del Outbox

La recuperación actual de `rawSourceRecovery.js` solo pagina y entrega registros `RAW_SOURCE_EVENT` que ya existen en el Outbox con estado `PENDING`; no reconstruye eventos ausentes consultando Wix Bookings u Orders. En el ensayo sintético anterior, el booking `af76060d-cad8-4a7c-b7f6-c115692a0155` no apareció en `CitasF2` ni en `ControlOperativo`, y el read-back de `RawSourceOutbox` devolvió cero registros y ningún marcador `BOOKING_CREATED`. Las evidencias manuales subidas a la raíz de auditoría no equivalen a una reserva RAW creada por el writer nativo.

La corrección de esta rama repara las próximas entregas de eventos; no hace backfill del booking histórico. Antes de declarar completa la cobertura, se necesita un proceso admin de backfill idempotente que lea el registro nativo Wix, genere una instantánea con procedencia `BACKFILL` claramente marcada y capture el resultado en Outbox; no debe inventar el eventId nativo ni modificar los registros históricos. No se ejecutó ni se creó dicho backfill en esta sesión.

## Addendum de revalidación conectada — 17-12-2026, 19:05 Europe/Madrid

Esta revalidación sustituye cualquier afirmación anterior incompatible con las lecturas siguientes. Solo se hicieron operaciones de lectura y pruebas de conexión; no se modificaron flujos, listas, carpetas, permisos, conexiones, secretos ni datos.

### Power Platform / Power Automate

- Entorno único devuelto: Default-f1524d4e-8509-4e25-b280-dc69d338c1f5, nombre marianmadrid (default), estado Succeeded, usuario con isAdmin=true, isMember=true y agentAccess=read-write.
- Inventario de flows en modo admin: 0 flows. PA-01..PA-05 no están desplegados ni activos.
- Inventario de conexiones: 15 conexiones. Las tres conexiones SharePoint (shared-sharepointonl-31f6443f-2ab9-41f5-ba3e-899f647339c7, shared-sharepointonl-289efe5e-af14-4196-ac15-6084ba6f580b y 56fe70fba34749dfb977f8c3d7df01ee) superaron la prueba nativa: HTTP 200 cada una. Dos muestran expirationTime anterior a la hora de la prueba, pero la autenticación delegada respondió correctamente; se registra la discrepancia del metadato sin calificarlas como fallidas. Esto no acredita el grant app-only de Wix.
- Las dos conexiones Flow Management y la conexión Power Platform Admin V2 aparecen como Connected; esos conectores no declaran una operación TestConnection. Aun así, la enumeración administrativa de entornos y el inventario admin de flows se ejecutaron correctamente; este último devolvió 0 flows.
- Las cuatro listas devuelven 0 filas. Aunque read_live_table no devuelve columnas cuando están vacías, el esquema dinámico de SharePoint PatchItem.item sí resolvió columnas, tipos, required y Choices: Events 15 columnas físicas, Reconciliation 9, DeadLetter 11 y Health 10. Title es required en las cuatro; las claves idempotentes aparecen opcionales. No se exponen Indexed/EnforceUniqueValues ni ACL por lista. Result carece de MISSING_IN_WIX_OUTBOX, CHECKSUM_UNVERIFIED, CHECKSUM_MISMATCH y DUPLICATE frente al plan; Domain contiene además rejected. No se insertaron filas.

### SharePoint — listas y ACL

- Las cuatro listas técnicas existen en el sitio, separadas de la biblioteca documental canónica. Sus IDs son: Events 60c686d6-bd3e-4701-b5f7-ffd4c543e060; Reconciliation 819ecc1a-621a-4af7-bb58-f5f028970eb2; DeadLetter 818151b5-b90f-4835-9121-fe8e262baddf; Health b05eea01-5c64-4a66-9d2a-c31b2ce56b2b.
- La ACL efectiva leída para 08_Auditoria_y_Trazabilidad muestra Integrantes con read y Propietarios con owner. También aparecen dos permisos directos write: admin@marianmadrid.es y marian@marianmadrid.onmicrosoft.com. No se alteraron; deben contrastarse con el modelo de administración previsto.
- La lectura de permisos de esa carpeta no demuestra ACL de las cuatro listas, ni herencia completa, ni el grant app-only de la aplicación Wix.

### Wix y límites mantenidos

- Wix devuelve el sitio Marian Madrid como Draft. No se sincronizó código ni se publicó.
- No se consultaron ni revelaron valores de secretos. No se habilitó RAW_SOURCE_CAPTURE_MODE, ni escrituras Graph, AEAT, TPV, caja o fichaje.
- El grant Sites.Selected de wix-marianmadrid-capa3-sync y la credencial MM_RAW_RECONCILE_API_TOKEN siguen sin verificación funcional desde Wix Runtime.

### Próximas acciones y gates

1. Verificar Indexed/EnforceUniqueValues y ACL efectiva por lista; resolver la divergencia de Choice Result (cuatro valores ausentes) y la categoría Domain=rejected antes de desplegar PA.
2. Verificar el grant app-only Sites.Selected con una identidad autorizada y confirmar por separado el permiso de sitio para la aplicación Wix.
3. Mantener monitorización de conexiones: las tres SharePoint pasan HTTP 200 actualmente, aunque dos timestamps expirationTime del inventario son anteriores a la prueba; investigar esa discrepancia con el propietario del entorno, sin recrear ni sustituir conexiones mientras sigan funcionando.
4. No crear PA-01..PA-05 hasta cerrar esquema/ACL y revisar diseño, propietario, conexiones y estrategia de idempotencia. Mantenerlos inactivos hasta aceptación.
5. Mantener backfill, captura RAW y entrega Graph bloqueados hasta aprobación de destino y prueba runtime sintética completa.

**Estado de salida:** sigue siendo NO-GO. Se ha reducido la incertidumbre del inventario PA y de la ACL de una carpeta; no se han satisfecho los gates de schema/ACL de listas, app-only, secreto, backfill ni E2E runtime.

## Addendum de particiones mensuales — 17-12-2026

Read-back directo de las diez rutas canónicas en MarianMadrid_RegistroFiscal, usando el drive ID explícito. Resultado: ocho dominios RAW más Inventario y Laboral tienen la carpeta 2026/12 creada y vacía. En los ocho dominios RAW, cada carpeta 2026 contiene únicamente 12; cada carpeta 12 tiene childCount=0. Inventario Movimientos_Fuente/2026/12 y Laboral 2026/Registros_Horarios_Mensuales/12 también tienen childCount=0. No se crearon ni modificaron carpetas durante esta lectura.

Por tanto, el bloqueo de particiones mensuales ya no es 2026/12: esa partición existe. La siguiente partición pendiente indicada en el plan es 2027/01, que no aparece en las raíces consultadas. No se crea automáticamente y su aprovisionamiento sigue sujeto a la aprobación del operador.

## Addendum de ACL laboral — 17-12-2026

Read-back directo de permisos efectivos de carpetas en MarianMadrid_RegistroFiscal:
- 08_Auditoria_y_Trazabilidad y su subcarpeta 01_Fuentes_Atomicas_Raw muestran Integrantes con read y Propietarios con owner. En el subárbol RAW esas asignaciones se heredan.
- La raíz 07_Laboral_RD8_2019 no muestra una asignación de Integrantes; sí muestra Propietarios con owner, dos concesiones directas write (admin@marianmadrid.es y marian@marianmadrid.onmicrosoft.com) y un enlace existingAccess con rol read. No se puede asumir que ese enlace sustituye la asignación del grupo.
- Define-SharePointRoles.ps1 ya incluye 07_Laboral_RD8_2019 y en modo Apply agregaría Read a Integrantes si falta, retirando solo los roles amplios/prohibidos del grupo. No se ejecutó -Apply; no se modificaron ACL.
- La presencia de dos permisos directos write en la raíz laboral debe contrastarse con el modelo de administración, pero no se retiraron. El script no concede ni revoca esos permisos individuales.

## Addendum de herencia ACL en raíces restringidas — 17-12-2026

Se inspeccionaron los descendientes existentes de 05_Paquetes_Gestoria_Trimestral/2026-T4 (Acuse_Envio_AEAT, Mayor_Contable, Resumen_IVA_IRPF) y de 07_Laboral_RD8_2019 (2026/Registros_Horarios_Mensuales y la carpeta hermana no canónica 01_Fuentes_Atomicas_Raw). Las asignaciones Graph devueltas en esos descendientes son heredadas desde la raíz y no muestran Integrantes; propietarios y las dos cuentas administrativas mantienen sus roles heredados. Se conservan los enlaces existingAccess de lectura observados; no se revocaron.

Las raíces 05 y 07 devuelven asignaciones directas (inherited_from null), mientras que los descendientes devuelven inherited_from no nulo. Esto es consistente con ACL únicas en las raíces, pero el booleano CSOM HasUniqueRoleAssignments no se ha leído directamente. El script actualizado comprobará ese booleano antes de cualquier cambio y abortará si no es único.

## Addendum de grupo Visitantes en Inventario — 17-12-2026

El read-back de 06_Inventario_y_Stock y de su ruta Movimientos_Fuente/2026/12 muestra también al grupo SharePoint Visitantes de la Marian Madrid - Archivo de Cumplimiento con rol read heredado. Integrantes aparece con write heredado. El script de PR #1463 solo corrige Integrantes; no cambia Visitantes ni permisos individuales. La pertenencia efectiva del grupo Visitantes no se ha podido enumerar desde los conectores disponibles, por lo que su acceso de lectura a Inventario queda como punto de revisión. No se revocó.

## Addendum de índices Wix — RawSourceOutbox — 17-12-2026

ListIndexes(RawSourceOutbox) devuelve solo dos índices SYSTEM activos: _createdDate DESC y _id ASC. No hay índices USER/AUTO sobre eventKey, recordType, status, environment, createdAt o deliveredAt.

La ausencia de índice unique en eventKey es intencional: el productor reserva eventos con `_id=raw_<SHA256(eventKey)>` y `insertOrRead`; el receipt usa otro `_id` determinista y comparte eventKey con el evento. Un índice unique sobre eventKey rompería ese contrato. Las pruebas offline verifican un único owner ante reservas concurrentes y checksum mismatch fail-closed; la semántica real del CMS todavía requiere Runtime sintético.

Queda una posible optimización de rendimiento: índices compuestos no únicos para filtros recordType/status/environment y ordenación temporal en listPending/listRecentDeliveredReceipts. No es un bloqueo de idempotencia por `_id`; medir antes de crear índices.
