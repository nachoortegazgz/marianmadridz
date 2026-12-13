# Ejecución M365 y capa externa — 2026-12-13

## Baseline
- Repositorio: `nachoortegazgz/marianmadridz`.
- HEAD de `main`: `6110f9d49d4f6126fae6d8cbdf2276f537d38105` (incluye PR #1250).
- Intervención externa: solo lectura. No se modificaron secretos, permisos, listas, carpetas, colecciones, flujos, datos ni históricos.

## Resultados

### Wix
- `GetSiteContext`: Marian Madrid Peluquería y Estética, Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`, estado Draft, Editor clásico y Velo habilitado.
- GET Wix Data Collections: HTTP 200; 44 colecciones. No existe `RawSourceOutbox` / `RAW Source Outbox`.
- Existen `RegistroIntegracion` y `AeatFiscalOutbox`, pero no satisfacen el contrato RAW. No reutilizar ni redirigir esas colecciones.
- No se creó ni modificó ninguna colección. No se identificó un sitio Wix QA independiente.

### SharePoint histórico
- Sitio `MarianMadridCumplimiento` y biblioteca `MarianMadrid_RegistroFiscal` localizados.
- Raíz: seis carpetas (`01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `06_Inventario_y_Stock`, `08_Auditoria_y_Trazabilidad`).
- El mapa canónico aprobado exige exactamente ocho raíces funcionales: las seis visibles más `05_Paquetes_Gestoria_Trimestral` y `07_Laboral_RD8_2019`. Estas dos últimas no aparecieron en la lectura actual y quedan pendientes de provisión en el Drive exacto. `09_Eventos_Operativos_Raw` está expresamente prohibida. `_QA_SINTETICO` no es una novena raíz: el QA se mantiene en el sitio aislado `marianmadrid-QA-Sintetico-Integraciones`.
- Inspección de hijos inmediatos: `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw` existe; `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw` existe con ocho subcarpetas (`01_Reservas`…`08_Documentos`), todas con `childCount=0`. `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente` también devuelve `childCount=0`. No se observó `07_Laboral_RD8_2019` como raíz de la biblioteca histórica.
- Las consultas recursivas posteriores encontraron throttling HTTP 429; el inventario completo queda PARCIAL. No se modificaron carpetas ni archivos.
- La lectura de permisos de biblioteca devolvió grupos/identidades con `roles: []`; no certifica acceso efectivo del gestor, cuentas nominadas ni principal app-only.

### SharePoint QA
- El aprovisionamiento anterior documenta el sitio aislado `marianmadrid-QA-Sintetico-Integraciones`, biblioteca `Documents`, grant app-only `Sites.Selected: write` y árbol sintético de 37 carpetas/diez rutas terminales.
- En esta sesión, `list_site_drives` sobre el sitio QA devolvió HTTP 403. No se pudo repetir el read-back con la identidad disponible. No se intentó crear carpetas/archivos como alternativa.

### Código RAW
- `sharePointGraph.js` separa el transporte RAW del C3. RAW usa constantes dedicadas para el sitio QA, Drive y biblioteca `Documents`; no consume los secretos de destino C3.
- RAW exige `environment === "synthetic-qa"`, SHA-256 previo, allowlist, `EXTERNAL_INTEGRATION_READ_ONLY` desactivado, bandera QA, token app-only, resolución de carpetas existentes, creación create-only (`conflictBehavior=fail`) y read-back SHA-256.
- El transporte C3 trimestral sigue separado, usa `MarianMadrid_RegistroFiscal` y el perfil de secretos C3; no es el canal de hechos fuente.
- `rawSourceWriter.js`, `rawSourceOutbox.js` y `rawSourceRecovery.js` implementan reserva determinista, recibo separado y recuperación. No se ha demostrado ejecución Runtime.
- `sharePointGraph.contract.test.mjs` fija contractualmente el writer RAW al sitio QA y a `Documents`.
- El wrapper público `rawSourceWriter.js` aplica `EXTERNAL_INTEGRATION_READ_ONLY` antes de reservar en CMS; con el latch activo devuelve `RAW_WRITER_EXTERNAL_READ_ONLY` sin reserva ni transporte. El core de pruebas está separado y no es una entrada Runtime prevista.
- No se encontró conexión del wrapper a productores de dominio Wix Runtime. No hay captura de eventos operativa.
- `EXTERNAL_INTEGRATION_READ_ONLY=true` permanece como barrera. No se añadió bandera ni se habilitó el writer.
- La búsqueda de callers en el repositorio encuentra `writeRawSourceEvent`, `createRawSourceOutboxAdapter` y `recoverPendingRawSourceEvents` solo en sus definiciones, tests y documentación; no hay wiring a los handlers Wix ni a un job de Runtime. El adaptador apunta a `RawSourceOutbox`, colección que falta en CMS. Por tanto, el código RAW actual es una implementación aislada/offline, no un capturador activo.

### Power Automate / Power Platform
- Las conexiones administrativas Power Automate Management y Power Platform Admin V2 constan como creadas/autenticadas por confirmación previa del propietario; no se solicitó reconexión.
- Esta sesión no expone acciones invocables para enumerar entornos, soluciones, flows, connection references, owners, DLP, ejecuciones o modificar flujos.
- No se afirma que el entorno esté vacío ni que PA-01..PA-05 estén creados. No se crearon conexiones duplicadas, soluciones o flujos; mantener los existentes Off hasta auditoría.

## Correcciones documentales en esta rama
1. `docs/STATE-NOW.md`: registra revalidación en vivo, throttling, bloqueo de acceso QA y límites de Power Automate.
2. `docs/architecture/RAW-SOURCE-REPOSITORY-ACTION-PLAN.md`: elimina la instrucción obsoleta de ejecutar `Provision-MarianaMadridFiscalFolders.ps1` contra el sitio histórico para aprovisionar QA. El árbol QA consta como provisionado; no duplicar carpetas.
3. `docs/audits/2026-12-13-SHAREPOINT-QA-GRANT-AND-WRITER-SINGLE-SOURCE.md`: addendum supersede el diagnóstico anterior a PR #1245 que atribuía al writer RAW el nombre de biblioteca histórico. El código actual usa sitio QA + `Documents`; `MarianMadrid_RegistroFiscal` corresponde al transporte C3.

## Checklist consolidada

| ID | Tarea | Estado | Evidencia / bloqueo |
|---|---|---|---|
| M365-01 | Sitio y biblioteca histórica | HECHO | Sitio/Drive resueltos; raíz leída. |
| M365-02 | Inventario físico recursivo | PARCIAL | Raíz e hijos inmediatos; 429 impidió completar recursión. |
| M365-03 | QA y diez rutas terminales | PARCIAL | Aprovisionamiento/read-back previo documentados; 403 impidió revalidación actual. |
| M365-04 | ACL efectiva de gestor, cuentas, sistema y app | PENDIENTE | `roles: []`; requiere inspección administrativa nominal. |
| M365-05 | Versionado, retención, Records Management, auditoría y DLP | PENDIENTE | Sin read-back administrativo actual. |
| M365-06 | Token app-only y grant desde Wix Runtime | PENDIENTE | Grant QA previo documentado; token y operación desde Wix no probados. |
| EXT-01 | Contratos raw por dominio y productores | PARCIAL | Envelope/outbox/transporte comunes; falta inventario completo, schemas por dominio y round-trip. |
| EXT-02 | Provisionar `RawSourceOutbox` en Wix aprobado | BLOQUEADO | Ausente en 44 colecciones; destino Wix Draft vs sitio QA no decidido. |
| EXT-03 | Exportación sin transformaciones | PARCIAL | C3 agregado y excluido; writer RAW separado. Falta cobertura Runtime por productor. |
| EXT-04 | Outbox, idempotencia, recuperación y recibos | PARCIAL | Implementación estática/tests presentes; CMS y Runtime pendientes. |
| EXT-05 | E2E Wix→Graph→SharePoint→SHA-256 | BLOQUEADO | Outbox ausente, read-only activo, acceso QA no revalidado. |
| PA-01 | Inventario entorno, soluciones y flows | BLOQUEADO POR HERRAMIENTA | Conexiones confirmadas; no hay acciones invocables en esta sesión. |
| PA-02 | Triggers, acciones, refs, DLP y owners | PENDIENTE | Requiere export de Solution/flows o superficie administrativa invocable. |
| PA-03 | Flujos auxiliares sin escritor duplicado | PENDIENTE | Diseño existe; no desplegar hasta auditar lo existente. |
| EXT-06 | Formatos, derivados y acuses de gestoría | PENDIENTE | Requiere validación de gestoría. |
| M365-07 | Gate producción, retención y protección borrado | PENDIENTE | No mover, modificar ni eliminar históricos en producción real. |

## Próxima secuencia segura
1. Recuperar acceso de lectura QA con identidad autorizada y verificar Drive, árbol y ACL sin escribir.
2. Completar inventario recursivo del histórico en lotes respetando `Retry-After`; documentar colisiones sin mover ni renombrar.
3. Aprobar mapa físico raw/derivados y ACL por identidad; separar laboral.
4. Decidir destino Wix de `RawSourceOutbox` (sitio Marian Madrid Draft o sitio Wix QA independiente) antes de crearla.
5. Habilitar acceso administrativo verificable a Power Automate o recibir export de solución; auditar antes de modificar.
6. Implementar schemas raw por dominio y pruebas round-trip/negativas, sin normalizadores ni agregadores.
7. Solo tras los gates anteriores, ejecutar prueba sintética controlada, sin cobros, AEAT ni notificaciones, y retirar la bandera al terminar.

## Invariantes
- No transformar ni clasificar hechos originales antes de almacenarlos.
- El gestor genera libros, asientos, conciliaciones e informes en zona derivada separada.
- Wix es el único escritor directo de datos/artefactos; Power Automate queda limitado a alertas y conciliación.
- Antes del despliegue real se permiten altas, modificaciones y borrados únicamente para pruebas controladas. En producción real no se moverán, modificarán ni eliminarán históricos.
- No habilitar producción por fusionar documentación o superar tests offline.

**Dictamen:** inspección y reconciliación documental realizadas; configuración M365 y E2E siguen NO-GO.


## Revalidación prioritaria M365 — 2026-12-13 (segunda sesión)

### Identidad y permisos del conector
- `get_profile` devuelve `marian@marianmadrid.onmicrosoft.com` (Marian Madrid). No es la identidad `admin@marianmadrid.es` que ejecutó el aprovisionamiento QA anterior.
- La conexión SharePoint primaria expone scopes delegados `sites.read.all`, `files.read.all`, `files.readwrite.all` y scopes de perfil/grupo; esto no acredita pertenencia ni permisos efectivos sobre cada sitio. No se debe inferir el grant app-only Wix desde esta conexión delegada.
- El sitio QA `/sites/marianmadrid-QA-Sintetico-Integraciones` devolvió HTTP 403 al resolverlo con la identidad actual. No se realizaron escrituras ni se intentó un workaround.
- El sitio histórico `/sites/MarianMadridCumplimiento` sí es accesible en lectura. Sus bibliotecas visibles son `Documentos` y `MarianMadrid_RegistroFiscal`. No se modificaron.

### Revisión física del Drive histórico (solo lectura)
- La raíz de `MarianMadrid_RegistroFiscal` devuelve seis carpetas: `01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `06_Inventario_y_Stock` y `08_Auditoria_y_Trazabilidad`.
- `04_Libros_Registro_AEAT` contiene las tres ramas existentes: bienes de inversión, facturas expedidas y facturas recibidas.
- `06_Inventario_y_Stock` contiene `03_Fuentes_Atomicas_Raw`, `Actas_Ajuste_Recuento` y `Cierres_Inventario_Anual`.
- `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw` devuelve exactamente ocho dominios (reservas, pedidos, pagos/transacciones, TPV, caja, devoluciones/reembolsos, facturas y documentos); las ocho carpetas estaban vacías en esta lectura.
- La biblioteca sigue sin mostrar las raíces canónicas `05_Paquetes_Gestoria_Trimestral` y `07_Laboral_RD8_2019`. No se crean en el histórico: la prioridad es desbloquear el sitio QA dedicado y verificar el mapa de destinos antes de cualquier aprovisionamiento.
- `list_item_permissions` de la biblioteca devuelve entradas de grupos/usuarios con `roles: []`; no certifica ACL efectiva del gestor, cuentas nominadas ni aplicación.

### Purview y Power Automate
- `get_sensitivity_labels` devuelve un catálogo vacío. No equivale a demostrar que no haya políticas de retención, Records Management, auditoría o DLP; esas configuraciones no se han podido leer desde las acciones disponibles.
- Búsqueda del directorio de plugins por `Power Automate` no devuelve un conector Power Automate/Power Platform. Tampoco hay acciones Microsoft Power Automate Management/Power Platform Admin disponibles en esta sesión. Las conexiones administrativas mencionadas en el historial no son invocables aquí; no se afirma que no existan.
- No se crearon ni editaron flujos, conexiones, sitios, bibliotecas, carpetas, permisos, etiquetas, listas ni registros.

### Prioridad de ejecución actual
1. Recuperar la conexión SharePoint con `admin@marianmadrid.es` (o conceder acceso mínimo y documentado a `marian@marianmadrid.onmicrosoft.com` al sitio QA) y verificar QA Site ID, biblioteca `Documents`, Drive ID, diez rutas terminales y ACL; no crear un segundo sitio.
2. Obtener una superficie administrativa verificable de Power Automate/Power Platform para leer Environment, Solutions, Cloud flows, Connection References, owners, DLP y run history. No activar ni duplicar flujos antes del inventario.
3. Verificar en Entra ID el app registration `wix-marianmadrid-capa3-sync`: service principal, credencial vigente, consentimiento admin, grant `Sites.Selected: write` limitado al sitio QA y expiración/rotación. El grant previo documentado no sustituye un token y read/write de runtime.
4. Inspeccionar SharePoint site/library settings con identidad administrativa: miembros/owners, herencia ACL, versionado, retención, auditoría, papelera/protección y acceso del gestor. No cambiar ACL ni políticas hasta comparar con matriz aprobada.
5. Mantener el sitio histórico sin cambios; crear las raíces faltantes únicamente en el destino y fase que determine la arquitectura QA/producción, nunca por defecto en el Drive histórico.
6. Solo después, provisionar `RawSourceOutbox` en un Wix QA independiente, conectar productores Runtime y ejecutar E2E sintético Wix → Graph → SharePoint → read-back SHA-256.

**Dictamen de esta sesión:** lectura histórica parcial completada con identidad delegada Marian; QA 403 por desajuste de identidad/permisos; Purview y Power Automate sin superficie administrativa verificable. M365 sigue siendo prioridad P0 y el release permanece NO-GO. Sin escrituras externas.

### Criterios técnicos oficiales para cerrar los bloqueos
- Microsoft Graph Selected permissions requieren consentimiento del scope en Entra ID **y** asignación explícita de la aplicación al recurso con rol; un token con `Sites.Selected` sin grant al sitio no da acceso. El acceso delegado además intersecta los permisos de la aplicación y los del usuario. Referencia: https://learn.microsoft.com/graph/permissions-selected-overview
- Para el writer RAW, mantener el scope `Sites.Selected` de aplicación y grant `write` únicamente sobre el sitio QA dedicado; verificar ambos lados y token real. No sustituirlo por `Sites.ReadWrite.All` ni por permisos tenant-wide. Referencia adicional: https://learn.microsoft.com/en-us/graph/permissions-reference
- El conector oficial Power Automate Management soporta listar entornos, listar flows como administrador, obtener definiciones, owners y conexiones. Las acciones administrativas requieren rol admin y, si se usa service principal, la autenticación app-only solo está admitida para acciones administrativas. Referencia: https://learn.microsoft.com/en-us/connectors/flowmanagement/
- La revisión de DLP y administración de entornos requiere roles de Power Platform Admin o Environment Admin según la operación; no se debe confundir Environment Maker con administrador de políticas. Referencia: https://learn.microsoft.com/en-us/power-platform/admin/environments-overview


## Revalidación tras desbloqueo de conexión QA — 2026-12-13

### Cambios de alcance confirmados por el propietario
- Se omite temporalmente la verificación de acceso/permisos de gestoría. No es gate para continuar con configuración técnica QA.
- El propietario confirma que el permiso de escritura de la aplicación Wix está concedido. Se registra como confirmado por el propietario; queda pendiente la prueba técnica desde el principal/token app-only de Wix, que no se sustituye por la confirmación ni por permisos delegados del conector.

### SharePoint QA — lectura administrativa recuperada
- La conexión SharePoint activa admin@marianmadrid.es resuelve el sitio /sites/marianmadrid-QA-Sintetico-Integraciones y la biblioteca Documents; la lectura de la ruta QA ya no devuelve el 403 anterior.
- Drive ID observado: b!O83giIfLE028IBglW1sTeBmTzmVS0XpKp6ugKAfl8s3JFRsIu5KES6utdGeLriaC.
- Se verificaron las ramas QA _QA_SINTETICO/06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw, _QA_SINTETICO/07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw y _QA_SINTETICO/08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw; esta última contiene las ocho carpetas de dominio previstas.
- Los permisos de la biblioteca muestran Owners=owner, Members=write, Visitors=read y admin@marianmadrid.es=owner. Esto acredita ACL visible para la cuenta administrativa, no el grant app-only Wix.
- No se ejecutó ninguna escritura ni se alteraron datos. No se verificaron aún las diez rutas terminales completas ni el token/runtime de Wix.

### Checklist actualizada
| ID | Tarea | Estado | Evidencia / bloqueo |
|---|---|---|---|
| M365-03 | Sitio, biblioteca y estructura QA | PARCIAL — acceso recuperado | Site/Drive y ramas 06/07/08 leídas; completar diez rutas terminales y read-back. |
| M365-04 | ACL de gestoría | OMITIDO TEMPORALMENTE | Excluido por instrucción del propietario; no bloquea QA. |
| M365-06 | Permiso de escritura Wix | CONFIRMADO POR PROPIETARIO | Falta prueba efectiva app-only desde Wix Runtime. |
| M365-05 | Versionado, retención, Records Management, auditoría y DLP | PENDIENTE | Requiere superficie administrativa. |
| PA-01/02 | Inventario de entornos, soluciones, flows, conexiones, owners y DLP | BLOQUEADO POR HERRAMIENTA | No hay acciones Power Automate/Power Platform invocables en esta sesión. |
| EXT-02 | Provisionar RawSourceOutbox en Wix QA | PENDIENTE | Confirmar destino QA aislado y contrato antes de crear. |
| EXT-05 | E2E sintético Wix→Graph→SharePoint→SHA-256 | BLOQUEADO | Latch read-only activo; falta runtime y prueba app-only/read-back. |

### Siguiente ejecución permitida
1. Completar lectura de las diez rutas terminales QA y confirmar su correspondencia con los ocho dominios y ramas especiales.
2. Revalidar desde configuración Wix/Entra el service principal, credencial, consentimiento y grant Sites.Selected: write al sitio QA; no ampliar permisos tenant-wide.
3. Auditar versionado, retención y auditoría con superficie administrativa disponible.
4. Inspeccionar Wix CMS/Runtime y preparar provisionamiento de RawSourceOutbox únicamente en QA; mantener el latch hasta tener pruebas negativas y autorización explícita de E2E.
5. Obtener export o acceso invocable a Power Automate Management y auditar antes de modificar flujos.

**Dictamen:** acceso QA recuperado y permiso de escritura Wix confirmado por el propietario. Integración efectiva y despliegue siguen NO-GO; sin escrituras externas.


### Read-back adicional de las diez rutas terminales QA — 2026-12-13
- Se inspeccionaron las ocho carpetas de dominio RAW y las dos ramas especiales (inventario y laboral): las diez rutas responden correctamente.
- Cada uno de los ocho dominios (reservas, pedidos, pagos/transacciones, TPV, caja, devoluciones/reembolsos, facturas y documentos) contiene la carpeta anual 2026.
- Inventario: Movimientos_Fuente contiene 2026. Laboral: 2026 contiene Registros_Horarios_Mensuales.
- El resultado confirma estructura de carpetas, no la existencia de registros; los nodos devueltos son carpetas vacías en la lectura actual. No se crearon ni modificaron elementos.
