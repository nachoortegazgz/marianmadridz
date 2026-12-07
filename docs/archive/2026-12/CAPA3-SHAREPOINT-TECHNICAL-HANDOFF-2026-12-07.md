> **HISTÓRICO / HANDOFF DE RAMA NO INTEGRADO ÍNTEGRAMENTE.** Fecha 2026-12-07. Las correcciones de código seleccionadas y verificadas por inspección se incorporaron por separado en main. No usar este documento como estado actual ni como autorización de escritura SharePoint. Consultar [STATE-NOW](../../STATE-NOW.md) y [arquitectura activa](../../architecture/SHAREPOINT-REAL-ARCHITECTURE.md).

# Capa 3 — handoff técnico de desarrollo Wix → SharePoint

**Fecha de revisión:** 2026-12-07  
**Rama base:** `main`  
**SHA de main confirmado antes de esta actualización documental:** `9e40f355e57713e45557c7be5e2ed80c74b8eeec`  
**Alcance:** handoff técnico + corrección acotada del adaptador Graph y su prueba de contrato; no se modifican datos SharePoint, secretos, permisos ni configuración Wix.  
**Estado de salida:** integración implementada parcialmente en código; permisos y Runtime externo no acreditados; release comercial sigue NO-GO.

Este documento es la guía operativa de continuidad para desarrollar Capa 3. Complementa [estado de implementación](CAPA3-SHAREPOINT-IMPLEMENTATION-STATE-2026-12-07.md), [arquitectura SharePoint](../architecture/SHAREPOINT-REAL-ARCHITECTURE.md) y [STATE-NOW](../STATE-NOW.md). Si hay contradicción sobre capacidades del código, prevalece la lectura del código de `main` citada en esta revisión; si hay contradicción sobre decisiones de negocio, prevalece la instrucción explícita del propietario.

## 1. Destino SharePoint confirmado

| Dato | Valor |
|---|---|
| Sitio | `Marian Madrid - Archivo de Cumplimiento` |
| URL | `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento` |
| Biblioteca destino | `MarianMadrid_RegistroFiscal` |
| Site ID | `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba` |
| Drive ID | `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B` |
| List/library ID | `e5041520-5d71-46fa-9553-cb2c74faaf01` |
| App Entra | `wix-marianmadrid-capa3-sync` |
| Permiso Graph | `Sites.Selected` Application; consentimiento mostrado como concedido |
| Grant del sitio | Rol `write` específico pendiente de verificación en la evidencia revisada |

No utilizar la biblioteca genérica `Documentos`. No crear bibliotecas paralelas ni reemplazar la biblioteca existente. La integración es unidireccional Wix → SharePoint.

## 2. Árbol funcional y política de creación automática

La biblioteca conserva ocho áreas funcionales raíz:

- `01_Facturacion_Emitida`
- `02_Facturacion_Recibida_Proveedores`
- `03_Cierres_Z_Diarios`
- `04_Libros_Registro_AEAT`
- `05_Paquetes_Gestoria_Trimestral`
- `06_Inventario_y_Stock`
- `07_Laboral_RD8_2019`
- `08_Auditoria_y_Trazabilidad`

El árbol y los ejemplos de rutas existentes están descritos en [SHAREPOINT-REAL-ARCHITECTURE](../architecture/SHAREPOINT-REAL-ARCHITECTURE.md).

**Decisión vigente del propietario:** sí se permite y se desea la creación automática de carpetas por la integración. La prohibición anterior de crear automáticamente carpetas era incorrecta y queda sustituida. Esta autorización no permite crear bibliotecas nuevas, alterar el árbol funcional raíz, renombrar o borrar carpetas históricas, ni introducir convenciones de ruta no aprobadas.

### Comportamiento real del código inspeccionado

Archivo: `src/backend/exports/sharePointGraph.js`.

- `targetFolderPath(manifest)` devuelve `_QA_SINTETICO` para `SYNTHETIC_TEST`.
- Para `PRODUCTION_CANDIDATE`, devuelve `05_Paquetes_Gestoria_Trimestral/{year}-T{quarter}`.
- `ensureTargetFolder()` obtiene el ID de la raíz del drive y recorre cada segmento de la ruta.
- `ensureChildFolder()` consulta los hijos del padre antes de crear nada. Si ya existe el nombre, exige que el elemento sea una carpeta y tenga ID.
- El recorrido de rutas aprobadas llama a `ensureChildFolder(..., true)` para cada segmento. Por tanto, crea cualquier segmento ausente de esas dos rutas, incluida la raíz productiva y la carpeta de periodo, mediante Graph `POST /drives/{driveId}/items/{parentId}/children`, con `folder: {}` y el parámetro de consulta `?%40microsoft.graph.conflictBehavior=fail` en la URL.
- Si Graph devuelve conflicto HTTP 409/412, vuelve a consultar el padre y acepta la carpeta si ya existe y es válida. Esto cubre la carrera de dos procesos que intentan crear el mismo segmento.
- `targetFolderPath()` solo genera dos rutas cerradas: `_QA_SINTETICO` y `05_Paquetes_Gestoria_Trimestral/{year}-T{quarter}`. No se aceptan rutas libres del usuario ni rutas configuradas en secretos.
- El listado de hijos sigue `@odata.nextLink` con un límite de cinco páginas; si quedan páginas pendientes, devuelve `C3_GRAPH_TARGET_FOLDER_PAGINATION_LIMIT`.
- La ruta se valida antes de operar: no admite segmentos vacíos, `.`, `..`, barras invertidas ni `:`.

### Matriz exacta de creación

| Clasificación | Ruta | ¿Qué crea automáticamente? | Requisito previo |
|---|---|---|---|
| `SYNTHETIC_TEST` | `_QA_SINTETICO` | Crea automáticamente `_QA_SINTETICO` si falta | Existe la raíz del drive/biblioteca y Graph permite escribir |
| `PRODUCTION_CANDIDATE` | `05_Paquetes_Gestoria_Trimestral/{year}-T{quarter}` | Crea automáticamente la raíz `05_Paquetes_Gestoria_Trimestral` y la carpeta trimestral, por ejemplo `2026-T4`, si faltan | Existe la raíz del drive/biblioteca y Graph permite escribir |
| Cualquier otra ruta/clasificación | No definida | No se crea | Requiere decisión y cambio de contrato |

Por tanto, **la creación automática de todos los segmentos de las dos rutas autorizadas está implementada en el código**. La raíz productiva `05_Paquetes_Gestoria_Trimestral` ya no necesita preexistir: el código la crea si falta. Esta facultad no se extiende a otras carpetas raíz, rutas libres o bibliotecas. La ejecución real desde Wix Runtime sigue sin acreditarse.

## 3. Contrato de exportación

Archivos principales:

- `src/backend/exports/exportContract.js`: normalización, serialización canónica, manifest e identificadores deterministas.
- `src/backend/exports/exportCore.js`: composición del origen fiscal, preparación, entrega y automatización.
- `src/backend/exports/integrationOutbox.js`: persistencia append-only de eventos de integración.
- `src/backend/exports/sharePointGraph.js`: autenticación app-only, resolución de biblioteca, carpetas, carga y read-back.
- `src/backend/exports/exportService.web.js`: WebMethods administrativos.
- `src/backend/crons.js` y `src/backend/jobs.config`: funciones y declaraciones de tareas programadas.
- `src/backend/mmSecrets.js`: nombres canónicos de secretos.

### Manifest observado

El constructor `buildQuarterlyRegistryPackage()` genera:

- `exportId`: `MM-C3-ACCOUNTING-{year}-Q{quarter}-V{schemaVersion}`.
- `artifactId`: SHA-256 de `exportId + newline + contentChecksum`.
- `exportType`: `ACCOUNTING_QUARTERLY`.
- `schemaVersion`: `1.0.0`.
- `sourceSystem`: `WIX_CMS`.
- Periodo con `year`, `quarter`, `periodStart`, `periodEndExclusive` y `timeZone: Europe/Madrid`.
- `generatedAt`, `traceId`, `recordCount`, `checksumAlgorithm: SHA-256`, `contentChecksum`.
- `deliveryStatus: PREPARED_NOT_DELIVERED`.
- `dataClassification`, `artifactPurpose: ACCOUNTING_REVIEW_DRAFT`, `legalUseStatus: INTERNAL_DRAFT_ONLY` y `reconciliationStatus: SOURCE_RECONCILIATION_REQUIRED`.

El contenido se serializa con claves de objeto ordenadas de forma recursiva. El checksum se calcula sobre esa representación JSON canónica. Los importes se convierten a unidades menores enteras y los tipos/timestamps se validan estrictamente.

### Clasificación: bloqueo funcional conocido

En el código actual inspeccionado, `classifyExportRows(rows)` rechaza el conjunto si alguna fila no contiene marcador QA y devuelve siempre `SYNTHETIC_TEST` cuando todas lo contienen. No genera `PRODUCTION_CANDIDATE`, aunque el adaptador Graph sí contempla esa clasificación y su ruta trimestral.

Consecuencia: la ruta de carpeta productiva existe en el adaptador, pero no hay productor de manifest productivo demostrado en el flujo actual. No resolverlo mediante fecha, ni alterar el marcador por conveniencia. El propietario debe aprobar el contrato de clasificación y se deben añadir pruebas para ambos resultados antes de habilitar una ruta productiva.

### Posible incompatibilidad en el libro fiscal que requiere prueba de regresión

En `fiscalAggregator.web.js::getLibroRegistroFacturasExpedidasInternal()`, las filas identificadas como propina o ajuste pueden llevar `taxableAmount`, `taxRate` y `taxAmount` a `null`. En cambio, `exportContract.js::normalizeRecord()` exige importes convertibles a céntimos y un tipo porcentual válido para todas las filas. Por inspección estática, una fila de ese tipo puede hacer fallar la preparación completa con `C3_EXPORT_TAXABLE_AMOUNT_INVALID`, `C3_EXPORT_TAX_RATE_INVALID` o `C3_EXPORT_TAX_AMOUNT_INVALID`. **No se ha ejecutado un caso Runtime ni se ha confirmado el fallo con datos reales.** Añadir test de contrato con filas de propina/ajuste antes de decidir el modelo de exportación; no inventar base/tipo/cuota fiscal para operaciones que el agregador marca como no aplicables.

## 4. Flujo completo implementado en código

```text
Wix CMS / fuentes fiscales SSOT
        │
        ▼
getQuarterlyTaxSummaryInternal()
getLibroRegistroFacturasExpedidasInternal()
        │
        ▼
buildQuarterlyRegistryPackage()
        │
        ├── manifest + contenido canónico + SHA-256
        │
        ▼
RegistroIntegracion — C3_PACKAGE_PREPARED
        │
        ▼
deliverExternalRegistryPackageInternal()
        │
        ├── relee y reconstruye el artefacto desde SSOT
        ├── compara artifactId y contentChecksum con el evento preparado
        ├── obtiene token OAuth2 client_credentials
        ├── valida que driveId pertenezca a MarianMadrid_RegistroFiscal
        ├── resuelve/crea carpetas según política
        ├── carga archivo sin sobrescribir
        ├── descarga contenido y recalcula SHA-256
        ▼
RegistroIntegracion — C3_PACKAGE_VERIFIED
```

La reconstrucción evita enviar una versión distinta de la que fue preparada: si cambia `artifactId` o `contentChecksum`, devuelve `C3_DELIVERY_SOURCE_CHANGED`. El evento de entrega verificada se añade solo después de comprobar el checksum de los bytes leídos de SharePoint.

## 5. Seguridad, autenticación y secretos

### OAuth / Graph

El adaptador usa OAuth2 `client_credentials` contra:

`https://login.microsoftonline.com/{tenantId}/oauth2/v2.0/token`

con scope `https://graph.microsoft.com/.default`. El token se mantiene en backend y se usa en cabecera Bearer. No se debe trasladar al navegador, CMS, logs ni outbox.

El código valida la pertenencia del drive al sitio consultando `/sites/{siteId}/drives` y exige que el ID seleccionado tenga el nombre exacto `MarianMadrid_RegistroFiscal`.

### Wix Secrets Manager

Nombres referenciados por `src/backend/mmSecrets.js`:

- `MM_GRAPH_TENANT_ID`
- `MM_GRAPH_CLIENT_ID`
- `MM_GRAPH_CLIENT_SECRET`
- `MM_GRAPH_SITE_ID`
- `MM_GRAPH_DRIVE_ID`

El estado de configuración comprueba presencia sin devolver valores. Los secretos deben permanecer únicamente en Wix Secrets Manager. La evidencia anterior detectó descripciones/placeholders obsoletos y drive que apuntaba a `Documentos`; no se ha verificado aquí que los valores reales estén corregidos.

### Permisos

La app Entra tiene evidencia de `Sites.Selected` Application con consentimiento administrativo. Falta acreditar el grant `write` específico para el site. No asumir que consentir `Sites.Selected` equivale a acceso efectivo al sitio.

### Integridad y no sobrescritura

- Nombre de archivo determinista: `{exportId}-{artifactId}.json`.
- Upload con `conflictBehavior=fail`; no se sobrescribe un archivo existente.
- Ante 409/412 se recupera el elemento existente y se comprueba su contenido.
- Tras upload se descarga el contenido por `/items/{itemId}/content`.
- El SHA-256 de los bytes leídos debe coincidir con `manifest.contentChecksum`.
- No marcar `VERIFIED` solo por HTTP 2xx.
- No borrar, reemplazar ni alterar los registros fuente de Wix.

## 6. Outbox, idempotencia y reintentos

La colección lógica es `RegistroIntegracion` (resuelta mediante `BUSINESS_COLLECTIONS.REGISTRO_INTEGRACION`). Los escritores observados incluyen:

- `appendC3PreparedEvent`
- `appendC3VerifiedEvent`
- `appendC3DeliveryFailureEvent`
- `getC3ArtifactEvents`
- `listC3IntegrationEvents`

El outbox registra metadatos de correlación/artefacto, no debe convertirse en repositorio de secretos o datos personales. La política de acceso a datos lo trata como append-only; las correcciones se representan mediante nuevos eventos, no actualizando o borrando eventos previos.

Constantes del motor `exportCore.js`:

- Máximo 10 entregas por ejecución.
- Máximo 5 intentos por artefacto.
- Escaneo máximo 5.000 eventos; páginas de 100.
- Backoff declarado: 15, 60, 180 y 360 minutos.
- Los fallos terminales no se reintentan automáticamente.
- Si la fuente cambió desde preparación, el error se considera terminal para ese artefacto; debe prepararse una nueva versión.

## 7. WebMethods y permisos de ejecución

Archivo: `src/backend/exports/exportService.web.js`.

| WebMethod | Acceso Wix declarado | Acción |
|---|---|---|
| `prepareExternalRegistryPackage(period)` | `Permissions.SiteMember` + `requireMarianManager()` | Prepara manifest/evento; no carga a SharePoint |
| `getExternalIntegrationEvents(options)` | `Permissions.SiteMember` + `requireMarianManager()` | Lee outbox y estado de presencia de secretos |
| `deliverExternalRegistryPackage(request)` | `Permissions.SiteMember` + `requireMarianManager()` | Ejecuta entrega inmediata/reintento del mismo core |

Los tres usan rate limiter administrativo y respuestas estructuradas con `traceId`. La autorización efectiva de un usuario administrador y el comportamiento en Wix Preview no se han probado en Runtime en esta revisión.

## 8. Automatización programada declarada

`src/backend/jobs.config` declara zona `Europe/Madrid`, política global `concurrencyPolicy: Forbid`, timeout global 300 s y reintentos globales; cada job C3 tiene timeout 240 s y alertas al fallar y tras dos fallos consecutivos.

| Job | Función | Cron | Propósito |
|---|---|---|---|
| `prepareC3QuarterlyPackage` | `crons.js::prepareC3QuarterlyPackage` | `0 3 * * *` | Comprueba periodo cerrado y prepara el borrador cuando se cumple la gracia de cinco días |
| `deliverPendingC3Packages` | `crons.js::deliverPendingC3Packages` | `*/15 * * * *` | Intenta entregar paquetes pendientes, verifica SHA-256 por lectura y registra reintentos |

La preparación usa el último trimestre cerrado en zona Europe/Madrid y una gracia de cinco días. La descripción de job indica que no presenta declaraciones ni cierra ledgers. **La presencia de estos jobs en el repositorio no acredita que estén instalados, activos o ejecutándose en el sitio Wix.** Confirmar en Runtime/Logs antes de afirmar automatización operativa.

## 9. Metadatos SharePoint

La evidencia REST confirma `TipoDocumento` como Choice con `FillInChoice=false` y opciones exactas:

`F1`, `F2`, `R1`, `Albaran`, `CierreZ`, `Paquete`, `Laboral`, `Inventario`, `Otro`.

`ACCOUNTING_QUARTERLY` es el `exportType` interno y no es una opción de SharePoint. No escribirlo en `TipoDocumento`. No mapearlo a `Paquete` sin decisión semántica. Las 13 columnas opcionales, siete índices y vista `All Documents` proceden del ADR; la relectura actual completa de todas las columnas/índices no está acreditada.

El adaptador actual carga el archivo JSON; la inspección de la función no muestra PATCH de metadatos de biblioteca. No documentar escritura automática de columnas como implementada.

## 10. Códigos de error de transporte observados

Los errores se generan mediante `fail(code)` en `sharePointGraph.js`. Los principales códigos visibles en el código son:

- Configuración/autenticación: `C3_GRAPH_CONFIGURATION_UNAVAILABLE`, `C3_GRAPH_AUTH_UNAVAILABLE`, `C3_GRAPH_AUTH_FAILED`.
- Acceso/destino: `C3_GRAPH_SITE_ACCESS_DENIED`, `C3_GRAPH_DRIVE_SITE_MISMATCH`, `C3_GRAPH_DRIVE_ROOT_READ_FAILED`, `C3_GRAPH_DRIVE_ROOT_ID_MISSING`.
- Carpetas: `C3_GRAPH_TARGET_FOLDER_READ_FAILED`, `C3_GRAPH_TARGET_FOLDER_NOT_FOUND`, `C3_GRAPH_TARGET_FOLDER_TYPE_INVALID`, `C3_GRAPH_TARGET_FOLDER_CREATE_UNCERTAIN`, `C3_GRAPH_TARGET_FOLDER_CREATE_CONFLICT`, `C3_GRAPH_TARGET_FOLDER_CREATE_FAILED`, `C3_GRAPH_TARGET_FOLDER_CREATE_UNCONFIRMED`, `C3_GRAPH_TARGET_FOLDER_PAGINATION_LIMIT`, `C3_GRAPH_FOLDER_PATH_INVALID`.
- Artefacto/carga: `C3_GRAPH_ARTIFACT_INVALID`, `C3_GRAPH_ARTIFACT_PERIOD_INVALID`, `C3_GRAPH_DATA_CLASSIFICATION_INVALID`, `C3_GRAPH_ARTIFACT_CHECKSUM_MISMATCH`, `C3_GRAPH_UPLOAD_FAILED`, `C3_GRAPH_DELIVERY_OUTCOME_UNCERTAIN`, `C3_GRAPH_ITEM_ID_MISSING`.
- Read-back: `C3_GRAPH_EXISTING_ITEM_READ_FAILED`, `C3_GRAPH_READBACK_FAILED`, `C3_GRAPH_READBACK_CHECKSUM_MISMATCH`.

El adaptador no devuelve valores de secretos ni tokens en estos errores. Mantener el código accionable y no sustituirlo por catch silencioso.

## 11. Pruebas existentes y límites

Archivo `src/backend/tests/sharePointGraph.contract.test.mjs`: cuatro pruebas de contrato estático inspeccionan:

1. uso de `wix-fetch` y Wix Secrets Manager en backend;
2. no sobrescritura, resolución del drive y read-back SHA-256;
3. rutas/clasificaciones sintéticas y productivas declaradas;
4. reconstrucción del artefacto desde SSOT y evento verificado append-only.

Archivo `src/backend/tests/integrationOutbox.contract.test.mjs`: ocho pruebas de contrato para esquema de evento, payload minimizado, PII/campos desconocidos, hashes/estado/schema/attempts, append-only, IDs deterministas/paginación y metadatos de reintento.

Estas pruebas inspeccionan contratos de código; no simulan una sesión Graph real ni demuestran escritura SharePoint. No se ejecutaron en esta intervención. No atribuir PASS.

## 12. Secuencia recomendada de continuación

1. **Permiso:** conceder y verificar grant `write` de la app correcta sobre el site ID indicado; consultar después la lista de permisos y validar Application ID/rol.
2. **Secretos:** comprobar presencia y corregir los cinco secretos Wix sin mostrar sus valores; confirmar site ID y drive ID exactos.
3. **Carpetas:** la integración crea automáticamente todos los segmentos faltantes de las rutas permitidas. No es necesario precrear `05_Paquetes_Gestoria_Trimestral` ni cada carpeta trimestral. En prueba QA, verificar creación de `_QA_SINTETICO`, y en prueba aislada autorizada verificar creación de raíz productiva + periodo; comprobar resolución concurrente 409/412.
4. **Contrato de clasificación:** resolver cómo y cuándo puede producirse `PRODUCTION_CANDIDATE`; no usar la fecha como sustituto del marcador/decisión.
5. **Libro fiscal:** añadir regresión para propinas/ajustes con importes fiscales nulos y decidir un esquema explícito que no invente datos tributarios.
6. **Metadatos:** validar columnas internas y aprobar el mapeo de `ACCOUNTING_QUARTERLY`; no mandar Choice inválida ni PATCH no implementado.
7. **Prueba controlada Runtime:** preparar un paquete sintético, entregar desde Wix backend, verificar carpeta creada/ya existente, archivo no sobrescrito, read-back y SHA-256, y registrar IDs/traceId.
8. **Automatización:** solo después de una entrega manual verificada, comprobar cron Runtime, alertas, reintentos y comportamiento idempotente.
9. **Cierre:** actualizar esta documentación con logs/IDs verificables y mantener NO-GO comercial hasta completar el resto de gates del proyecto.

## 13. Estado de verificación a este corte

| Elemento | Estado |
|---|---|
| Sitio/biblioteca/IDs SharePoint | [Verificado en evidencia externa aportada] |
| `TipoDocumento` Choice y opciones | [Verificado en evidencia REST aportada] |
| Código de creación automática de carpetas | [Verificado en código de main] |
| Ejecución real de creación de carpetas desde Wix | [No comprobado] |
| Código de upload sin sobrescritura + read-back SHA-256 | [Verificado en código de main] |
| Upload/read-back real SharePoint | [No comprobado] |
| `Sites.Selected` con consentimiento | [Verificado en evidencia Entra aportada] |
| Grant `write` específico | [Pendiente] |
| Secretos Wix correctos | [No comprobado] |
| Producción `PRODUCTION_CANDIDATE` emitida por manifest | [No implementado en el flujo inspeccionado] |
| Escritura de metadatos SharePoint | [No implementada/acreditada en el flujo inspeccionado] |
| Crons C3 declarados en repositorio | [Verificado en código/configuración] |
| Crons C3 activos en Wix Runtime | [No comprobado] |
| Tests de contrato ejecutados en esta intervención | [No ejecutados] |
| Runtime E2E Capa 3 | [No ejecutado] |

**Conclusión:** el código sí contempla creación automática controlada de carpetas y carga no destructiva; la autorización Graph, la clasificación productiva y la ejecución Runtime siguen siendo bloqueos distintos. No confundir capacidad implementada con operación externa verificada.


## 14. Corrección de código aplicada en la rama de continuidad

**Cambio:** `src/backend/exports/sharePointGraph.js`.

La implementación anterior calculaba `allowCreate = syntheticPath || index > 0`. Esto permitía crear la carpeta QA y las carpetas hijas, pero bloqueaba la creación de la raíz productiva `05_Paquetes_Gestoria_Trimestral`. No cumplía la decisión del propietario de permitir creación automática de carpetas.

La corrección elimina esa excepción y llama a `ensureChildFolder(driveId, parentId, segment, token, true)` en cada segmento. La superficie de creación sigue acotada porque `targetFolderPath()` solo devuelve las dos rutas codificadas y validadas:
- `_QA_SINTETICO`
- `05_Paquetes_Gestoria_Trimestral/{year}-T{quarter}`

Se conserva comprobación previa de existencia, validación de tipo carpeta, conflicto `409/412`, `conflictBehavior=fail` en la URL (no en el body), paginación limitada y validación de ruta. No se crea ninguna biblioteca, ni se alteran/borran carpetas existentes.

**Prueba de regresión:** `src/backend/tests/sharePointGraph.contract.test.mjs`, dentro del contrato de routing, exige que el recorrido permita crear cada segmento de las rutas allowlist, que el parámetro `conflictBehavior=fail` aparezca en la URL del POST de carpetas y que no se envíe en el cuerpo. La prueba no se ha ejecutado en esta intervención.

La ubicación del parámetro se ajusta a la nota de Microsoft Graph sobre `driveItem`: la anotación `@microsoft.graph.conflictBehavior` debe incluirse en la URL y no en el body ([Microsoft Learn — driveItem resource](https://learn.microsoft.com/en-us/graph/api/resources/driveitem?view=graph-rest-1.0), sección *Instance Attributes*). La API oficial de creación de carpetas documenta el POST a `/drives/{drive-id}/items/{parent-item-id}/children` ([Microsoft Learn — Create a folder](https://learn.microsoft.com/en-us/graph/api/driveitem-post-children?view=graph-rest-1.0)).

| Elemento | Estado actualizado |
|---|---|
| Código de creación automática de raíz QA | [Verificado en código de la rama de continuidad] |
| Código de creación automática de raíz productiva + periodo | [Verificado en código de la rama de continuidad] |
| Contrato estático de regresión añadido | [Verificado en código de la rama; ejecución no comprobada] |
| Creación real de carpetas desde Wix/Graph | [No comprobado] |
| Permiso Graph `write` efectivo | [Pendiente] |

**Commits de la rama de continuidad:** código adaptador `a8ec121a13d5ff05e475568e9edfd33e43f33429`; primera prueba `341ce04d8e7246e28754ef03afa93b8507b0c83c`; refuerzo de prueba `432ddc69f1ff23633ad074b025404a1c2149de0c`. La rama `docs/c3-development-handoff-20261207` se presenta en [PR #979](https://github.com/nachoortegazgz/marianmadridz/pull/979), actualmente abierta y sin resultado CI disponible para el HEAD más reciente. No está fusionada en `main`.


### Corrección adicional — ubicación de conflictBehavior

La inspección de la documentación oficial Microsoft Graph detectó que `@microsoft.graph.conflictBehavior` debe ir en la URL, no en el cuerpo JSON del `DriveItem`. El POST de creación de carpetas ahora usa `children?%40microsoft.graph.conflictBehavior=fail`; el body contiene únicamente `name` y `folder`. El contrato de regresión comprueba la query y rechaza el antiguo atributo en el body. Referencias oficiales: [driveItem resource — Instance Attributes](https://learn.microsoft.com/en-us/graph/api/resources/driveitem?view=graph-rest-1.0) y [Create a folder](https://learn.microsoft.com/en-us/graph/api/driveitem-post-children?view=graph-rest-1.0).
