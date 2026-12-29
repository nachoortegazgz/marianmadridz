> **PAUSADO / FUERA DEL MVP FASE 1 — 2026-12-29:** las identidades, permisos, IDs, conexiones, variables y acciones descritas son datos de un corte del 2026-12-13, no autorización vigente. No provisionar, cambiar permisos/ACL, crear flujos, copiar secretos, activar writers ni ejecutar operaciones M365. PR #2223 retiró posteriormente el gate global SharePoint; el cron horario puede intentar Graph writes si se publica. Este dossier no autoriza dispatch, publicación, cambios ACL ni ejecución. Prevalecen [Integraciones — alcance y vigencia](README.md), [STATE-NOW](../STATE-NOW.md) y [PROJECT-DIRECTIVES](../PROJECT-DIRECTIVES.md).

# Dossier histórico de ejecución M365 — entorno Power Platform Default

**Proyecto:** Marian Madrid · Wix Velo · Microsoft 365 · SharePoint · Power Automate  
**Fecha de corte:** 2026-12-13  
**Estado:** HISTÓRICO / PAUSADO · FUERA DEL MVP FASE 1 · NO EJECUTAR  
**Entorno indicado por el propietario:** Power Platform `Default` (nombre visible documentado: `marianmadrid (default)`)  
**Identidades disponibles:** `admin@marianmadrid.es` y `marian@marianmadrid.onmicrosoft.com`

> Este documento consolida datos concretos, tareas M365, acciones de configuración, campos, flujos y archivos de repositorio. Los estados distinguen hechos verificados, confirmaciones del propietario, diseños y pendientes. No contiene valores secretos ni autoriza activar escrituras o producción.

## 1. Dictamen ejecutivo

1. El propietario confirma que ambas identidades están autenticadas y tienen los permisos administrativos/de escritura descritos en el proyecto. Las conexiones Power Automate Management, Power Platform Admin V2 y SharePoint también se confirmaron como conectadas en la interfaz Microsoft. Esta confirmación no equivale a una lectura técnica de roles Entra, Environment Admin, definiciones de flujos o permisos efectivos sobre cada recurso.
2. El entorno de trabajo es **Power Platform Default**. El identificador GUID del entorno y la URL Dataverse todavía deben registrarse desde el centro de administración; no se deben inferir a partir del nombre visible.
3. Los dos elementos indicados como secretos de tipo `Secret` deben inventariarse por nombre de esquema, almacén y referencia. **No se debe copiar su valor a Wix, al repositorio, a un flujo de diagnóstico ni al chat.**
4. Microsoft documenta que las variables de entorno de tipo Secret usan Azure Key Vault como almacén compatible. Power Automate puede recuperar su valor mediante la acción Dataverse `RetrieveEnvironmentVariableSecretValue`; el secreto no está disponible de forma general a través de la API ni para otras personalizaciones. Por tanto, una variable Secret de Power Platform **no es automáticamente accesible desde Wix Velo**.
5. La arquitectura aprobada del proyecto mantiene un único escritor de fuentes RAW: Wix → transporte Graph → SharePoint. Power Automate no puede convertirse en un segundo escritor de los mismos eventos. Si el secreto solo está disponible como variable de entorno Power Platform, no resuelve por sí solo la autenticación app-only desde Wix.
6. SharePoint canónico del proyecto:
   - Sitio: `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`
   - Biblioteca: `MarianMadrid_RegistroFiscal`
   - Drive ID: `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`
   - No utilizar `Documents` ni el sitio QA externo revocado.
7. No se debe habilitar el writer ni realizar E2E hasta cerrar el destino QA aislado, permisos efectivos, configuración app-only, correspondencia de campos y prueba sintética con read-back SHA-256. Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true`.

## 2. Inventario concreto: datos que ya constan y datos que faltan

### 2.1 Identidades y conexiones

| Elemento | Dato disponible | Evidencia / estado |
|---|---|---|
| Administrador | `admin@marianmadrid.es` | Conexión SharePoint autenticada; propietario indica rol Global Administrator. Lectura nominal del rol Entra pendiente. |
| Miembro operativo | `marian@marianmadrid.onmicrosoft.com` | Conexión SharePoint autenticada; propietario indica permisos de miembro y escritura. Lectura nominal de roles pendiente. |
| Power Automate Management | Conectado | Confirmación del propietario; acción administrativa no invocable desde esta sesión. |
| Power Platform Admin V2 | Conectado | Confirmación del propietario; acción administrativa no invocable desde esta sesión. |
| SharePoint | Conectado | Conexión existente; no recrear. |
| Environment Admin / rol Dataverse | No confirmado | Verificar asignación y alcance en Default. |
| Propietarios/co-propietarios de flujos | Desconocidos | Obtener del inventario de flujos. |

No volver a solicitar autenticación ni recrear conexiones sin detectar un cambio real de identidad, tenant o permiso.

### 2.2 Entorno Default

| Dato | Valor / estado |
|---|---|
| Nombre visible | `marianmadrid (default)` |
| Tipo | Default |
| Región | Europa (según documentación de proyecto; confirmar en lectura actual) |
| Dataverse | Documentado como preparado; confirmar URL/organización |
| Environment ID (GUID) | **PENDIENTE: obtener del Power Platform Admin Center** |
| URL del entorno / Dataverse | **PENDIENTE** |
| Estado de administración / grupo de seguridad | **PENDIENTE** |
| DLP aplicable | **PENDIENTE** |
| Soluciones instaladas | **PENDIENTE de inventario** |

**Acción de obtención:** Power Platform Admin Center → Environments → Default → Overview/Details. Registrar Environment ID, Environment URL, región, tipo, estado, grupo de seguridad y capacidad Dataverse. No copiar identificadores de otro entorno.

### 2.3 Dos variables Secret

El propietario confirma que ambos secretos están creados dentro de Power Platform → Default. Los nombres exactos y sus referencias aún no constan en la evidencia disponible.

| Campo que debe registrarse | Variable A — client secret | Variable B — SharePoint secret |
|---|---|---|
| Evidencia aportada: app registration `wix-marianmadrid-capa3-sync` | `MM_GRAPH_CLIENT_SECRET` (descripción visible del client secret en Entra; no es una variable de entorno Power Platform) | No aparece en la captura; pendiente de identificar si existe otra credencial/variable distinta |
| Display name | Pendiente | Pendiente |
| Schema name / unique name | Pendiente | Pendiente |
| Data type | Confirmado por el propietario como Secret; lectura pendiente | Confirmado por el propietario como Secret; lectura pendiente |
| Secret Store | Confirmar Azure Key Vault | Confirmar Azure Key Vault |
| Azure Subscription ID | Pendiente | Pendiente |
| Resource Group | Pendiente | Pendiente |
| Key Vault name | Pendiente | Pendiente |
| Key Vault secret name | Pendiente | Pendiente |
| Aplicación / recurso consumidor | Pendiente | Pendiente |
| Solución que contiene la variable | Pendiente | Pendiente |
| Dependencias / flujos que la usan | Pendiente | Pendiente |

**No se necesitan los valores de los secretos.** Para el inventario bastan los metadatos de la tabla. Si el portal muestra un valor enmascarado, no intentar revelarlo ni exportarlo.

**Importante sobre la tecnología:** Microsoft Learn indica que Azure Key Vault es actualmente el almacén compatible para variables de entorno Secret. Power Automate puede recuperar el secreto con Dataverse → Perform an unbound action → `RetrieveEnvironmentVariableSecretValue`, pasando el nombre único/esquema de la variable. Configurar Secure Outputs en esa acción y Secure Inputs/Outputs en las acciones HTTP que consuman el valor. La característica está limitada a flujos, agentes Copilot Studio y conectores personalizados; no es una API general para Wix.

### 2.3.1 Evidencia visual aportada — Entra app registration

La captura aportada por el propietario muestra la página **Certificados y secretos** de la aplicación `wix-marianmadrid-capa3-sync`, pestaña **Secretos de los clientes (1)**, con estos datos visibles:

- Descripción del secreto: `MM_GRAPH_CLIENT_SECRET`.
- Caducidad mostrada: `6/12/2028` (formato de fecha de la interfaz; conservar tal como aparece hasta confirmar locale).
- Existe un secreto de cliente listado (contador 1).
- El valor está enmascarado. No se ha leído ni copiado.
- El identificador del secreto aparece truncado; no registrar el fragmento como identificador completo.

**Conclusión:** queda identificado el nombre descriptivo de un client secret de la aplicación Entra. Esto no demuestra que exista una variable de entorno Secret en Power Platform, ni que Wix Secrets Manager contenga ese valor, ni que el secreto esté vigente/usable en runtime. Tampoco se ve en la captura un segundo secreto específico de SharePoint. Para la aplicación Graph, SharePoint normalmente se autoriza mediante permisos Graph y concesión al sitio; no se presupone una segunda credencial solo por el nombre del recurso.

### 2.4.8 Identidad de Enterprise Application confirmada por URL del propietario

El propietario facilitó el enlace directo de Entra ID a la hoja **Aplicaciones empresariales → Permisos**:

- Enterprise Application object ID: `e4827abc-4389-4e7a-9b6f-0c0d908d9ccd`.
- Application (client) ID: `7f2fe5bf-b5b2-483a-bafd-d3479e11ffef`.
- El Client ID coincide exactamente con el registro de aplicación `wix-marianmadrid-capa3-sync`.

Por tanto, el inventario de permisos de aplicación que el propietario transcribió corresponde a la Enterprise Application de Wix, no a Graph Explorer. Se rectifica la reserva de identidad expresada en la nota anterior: el enlace directo resuelve esa ambigüedad.

El inventario transcrito contiene 65 entradas de permisos entre Microsoft Graph y SharePoint, con permisos de aplicación consentidos, incluidos permisos globales de sitios. Se debe conservar el inventario íntegro y analizarlo antes de revocar nada.

**Estado actualizado:** identidad confirmada; consentimiento de `Sites.Selected` confirmado por la transcripción del propietario; grant de sitio `write` todavía no comprobado ni creado. La URL de la hoja de permisos no expone el contenido del grant de sitio y no sustituye la consulta `GET /sites/{site-id}/permissions`.

### 2.4.7 Verificación directa de SharePoint — sitio, biblioteca y ACL RAW

Lectura realizada mediante la conexión SharePoint autenticada como `admin@marianmadrid.es`:

- Sitio resuelto: `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`.
- Site ID: `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`.
- Tenant ID devuelto por los metadatos de la biblioteca: `f1524d4e-8509-4e25-b280-dc69d338c1f5`.
- Biblioteca `MarianMadrid_RegistroFiscal`, Drive ID `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.
- Se enumeraron ocho carpetas raíz, incluyendo `08_Auditoria_y_Trazabilidad`.
- Se localizó `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw`.

**ACL devuelta por Graph para la carpeta RAW de operaciones:**

| Principal | Rol devuelto |
|---|---|
| Propietarios Marian Madrid - Archivo de Cumplimiento | `owner` |
| Integrantes de la Marian Madrid - Archivo de Cumplimiento | `read` |

La respuesta también devuelve el grupo de propietarios con identidad federada `MarianMadridCumplimiento@marianmadrid.onmicrosoft.com` como `owner`. No aparece una entrada explícita para el service principal `wix-marianmadrid-capa3-sync` en la lista de permisos de esta carpeta.

**Límite de interpretación:** esta operación consulta permisos de uso compartido del elemento (driveItem). No sustituye a la consulta del endpoint de permisos de la colección de sitios para `Sites.Selected`; por tanto, la ausencia del service principal en esta ACL de carpeta no demuestra que falte el grant de aplicación a nivel de sitio. La conexión utilizada es delegada como administrador; no prueba acceso app-only de Wix.

**Tareas ejecutadas y resultado:**
1. Resolver sitio canónico — completado.
2. Enumerar bibliotecas — completado; se identificaron `Documentos` y `MarianMadrid_RegistroFiscal`.
3. Enumerar las ocho carpetas raíz de la biblioteca fiscal — completado.
4. Inspeccionar ACL de `01_Fuentes_Atomicas_Raw` — completado; propietarios owner e integrantes read.
5. Verificar grant `Sites.Selected` del service principal en el sitio — no ejecutable con las acciones disponibles en esta sesión; requiere Graph `GET /sites/{site-id}/permissions` autenticado con un principal que tenga capacidad para leer permisos de aplicación del sitio.
6. Crear grant app-only `write` para el Client ID — no ejecutable con las acciones disponibles en esta sesión; requiere Graph `POST /sites/{site-id}/permissions` con autorización administrativa adecuada y aprobación explícita del rol. No se ha modificado ningún permiso.

### 2.4.6 Evidencia textual aportada — inventario ampliado de permisos API (13/12/2026, 20:21)

El propietario ha transcrito la vista **`wix-marianmadrid-capa3-sync` → Permisos de API**, que indica que el consentimiento de administrador se ha concedido correctamente y enumera:

- **Microsoft Graph (45)** permisos configurados.
- **SharePoint (20)** permisos configurados.
- Los permisos mostrados son de tipo **Aplicación** y figuran como concedidos para el tenant.

Entre los permisos identificables por sus nombres/descripciones en la transcripción aparecen:

**Microsoft Graph**
- `Sites.Archive.All` — Archive/reactivate Site Collections.
- `Sites.Create.All` — Create Site Collections.
- `Sites.FullControl.All` — Have full control of all site collections.
- `Sites.Manage.All` — Create, edit, and delete items and lists in all site collections.
- `Sites.Read.All` — Read items in all site collections.
- `Sites.ReadWrite.All` — Read and write items in all site collections.
- `Sites.Selected` — Access selected site collections.
- `User.Read.All` — Read user profiles.
- `User.ReadWrite.All` — Read and write user profiles.
- Además, la transcripción muestra múltiples permisos amplios de administración de Access Reviews, Administrative Units, Agent identities/collections/communications/registrations, API connectors y App Catalog.

**SharePoint**
- `Sites.FullControl.All` — Have full control of all site collections.
- `Sites.Manage.All` — Read/write/manage items and lists across site collections.
- `Sites.Read.All` — Read items in all site collections.
- `Sites.ReadWrite.All` — Read/write items in all site collections.
- `Sites.Selected` — Access selected site collections.
- También aparecen permisos de migración, aprovisionamiento OneDrive, administración cross-tenant, metadatos de sitios, informes de tenant y Term Store.

**Hallazgo crítico de seguridad:** el inventario transcrito es incompatible con el principio de mínimo privilegio previsto para esta integración. La presencia y consentimiento de permisos de aplicación como `Sites.FullControl.All`, `Sites.ReadWrite.All` y `Sites.Manage.All` concede un alcance potencial mucho más amplio que un acceso limitado mediante `Sites.Selected`. La presencia simultánea de `Sites.Selected` no restringe ni neutraliza los permisos amplios concedidos. Los permisos amplios deben tratarse como efectivos mientras sigan concedidos.

**Discrepancia documental que requiere resolución:** una captura anterior mostraba únicamente `Microsoft Graph (1) → Sites.Selected`; la transcripción posterior muestra `Microsoft Graph (45)` y `SharePoint (20)`. No asumir que una vista reemplaza a la otra. Antes de cambios, exportar la lista completa actual de permisos de la App Registration y contrastarla con el manifiesto/estado real de la aplicación y los registros de auditoría de consentimiento.

**Acciones P0 antes de cualquier prueba con datos reales o habilitación de Wix writer:**
1. Mantener el writer deshabilitado y no habilitar producción.
2. Exportar el inventario completo de permisos Graph y SharePoint, incluyendo nombre completo, tipo, descripción, admin consent y estado.
3. Identificar qué componente/flujo usa realmente cada permiso y cuáles fueron añadidos por error o por pruebas.
4. Revisar sign-in logs de service principal y audit logs de cambios/consentimiento para identificar uso y origen de las concesiones.
5. Preparar una reducción controlada al mínimo imprescindible: conservar únicamente `Sites.Selected` en la API que realmente use el código, más el grant explícito `write` sobre el sitio requerido; no conservar permisos amplios por comodidad.
6. No revocar permisos todavía sin inventario, análisis de dependencias y aprobación del propietario; su revocación puede interrumpir otras integraciones que compartan la app.

**Estado:** riesgo alto documentado; remediación pendiente. El consentimiento administrativo confirma concesión, no que todos los permisos sean necesarios ni que la integración esté operativa.

### 2.4.5 Evidencia visual aportada — Enterprise application → Usuarios y grupos

La captura de **Aplicaciones empresariales → `wix-marianmadrid-capa3-sync` → Usuarios y grupos** muestra tres asignaciones de tipo **User**:

- `Admin Marian Madrid`
- `Marian Madrid`
- `nachoortegazgz@gmail.com`

La vista no muestra grupos asignados. La barra de acciones permite agregar usuario/grupo, editar o quitar asignaciones. Un aviso indica que la aplicación no aparecerá en “Mis aplicaciones” para los usuarios asignados si no se habilita esa visibilidad en Propiedades.

**Alcance de esta evidencia:** confirma asignaciones de usuarios a la Enterprise Application. No demuestra que esos usuarios sean administradores globales, que tengan permisos SharePoint, que la identidad de aplicación tenga un rol `Sites.Selected` sobre el sitio ni que el permiso de aplicación funcione. Tampoco se debe interpretar esta lista como una ACL de la biblioteca.

**Acción:** no añadir ni quitar asignaciones por ahora. Revisar la sección **Permisos** de la Enterprise Application para conocer qué representa en este tenant y, por separado, comprobar el grant `Sites.Selected` en el sitio SharePoint canónico. Mantener el inventario de usuarios asignados como evidencia de asignación, no como prueba de autorización Graph.

### 2.4.4 Evidencia visual aportada — Permisos de API

La captura de **Registros de aplicaciones → `wix-marianmadrid-capa3-sync` → Permisos de API** muestra una única entrada configurada:

| API | Permiso | Tipo | Consentimiento |
|---|---|---|---|
| Microsoft Graph | `Sites.Selected` | Aplicación | Concedido para el inquilino (estado visible: concedido para marianmadrid) |

La descripción visible del permiso es **“Access selected site collections”**. La columna de consentimiento de administrador indica que sí se necesita; la fila aparece con indicador verde y estado de consentimiento concedido.

**Interpretación operativa:** la aplicación tiene el permiso de aplicación `Sites.Selected` consentido en Entra ID. Este permiso, por sí solo, no concede acceso a todos los sitios SharePoint. Debe existir además una concesión explícita a la aplicación sobre el sitio concreto `/sites/MarianMadridCumplimiento`, con el rol mínimo requerido. La captura no acredita que esa concesión por sitio exista ni cuál es su rol.

**No añadir `Sites.ReadWrite.All` ni otros permisos amplios para compensar una concesión de sitio ausente.** Primero consultar el grant existente en el sitio canónico y documentar su appId, displayName, roles y estado. Si no existe, preparar la concesión mínima necesaria y solicitar aprobación antes de modificarla.

Pendiente de evidencia:
- Grant de aplicación sobre `MarianMadridCumplimiento`.
- Rol concedido en el sitio (por ejemplo, `write` si la aplicación debe crear archivos RAW; no asumir que ya está concedido).
- Prueba de token app-only y operación mínima de lectura/escritura sintética, con verificación de contenido y SHA-256.

### 2.4.3 Identificadores confirmados — información general de la App Registration

Datos facilitados textualmente desde Entra ID → Registros de aplicaciones → `wix-marianmadrid-capa3-sync` → Información general:

- Nombre para mostrar: `wix-marianmadrid-capa3-sync`.
- Application (client) ID: `7f2fe5bf-b5b2-483a-bafd-d3479e11ffef`.
- App registration Object ID: `a6180cde-379f-408b-9bd1-da4c1b38d9a8`.
- Directory (tenant) ID: `f1524d4e-8509-4e25-b280-dc69d338c1f5`.
- Tipos de cuenta: solo cuentas de esta organización.
- Credenciales: 0 certificados y 1 secreto de cliente.
- Aplicación administrada en directorio local: `wix-marianmadrid-capa3-sync`.
- Service principal Object ID: `e4827abc-4389-4e7a-9b6f-0c0d908d9ccd`.
- Estado: Activado.

**Distinción de identificadores:** `a618...` identifica el objeto App Registration; `e482...` identifica el service principal/Enterprise Application del tenant. No son intercambiables. Tenant ID, client ID y ambos Object ID quedan identificados. Siguen pendientes los permisos API concedidos y la autorización efectiva sobre el sitio/biblioteca SharePoint.

### 2.4.2 Evidencia visual aportada — Enterprise applications

La captura aportada corresponde a **Entra ID → Aplicaciones empresariales → Todas las aplicaciones**. La lista muestra una fila `wix-marianm...` con:

- Application ID visible truncado que comienza por `7f2fe5bf-b5b2-483a...`, coincidente con el Client ID completo obtenido en la captura de App registrations.
- Estado de actividad: `Activado`.
- Object ID de la aplicación empresarial visible solo parcialmente (`e4827abc-4389-4e7...`); no reconstruir el GUID a partir del fragmento.
- La lista incluye además aplicaciones Microsoft Graph, Excel Online y otras aplicaciones del tenant; su presencia no acredita que estén conectadas o usadas por esta integración.

**Conclusión:** queda acreditada visualmente la existencia de un service principal/Enterprise Application activo correspondiente a la App Registration `wix-marianmadrid-capa3-sync`. Falta abrir esa fila para obtener el Object ID completo y revisar **Permisos** / **Consentimiento y permisos** del principal. Esta vista no demuestra permisos Graph concedidos ni grant SharePoint.

### 2.4.1 Evidencia visual aportada — listado de App registrations

La segunda captura confirma en **Entra ID → Registros de aplicaciones → Todas las aplicaciones**:

- Nombre para mostrar: `wix-marianmadrid-capa3-sync`.
- Application (client) ID: `7f2fe5bf-b5b2-483a-bafd-d3479e11ffef`.
- Fecha de creación mostrada: `7/12/2026` (formato de la interfaz; no reinterpretar hasta confirmar configuración regional).
- Columna de certificados y secretos: indicador verde `Current`.

Esta evidencia enlaza la credencial `MM_GRAPH_CLIENT_SECRET` de la captura anterior con la aplicación identificada por su client ID. No muestra el Directory (tenant) ID, el Service Principal Object ID, los permisos Graph concedidos ni el grant sobre el sitio SharePoint canónico. El indicador `Current` no sustituye la comprobación de token en runtime ni prueba que Wix tenga disponible el valor del secreto.

### 2.4 Aplicación Microsoft Entra / Microsoft Graph

| Dato | Estado | Acción |
|---|---|---|
| Directory (tenant) ID | `f1524d4e-8509-4e25-b280-dc69d338c1f5` | Confirmado por el propietario desde Información general de la App Registration. |
| Application (client) ID | `7f2fe5bf-b5b2-483a-bafd-d3479e11ffef` | Confirmado por el propietario desde Información general de la App Registration. |
| Nombre de aplicación | Pendiente | Confirmar aplicación exacta que corresponde a las variables Secret. |
| Service principal object ID | `e4827abc-4389-4e7a-9b6f-0c0d908d9ccd` | Confirmado por el propietario desde el enlace/detalle de la aplicación administrada en Enterprise applications. |
| Certificado/secret credential ID y expiración | Pendiente | Registrar solo identificador y expiración; nunca valor. |
| Graph application permissions | Pendiente de evidencia del sitio canónico | Revisar permisos concedidos, no solo solicitados. |
| Admin consent | Confirmar sin repetir consentimiento innecesario | Revisar estado actual. |
| `Sites.Selected` | Proyecto documenta grant histórico sobre un sitio QA distinto | No trasladar esa evidencia al sitio canónico. |
| Grant `write` en MarianMadridCumplimiento | Pendiente de prueba específica | Verificar principal y concesión en el sitio canónico. |

**Mínimo esperado:** permisos de aplicación estrictamente necesarios, preferentemente `Sites.Selected` y grant `write` solo en el sitio canónico, sujeto a validar el modelo actual de transporte. No conceder `Sites.ReadWrite.All` como atajo.

### 2.5 SharePoint

| Recurso | Identificador / estado |
|---|---|
| Host | `marianmadrid.sharepoint.com` |
| Sitio | `/sites/MarianMadridCumplimiento` |
| Biblioteca | `MarianMadrid_RegistroFiscal` |
| Drive ID | `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B` |
| Raíces aprobadas | 8 raíces funcionales documentadas |
| Árbol QA sintético dentro de biblioteca canónica | Aislamiento físico y ACL actuales pendientes de certificación |
| Columnas / content types / índices | Inventario técnico pendiente |
| Versionado, retención, Records Management, auditoría, DLP | Pendientes de evidencia del tenant |
| ACL efectivas por carpeta y aplicación | Pendientes de verificación actual con identidad/recurso exactos |

Raíces aprobadas:
- `01_Facturacion_Emitida`
- `02_Facturacion_Recibida_Proveedores`
- `03_Cierres_Z_Diarios`
- `04_Libros_Registro_AEAT`
- `05_Paquetes_Gestoria_Trimestral`
- `06_Inventario_y_Stock`
- `07_Laboral_RD8_2019`
- `08_Auditoria_y_Trazabilidad`

La raíz `09_Eventos_Operativos_Raw` está prohibida. No recrear carpetas ya existentes ni mover históricos. La zona de fuentes atómicas y la zona de derivados de gestoría deben estar separadas; el gestor conserva responsabilidad sobre los derivados.

## 3. Decisión sobre secretos y arquitectura de autenticación

### 3.1 Lo que no debe hacerse

- No asumir que una variable Secret de Power Platform puede leerse desde Wix backend.
- No guardar valores secretos en variables de texto, JSON de flujo, CMS Wix, código fuente, GitHub Actions logs ni archivos del repositorio.
- No devolver el secreto al llamador Wix en una respuesta HTTP.
- No activar un flujo con trigger HTTP público `Anyone` para resolver autenticación.
- No convertir Power Automate en segundo escritor de eventos RAW.
- No usar un secreto de cliente de Entra como si fuese una contraseña propia de SharePoint. SharePoint Online se consume mediante Microsoft Graph; la autorización depende de la aplicación/principal y de sus permisos/grants.

### 3.2 Alternativas técnicas que deben evaluarse y aprobarse

**Opción A — Wix backend obtiene token Graph directamente.** Requiere que la credencial de aplicación esté disponible de forma segura para Wix backend. El almacén Wix Secrets Manager sería el destino de la credencial, pero la lectura de su API desde la conexión actual devolvió 403; no se ha podido confirmar ni administrar ese almacén por API. El valor no debe copiarse al chat. Resolver permisos de Wix Secrets Manager o una vía segura de carga desde Dashboard y verificar el nombre esperado por `mmSecrets.js`.

**Opción B — servicio de integración/gateway con Key Vault.** Un servicio servidor (por ejemplo, Azure Function) podría mantener la credencial en Key Vault y mediar la autenticación/transporte. Esto cambia el límite técnico del writer y requiere ADR/decisión expresa, control de identidad y pruebas. No se asume aprobado.

**Opción C — Power Automate recupera la variable Secret.** Técnicamente el flujo puede recuperar el secreto en su propio contexto y usarlo en una acción posterior con entradas/salidas seguras. Pero si el flujo utiliza esa credencial para crear el archivo RAW en SharePoint, Power Automate pasa a ser escritor RAW. Eso contradice la decisión vigente de escritor único Wix → Graph. No implementar sin una decisión arquitectónica explícita que sustituya el ADR.

**Decisión provisional:** conservar la arquitectura vigente; no pasar el secreto desde Power Platform a Wix ni a un flujo que escriba RAW. Primero identificar la finalidad real del segundo secreto y resolver una ubicación de credencial compatible con el único writer aprobado.

## 4. Checklist M365 priorizada

Estados: **CONFIRMADO** = dato comunicado o documentado; **PENDIENTE** = acción no acreditada; **BLOQUEADO** = requiere decisión, acceso o gate previo. No marcar tareas como completadas por tener una conexión autenticada.

### P0 — Inventario y acceso

| ID | Tarea | Acción exacta | Evidencia de cierre |
|---|---|---|---|
| M365-001 | Identificar Default | Leer Environment ID, URL Dataverse, región, tipo, estado y grupo de seguridad en Admin Center. | Captura/export sanitizado con GUID/URL/fecha. |
| M365-002 | Inventariar soluciones | Listar soluciones, publisher, versión, tipo managed/unmanaged y componentes. | CSV/Excel o export de inventario. |
| M365-003 | Inventariar flujos | Ejecutar Power Automate Management → List Flows as Admin (V2) para el Environment ID. Incluir flows activos, apagados y soft-deleted según alcance. | Inventario con flow ID, nombre, estado, owner, created/modified. |
| M365-004 | Obtener definiciones | Para cada flow ID: Get Flow as Admin con Include Flow Definition. | JSON de definición sanitizado; sin secretos ni URLs firmadas. |
| M365-005 | Revisar propietarios y uso | List Flow Owners, List Flow Run-Only Users, conexiones y connection references; identificar owners huérfanos. | Matriz flow/owner/co-owner/run-only. |
| M365-006 | Inventariar conectores | Enumerar conectores usados por los flujos: SharePoint, Outlook, Dataverse, HTTP, Teams, custom connectors. | Matriz de conectores y conexiones. |
| M365-007 | Leer roles efectivos | Verificar Global Administrator, Power Platform Administrator, Environment Admin/Dataverse System Administrator, Environment Maker y Basic User de ambas identidades. | Export nominal de roles y ámbito. |
| M365-008 | Revisar DLP | Identificar políticas aplicadas al entorno y clasificación Business/Non-business/Blocked de cada conector. | Export de policy y resultado de compatibilidad. |

**No crear conexiones nuevas:** las conexiones existentes fueron confirmadas por el propietario. Si un flujo tiene conexión rota, documentar el connection reference afectado y corregirlo de forma dirigida.

### P0 — Variables Secret y aplicación

| ID | Tarea | Acción exacta | Evidencia de cierre |
|---|---|---|---|
| M365-009 | Identificar las dos variables Secret | En Solutions → Environment Variables, obtener Display name, Schema name, Data type, Secret Store, solution y estado. | Tabla de metadatos sin valores. |
| M365-010 | Identificar Key Vault | Por cada variable, registrar Subscription ID, Resource Group, Vault name y Secret name. No revelar value/version content. | Referencia Key Vault exacta. |
| M365-011 | Revisar acceso Key Vault | Verificar provider Microsoft.PowerPlatform registrado y rol Key Vault Secrets User para las identidades/servicios que deban leerlo. Revisar RBAC y alcance del vault/secret. | Export IAM/RBAC sin credenciales. |
| M365-012 | Identificar consumidor | Inspeccionar dependencias de solución y definiciones de flujo para saber qué flujo usa cada Schema name. | Mapa variable → flujo/acción. |
| M365-013 | Validar consumo seguro | En un flujo de prueba aislado, usar Dataverse Perform an unbound action → RetrieveEnvironmentVariableSecretValue; habilitar Secure Outputs. No enviar el valor a una respuesta ni a logs. | Ejecución exitosa sin exposición del secreto. |
| M365-014 | Correlacionar Entra app | Confirmar tenant ID, client ID, service principal object ID, credencial usada (solo ID/expiry) y permisos Graph. | Ficha de aplicación sin secreto. |
| M365-015 | Confirmar grant canónico | Verificar que el principal correcto tiene Sites.Selected y grant write en MarianMadridCumplimiento, no solo en un sitio QA antiguo. | Lectura Graph de grant/roles en sitio canónico. |

### P0 — SharePoint y separación de datos

| ID | Tarea | Acción exacta | Evidencia de cierre |
|---|---|---|---|
| M365-016 | Inventario físico recursivo | Enumerar raíces, subcarpetas, archivos, IDs, herencia y conteos de la biblioteca canónica. | CSV de árbol con item IDs y fecha. |
| M365-017 | Delimitar QA sintético | Definir un prefijo QA dentro de la biblioteca canónica, separado de históricos; aprobar ruta exacta antes de crearla. | Ruta aprobada y prueba de aislamiento. |
| M365-018 | Revisar ACL | Consultar permisos efectivos de admin@, marian@, grupos, principal app-only y gestoría en biblioteca y carpetas RAW/derivadas. | Matriz identidad × ruta × read/write/delete. |
| M365-019 | Inventariar columnas | Obtener nombre interno, display name, tipo, requerido, valores permitidos, índice, unicidad y content type. | Diccionario de columnas. |
| M365-020 | Verificar retención y auditoría | Consultar versionado, papelera, retención, etiquetas, Records Management, audit log y protección de eliminación. | Evidencia de configuración y licencias. |
| M365-021 | Separar RAW/derivados | Confirmar rutas y ACL distintas; gestoría puede leer RAW y escribir derivados, sin modificar originales. | Matriz de permisos aprobada. |

### P1 — Solución y flujos

| ID | Tarea | Acción exacta | Evidencia de cierre |
|---|---|---|---|
| M365-022 | Revisar solución existente | Buscar `MM_RawSource_Integration` y comprobar si existe. No duplicar si ya está. | Solution ID, publisher, versión y componentes. |
| M365-023 | Revisar connection references | Verificar referencias de SharePoint, Dataverse, Outlook y HTTP; reasignar solo si están rotas o pertenecen a usuario incorrecto. | Tabla de referencia → conexión → owner. |
| M365-024 | Definir variables no secretas | Crear/validar variables para site URL, library/drive ID, ruta QA, allowlist, environment y límites de payload/retry, solo si las usa un flujo aprobado. | Schema names y valores QA no sensibles. |
| M365-025 | Configurar PA-01 | Solo después de validar mailbox, folder, cuenta y ruta destino. Flujo de entrada de facturas de proveedor, no escritor de eventos RAW. | Definición, run history y prueba con adjunto sintético. |
| M365-026 | Configurar PA-04 | Solo con aprobación de mutación: precrear/verificar rutas QA dentro de la biblioteca canónica, basadas en routing del repositorio. | Lista de rutas, resultado idempotente y read-back. |
| M365-027 | Diseñar PA-02 | Flujo de conciliación/alerta de outbox; lectura únicamente. No crear archivos RAW ni mutar datos Wix. | Diseño, definición y prueba read-only. |
| M365-028 | Evaluar PA-03 | Mantener C3 trimestral separado de RAW; decidir si existe una automatización PA real o si el transporte sigue en código Graph. | ADR de responsabilidades y contrato C3. |
| M365-029 | Diseñar PA-05 | Alertas de evidencia laboral por conteos/estado, sin datos personales en mensajes. Bloqueado hasta productor laboral y ACL. | Diseño y prueba con fixture sintético. |
| M365-030 | Endurecer flujos | Secure Inputs/Outputs en payloads y secretos; scopes TRY/CATCH/FINALLY; retry/backoff; timeout; concurrencia; dead-letter; correlation ID; alertas redactadas. | Revisión de definición y run history. |
| M365-031 | ALM/export | Incluir flows, connection references, environment variables y tablas necesarias en solución; exportar solución y settings sanitizados. | ZIP de solución y deployment settings sin secretos. |

### P1/P2 — Integración y aceptación

| ID | Tarea | Acción exacta | Evidencia de cierre |
|---|---|---|---|
| M365-032 | Reconciliar Wix Outbox | Leer el esquema live de RawSourceOutbox y mapearlo con los campos de código; resolver discrepancias sin ampliar silenciosamente el esquema. | Matriz CMS ↔ adaptador ↔ envelope. |
| M365-033 | Completar productores | Inventariar productores por reservas, pedidos, pagos, TPV, caja, facturas, devoluciones, inventario, jornada y documentos. | Matriz fuente/evento/ID/campo/contrato. |
| M365-034 | Validar app-only Runtime | Desde Wix backend, adquirir token sin exponerlo y verificar audience/roles/expiración. | Evidencia sanitizada de token válido y recurso. |
| M365-035 | Prueba sintética | En QA aislado: evento sintético, hash local, entrega create-only, lectura exacta, hash remoto y comparación de bytes/tamaño. | Fixture, logs redactados, hashes iguales. |
| M365-036 | Pruebas de fallos | Duplicado, timeout incierto, 403, 429, 5xx, archivo ya existente, hash distinto, retry y dead-letter. | Resultados T01–T15 por escenario. |
| M365-037 | Aprobación gestoría | Acordar estructura de RAW, acceso, formatos de derivados, paquete trimestral y tratamiento de documentos. | Acta de aceptación del gestor. |
| M365-038 | Gate de producción | Revisar permisos, retención, auditoría, DLP, pruebas, sincronización Velo, publicación y aprobación explícita. | Checklist firmada; sin ello NO-GO. |

## 5. Diseño concreto de flujos Power Automate

**Estado global:** PA-01…PA-05 son propuestas/diseños; no se afirma que estén creados, configurados, habilitados o probados en el entorno Default. Antes de construirlos, completar M365-003 y M365-004 e inspeccionar todos los flujos ya existentes.

### 5.1 PA-01 — recepción de facturas de proveedores (candidato independiente)

**Finalidad:** custodiar adjuntos originales recibidos por el buzón aprobado. No captura eventos operativos Wix y no escribe en el canal RAW de eventos.

- Trigger: Outlook — When a new email arrives (V3), limitado al buzón/carpeta aprobados.
- Condiciones: mensaje con adjuntos; excluir inline attachments salvo decisión expresa; filtrar remitente/carpeta solo con reglas aprobadas.
- Acciones: obtener metadatos del mensaje; listar adjuntos; obtener bytes de cada adjunto; validar tamaño/MIME/extensión; calcular clave idempotente técnica a partir de Message-ID + Attachment ID; crear archivo en ruta aprobada sin sobrescritura; registrar metadatos de origen.
- Ruta propuesta: `02_Facturacion_Recibida_Proveedores/{AAAA}/{MM}/` solo después de comprobar el árbol real y aprobar la convención.
- Metadatos: `sourceSystem=OUTLOOK`, `mailboxId`, `internetMessageId`, `attachmentId`, `originalFileName`, `mimeType`, `sizeBytes`, `receivedAt`, `sha256`, `correlationId`, `ingestionStatus`. No incluir contenido de factura en logs ni notificaciones.
- Idempotencia: no sobrescribir; si ya existe la clave, verificar item/hash y finalizar como duplicado verificado.
- Errores: TRY/CATCH/FINALLY; clasificar adjunto inválido, acceso denegado, throttling, timeout y conflicto.
- Pendiente antes de configurar: buzón exacto, cuenta/connection reference, carpeta de entrada, remitentes, formatos admitidos, tamaño máximo, ruta y retención.

### 5.2 PA-04 — verificación/precreación de rutas QA (mutación controlada)

**Finalidad:** comprobar que las diez rutas terminales del resolvedor RAW existen en el subárbol sintético autorizado dentro de `MarianMadrid_RegistroFiscal`. No crear rutas en raíz ni alterar carpetas históricas.

- Trigger: manual/instantáneo inicialmente; sin recurrencia.
- Entradas: Environment, Site URL, Drive ID, prefijo QA aprobado y lista de rutas obtenida del contrato `rawSharePointRouting.js`.
- Acciones: validar que el prefijo empieza por la ruta QA aprobada; resolver cada segmento; listar/verificar carpeta; crear únicamente si no existe y solo tras autorización de ejecución; volver a leer ID, ruta y permisos; emitir resumen de resultados.
- Prohibido: usar sitio QA externo revocado, biblioteca `Documents`, raíz `09_Eventos_Operativos_Raw`, mover/eliminar/reclasificar históricos.
- Laboral: conservar jerarquía especial `07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw/{AAAA}/Registros_Horarios_Mensuales/{MM}`; no aplicar automáticamente la convención común.
- Resultado: lista de rutas existentes/creadas, item IDs, herencia y ACL. El flujo debe permanecer apagado hasta autorización explícita porque crea carpetas.

### 5.3 PA-02 — conciliación y alertas de outbox (solo lectura)

**Finalidad:** detectar entregas pendientes, retrasadas o fallidas. No crea el archivo RAW, no actualiza la fuente Wix y no sustituye al writer Graph.

- Trigger: manual al principio; recurrencia QA solo después de aceptar volumen, frecuencia y alertas.
- Entrada: endpoint de lectura autenticado del servicio de integración, o fuente técnica aprobada. No conectar a colecciones comerciales.
- Campos de lectura: `eventKey`, `eventId`, `sourceDomain`, `sourceRevision`, `deliveryStatus`, `deliveryAttempts`, `nextAttemptAt`, `contentChecksum`, `correlationId`, `lastDeliveryErrorCode`, `createdAt`.
- Acciones: consultar pendientes paginados; detectar antigüedad; comparar estado con evidencia de archivo/read-back; agrupar por dominio y clase de error; emitir alerta sin payload ni datos personales.
- No realizar: reenvío automático, update/delete CMS, creación de archivos, cambios de estado de negocio ni escritura RAW.
- Alertas: incluir conteos, dominio, EventKey técnico/correlationId y enlace interno permitido; excluir nombre, email, documento, importes y datos de trabajador.

### 5.4 PA-03 — paquete C3 trimestral (separado del RAW)

**Finalidad:** coordinar una entrega C3 derivada si el proceso vigente lo requiere. No utilizar el envelope RAW ni convertir un agregado C3 en evento fuente.

- Antes de configurar: leer contrato real `src/backend/exports/exportContract.js`, servicio/exportador y transporte Graph; decidir si el envío sigue siendo responsabilidad del código o si se requiere PA solo para aviso/aprobación.
- Campos contractuales que no deben declararse nullable si el normalizador los exige: `issuerTaxId` y `recordHash`; `correctionReference` sí puede ser null según el contraste documentado.
- No calcular ni reescribir los datos del paquete desde PA.
- No habilitar aprobación, remisión AEAT o envío fiscal desde este flujo sin revisión legal y autorización separada.

### 5.5 PA-05 — alertas de evidencia laboral

**Finalidad:** avisar de ausencia o retraso de evidencia mensual laboral una vez que exista un productor fiable y ACL segregada.

- Trigger: manual en QA; recurrencia deshabilitada hasta aceptación.
- Entrada: consulta read-only de estado/conteos.
- Campos permitidos para alerta: periodo, número de registros esperados/recibidos, estado, correlationId técnico.
- No incluir nombre de empleado, email, horas individuales, justificantes ni documentos en el cuerpo de Teams/correo.
- Bloqueado hasta verificar productor laboral, ruta `07_Laboral_RD8_2019`, permisos y base jurídica/retención.

### 5.6 Convenciones comunes de todos los flujos

- Nombre: `MM-<dominio>-<finalidad>`; prefijo consistente y propietario de servicio identificado.
- Solución: `MM_RawSource_Integration` solo si el inventario confirma que no existe; no duplicar soluciones.
- Connection references: SharePoint, Outlook, Dataverse y HTTP/gateway solo cuando se usen realmente; no usar la conexión personal de un empleado como identidad de producción.
- Variables no secretas propuestas (crear solo si el flujo las consume): `MM_SP_SITE_URL`, `MM_SP_DRIVE_ID`, `MM_SP_LIBRARY_NAME`, `MM_SP_DELIVERY_LIST_ID` (solo si se aprueba lista técnica), `MM_QA_ROOT_PATH`, `MM_ALLOWED_ENVIRONMENT`, `MM_SCHEMA_VERSION_MIN`, `MM_MAX_PAYLOAD_BYTES`, `MM_RETRY_MAX_ATTEMPTS`, `MM_ALERT_DESTINATION`.
- Variables Secret: usar nombre de esquema, no display name, en `RetrieveEnvironmentVariableSecretValue`; Secure Outputs activado. Nunca imprimir ni devolver el valor.
- Trigger HTTP: autenticación Entra con principal/audiencia explícitos. No `Anyone` para producción.
- Concurrencia: limitar a nivel de trigger/loop; no confiar en consulta previa como protección de unicidad.
- Reintentos: exponencial con jitter y límites; ante timeout incierto hacer read-back antes de repetir.
- TRY/CATCH/FINALLY: capturar código HTTP, acción, flow run ID y correlationId; redactar body y headers sensibles.
- Retención de historial de ejecución: según política aprobada; Secure Inputs/Outputs y retención no sustituyen DLP ni auditoría.

## 6. Contrato de datos y mapeo de campos

### 6.1 Sobre RAW

El código `src/backend/rawSource/rawEnvelope.js` fija `schemaVersion="1.0.0"`. Núcleo obligatorio:
- `eventId`
- `sourceSystem`
- `sourceDomain`
- `occurredAt`
- `rawPayload`

Metadatos opcionales si la fuente los proporciona:
- `eventType`
- `sourceRecordId`
- `sourceCollection`
- `sourceRevision`
- `recordedAt`
- `exportedAt`
- `timeZone`
- `payloadContentType`
- `sourceDocument`
- `relatedEventIds`
- `correlationId`
- `environment`
- `integrationId`
- `deliveryEventId`

El builder valida que `rawPayload` sea objeto JSON, preserva sus valores y no permite claves superiores desconocidas. `occurredAt` debe ser timestamp ISO válido; `recordedAt` y `exportedAt` pueden ser null. El checksum no es propiedad del envelope: se mantiene en el outbox/recibo técnico. No introducir cálculos, clasificación contable/fiscal, normalización semántica ni agregación.

### 6.2 Dominios que deben cubrir los productores

| Dominio | Fuente principal documentada | Hechos separados que capturar | IDs a preservar |
|---|---|---|---|
| Reservas | Wix Bookings V2 | creación, confirmación, reprogramación, cancelación, cambio de estado | eventId, bookingId, serviceId/resourceId si existen |
| Pedidos | Wix eCommerce Orders | creación, actualización, aprobación, cancelación | eventId, orderId, lineItemId |
| Pagos | Payments/Transactions/PSP | intención, autorización, captura, fallo, actualización, liquidación si existe | paymentId, transactionId, orderId, referencia PSP |
| TPV | TPV CMS + Orders/Transactions | intención, línea, parcial, confirmación operador, Ticket X | saleId, orderId, transactionId, paymentIntentId, ticketId |
| Caja | MovimientosCaja / cierre TPV | movimiento, arqueo, apertura/cierre, Ticket Z | movementId, sequenceId, sessionId, closeId |
| Facturas emitidas | Wix Invoices o writer fiscal validado | emisión, publicación, anulación, rectificativa | invoiceId, serie/número, referencia original |
| Facturas recibidas | buzón/documento proveedor | recepción, adjunto, sustitución/corrección | documentId, nombre original, fecha recepción |
| Devoluciones | eCommerce / PSP | solicitud, aprobación, refund completado/fallido/revertido | returnId, refundId, transactionId, orderId |
| Inventario | Wix Stores Catalog V3 | cambio de item/variante/cantidad/disponibilidad/ajuste | inventoryItemId, variantId, productId, locationId |
| Jornada laboral | RegistrosHorariosStaff | entrada, salida, solicitud/aprobación/rechazo de corrección | laborRecordId, staff/member ID, original record ID |
| Documentos | sistema fuente de cada documento | creación/recepción/adjunto/reemplazo | documentId, parent sourceRecordId, versión, bytes originales |

Cada dominio necesita JSON Schema versionado y prueba round-trip. No inventar webhooks ni eventos si la API no los proporciona; distinguir evento nativo de snapshot de lectura.

### 6.3 Wix RawSourceOutbox — campos físicos documentados

El estado de proyecto registra una colección `RawSourceOutbox` con revisión 1, permisos ADMIN y cero elementos, pero existen snapshots de auditoría contradictorios sobre su presencia en el CMS. Por ello, **no se da por confirmada su existencia física actual sin una nueva lectura GET del sitio correcto**.

Campos documentados:
| Campo | Tipo | Uso |
|---|---|---|
| `eventId` | TEXT | ID del evento |
| `eventType` | TEXT | Tipo original |
| `sourceModule` | TEXT | Módulo fuente |
| `sourceCollection` | TEXT | Colección fuente |
| `sourceItemId` | TEXT | ID original del registro |
| `occurredAt` | DATETIME | Fecha del hecho |
| `traceId` | TEXT | Correlación técnica |
| `correlationId` | TEXT | Correlación entre procesos |
| `idempotencyKey` | TEXT | Clave determinista |
| `schemaVersion` | TEXT | Versión del contrato |
| `payload` | OBJECT | Sobre/payload original según mapping aprobado |
| `payloadHash` | TEXT | Hash del payload |
| `contentChecksum` | TEXT | Checksum de contenido/artefacto |
| `deliveryStatus` | TEXT | Estado técnico |
| `deliveryAttempts` | NUMBER | Intentos |
| `nextAttemptAt` | DATETIME | Próximo intento |
| `deliveredAt` | DATETIME | Entrega confirmada |
| `lastDeliveryError` | TEXT | Error técnico redactado |
| `environment` | TEXT | development / synthetic-qa / production |
| `testRunId` | TEXT | Identidad de prueba |
| `createdAt` | DATETIME | Alta de outbox |

Antes de conectar el writer, contrastar los nombres/tipos con `src/backend/exports/rawSourceOutbox.js`, `rawEnvelope.js`, adaptadores y tests. No renombrar ni ampliar el CMS sin análisis de callers y alcance Preview/Live. Mantener payload fuente íntegro; separar recibos y estado de transporte.

### 6.4 Metadatos SharePoint propuestos para archivos RAW

Solo aplicar columnas después de inventariar el esquema físico y aprobar el content type. Candidatos técnicos:
- `EventKey` (texto, único/indexado si existe una lista técnica de deduplicación aprobada)
- `sourceDomain`
- `eventType`
- `sourceRecordId`
- `sourceRevision`
- `occurredAt`
- `exportedAt`
- `schemaVersion`
- `sha256`
- `environment`
- `correlationId`
- `deliveryStatus`

No duplicar en SharePoint la outbox Wix sin una decisión de diseño. No incluir nombre, email, teléfono, NIF ni otros datos personales en rutas o nombres de archivo. No usar metadatos para clasificar el contenido contable/fiscal; son metadatos de procedencia y transporte.

## 7. Archivos del repositorio que deben revisarse o modificarse

Los archivos siguientes son la guía de trabajo. No se afirma que todos requieran cambio: cada modificación debe derivar de una discrepancia reproducida y acompañarse de pruebas.

| Archivo | Responsabilidad / configuración pendiente |
|---|---|
| `docs/STATE-NOW.md` | Fuente del estado operativo. Actualizar solo con nuevas evidencias: Environment ID, roles, grant canónico, inventario de flujos, destino QA y gates. |
| `docs/DEPLOYMENT-PENDING-CHECKLIST.md` | Mantener checklist global alineada; evitar duplicar estados históricos contradictorios. |
| `docs/architecture/CAPA-EXTERNA-MASTER-DOSSIER.md` | Arquitectura, límites entre RAW, derivados, gestoría y C3. Alinear con la decisión Wix-only RAW writer. |
| `docs/architecture/POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md` | Diseño PA-01..PA-05; corregir contradicciones sobre escritor, entorno, sitio/biblioteca y roles de los flujos. |
| `docs/audits/2026-12-13-POWER-AUTOMATE-CONNECTION-STATUS.md` | Conexiones confirmadas por el propietario; añadir inventario real cuando se ejecute. |
| `docs/audits/2026-12-13-POWER-AUTOMATE-DOSSIER-RECONCILIATION.md` | Contratos y discrepancias PA/RAW; actualizar solo después de pruebas y evitar estados incompatibles. |
| `docs/architecture/RAW-SOURCE-EVENT-CONTRACTS.md` | Contrato por dominio, IDs fuente, tipos, null/ausente, timestamps y round-trip. Completar schemas por cada productor. |
| `docs/architecture/RAW-SOURCE-OUTBOX-CMS-CONTRACT.md` | Contrato CMS vs adaptador; reconciliar los 21 campos y la discrepancia de existencia física. |
| `docs/architecture/RAW-SOURCE-REPOSITORY-ACTION-PLAN.md` | Orden P0/P1/P2, destino canónico, gates y productores. |
| `docs/architecture/SHAREPOINT-REAL-ARCHITECTURE.md` | Biblioteca, raíces, rutas RAW/derivadas, metadatos, ACL y retención. |
| `docs/audits/2026-12-13-M365-CURRENT-SESSION-EXECUTION.md` | Evidencia fechada; conservar como historial, no como estado permanente. |
| `docs/audits/2026-12-13-M365-WIX-POWER-AUTOMATE-PREFLIGHT.md` | Acceso, destino y límites de herramientas; actualizar si cambia la superficie administrativa. |
| `docs/audits/2026-12-13-RAW-PAUSE-STATE.md` | Punto de pausa técnico; reconciliar contradicciones de RawSourceOutbox y destino. |
| `src/backend/mmSecrets.js` | Nombres canónicos Wix Secrets Manager. Actualmente define `MM_GRAPH_TENANT_ID`, `MM_GRAPH_CLIENT_ID`, `MM_GRAPH_CLIENT_SECRET`, `MM_GRAPH_SITE_ID`, `MM_GRAPH_DRIVE_ID` y `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY`. No renombrar sin migrar consumidores. |
| `src/backend/exports/sharePointGraph.js` | Token Graph, site/drive, upload, read-back y SHA-256. Corregir cualquier constante RAW que apunte al sitio QA revocado y al drive `Documents`; usar solo destino canónico aprobado y QA segregado. |
| `src/backend/exports/rawSourceWriter.js` | Frontera pública del writer; debe aplicar el latch read-only antes de reservar o transportar. No habilitar hasta gates. |
| `src/backend/exports/rawSourceOutbox.js` | Reserva idempotente, consulta de pendientes y recibos; reconciliar campos con el CMS físico. |
| `src/backend/exports/rawSourceRecovery.js` | Recuperación de pendientes/reintentos; verificar que no se programa ni ejecuta sin gate. |
| `src/backend/rawSource/rawEnvelope.js` | Envelope v1 `1.0.0`, payload fiel, núcleo obligatorio y opcionales. No insertar checksum dentro del envelope. |
| `src/backend/exports/rawSharePointRouting.js` | Diez dominios/rutas terminales en ocho raíces funcionales; conservar la excepción de la jerarquía Laboral. Resolver rutas, no aprovisionar carpetas automáticamente. |
| `src/backend/exports/exportContract.js` | Contrato C3 trimestral separado; preservar reglas reales de nulabilidad y no reutilizar como RAW. |
| `src/backend/exports/exportService.web.js` | Servicio de exportación C3; no convertir su agregado en fuente RAW. |
| `src/backend/tpvCierres.web.js` y `src/backend/tpvCierresCore.js` | Cierre Z: existe cálculo/servicio; falta definir y conectar evento fuente atómico al writer. No serializar resumen como RAW íntegro. |
| `src/backend/mmSecrets.js` + tests de configuración | Verificar nombres de secretos, ausencia de valores en logs y que la configuración de QA falle cerrada. |
| `src/backend/tests/rawSourceOutbox.test.mjs` | Pruebas de reserva, checksum, duplicados y recibos. |
| `src/backend/tests/sharePointGraph.contract.test.mjs` (o nombre vigente) | Fijar destino canónico, allowlist QA, create-only y read-back SHA-256; actualizar cualquier expectativa del sitio externo revocado. |
| `src/backend/tests/rawSourceWriter*.test.mjs` | Verificar read-only latch, no reserva/no transporte cuando está activo, idempotencia y recuperación. |

### 7.1 Cambios de código condicionados a hallazgos

1. Sustituir cualquier `RAW_QA_SITE_ID` / `RAW_QA_DRIVE_ID` / `Documents` heredados por configuración del sitio canónico, solo después de aprobar el subárbol QA y verificar IDs/ACL.
2. Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true` como valor efectivo hasta aprobación de QA.
3. Mantener `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY` ausente o desactivado hasta que la prueba sintética esté autorizada.
4. Alinear el adaptador CMS con `payload`, `payloadHash` y `contentChecksum` sin perder ausente/null, precisión ni tipos.
5. Conectar productores por dominio uno a uno; no activar un emitter global sin pruebas de cada fuente.
6. Añadir Cierre Z como evento RAW solo cuando se defina el evento original y su relación con los campos fuente; no exportar la proyección calculada como si fuese fuente.
7. No cambiar C3 para acomodar el contrato RAW ni viceversa.
8. Cada cambio requiere tests unitarios/contractuales, test de no transformación y revisión de seguridad.

## 8. Secuencia de ejecución y criterios de aceptación

1. Completar M365-001…M365-015 mediante inventario de solo lectura.
2. Confirmar destino canónico, subárbol QA aislado, ACL, columnas y retención (M365-016…M365-021).
3. Resolver formalmente la ubicación/consumo de credenciales; no exponer secretos ni alterar la decisión de escritor único sin ADR.
4. Revisar solución y connection references existentes; no crear duplicados.
5. Corregir el destino del writer RAW y tests antes de cualquier token/write.
6. Reconciliar RawSourceOutbox y mapear los 21 campos físicos.
7. Conectar un productor sintético controlado, no todos los dominios a la vez.
8. Ejecutar entrega create-only, read-back exacto y comparación SHA-256.
9. Ejecutar fallos/reintentos/duplicados y verificar que no se sobrescribe ningún original.
10. Documentar evidencia, exportar solución si hay flujos modificados y actualizar estado en repositorio.
11. Solo entonces acordar con gestoría formatos derivados y planificar el gate de producción.

**Criterios mínimos PASS:**
- El mismo evento fuente llega íntegro; ausentes, null, tipos, arrays, precisión y IDs se conservan.
- El archivo se crea una sola vez; duplicado no sobrescribe.
- SHA-256 del origen y del read-back coincide byte a byte.
- El principal app-only tiene solo permisos necesarios en el sitio canónico.
- El gestor puede leer RAW y trabajar en derivados separados; no puede modificar/eliminar RAW según la política aprobada para producción.
- Los flujos no exponen secretos ni payloads en run history.
- No existen escrituras duplicadas por Power Automate.
- Logs y evidencias no incluyen datos personales ni secretos.

**Estado al corte:** conexiones administrativas confirmadas por el propietario; entorno Default identificado por nombre visible; dos variables Secret confirmadas como existentes según el propietario, pero sin nombres/metadatos; inventario administrativo de flujos no ejecutado desde esta sesión; sitio/biblioteca canónicos identificados; configuración app-only en sitio canónico, QA físico/ACL, mapeo outbox, productores y E2E siguen pendientes. **NO-GO para escritura RAW y producción.**

## 9. Referencias

- Microsoft Learn — [Use environment variables for Azure Key Vault secrets](https://learn.microsoft.com/en-us/power-apps/maker/data-platform/environmentvariables-azure-key-vault-secrets): Secret store, permisos Key Vault, acción `RetrieveEnvironmentVariableSecretValue`, Secure Outputs y limitaciones.
- Microsoft Learn — [Power Automate Management connector](https://learn.microsoft.com/en-us/connectors/flowmanagement/): List Flows as Admin (V2), Get Flow as Admin, propietarios y conexiones.
- Microsoft Learn — [Administer environments and Power Automate resources](https://learn.microsoft.com/en-us/power-automate/environments-overview-admin): inventario y administración de flujos.
- Microsoft Learn — [Export a solution](https://learn.microsoft.com/en-us/power-automate/export-flow-solution): incluir flujos, connection references y environment variables en soluciones.
- Repositorio: [POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN](../architecture/POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md), [RAW-SOURCE-EVENT-CONTRACTS](../architecture/RAW-SOURCE-EVENT-CONTRACTS.md), [STATE-NOW](../STATE-NOW.md), [POWER-AUTOMATE-DOSSIER-RECONCILIATION](../audits/2026-12-13-POWER-AUTOMATE-DOSSIER-RECONCILIATION.md).
