# Capa externa — comprobación de autenticación, permisos y rutas (2026-12-22)

**Repo:** `nachoortegazgz/marianmadridz`  
**Main verificada:** `767b736e43161a931ddb619535dbdb2c8bcd4080`  
**Sitio SharePoint:** `MarianMadridCumplimiento`  
**Biblioteca:** `MarianMadrid_RegistroFiscal`

## 1. Identidades

Las dos conexiones se verificaron mediante lectura de perfil y resolución del sitio:

- `marian@marianmadrid.onmicrosoft.com`: identidad utilizada para lectura y escritura documental.
- `admin@marianmadrid.es`: identidad utilizada para inspeccionar ACL efectivas.

No se leyeron contraseñas, tokens ni secretos.

## 2. Matriz de permisos observada con admin@

| Raíz | Integrantes | admin@ | marian@ | Otros |
|---|---|---|---|---|
| 01_Facturacion_Emitida | write | write | write | Visitantes read; Propietarios owner |
| 02_Facturacion_Recibida_Proveedores | write | write | write | Visitantes read; Propietarios owner |
| 03_Cierres_Z_Diarios | write | write | write | Visitantes read; Propietarios owner |
| 04_Libros_Registro_AEAT | write | write | write | Visitantes read; Propietarios owner |
| 05_Paquetes_Gestoria_Trimestral | sin grant de Integrantes observado | write | write | Propietarios owner |
| 06_Inventario_y_Stock | write | write | write | Visitantes read; Propietarios owner |
| 07_Laboral_RD8_2019 | sin grant de Integrantes observado | write | write | Propietarios owner |
| 08_Auditoria_y_Trazabilidad | read | write | write | Propietarios owner |

Las ocho subcarpetas funcionales bajo `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw` heredan write para admin@ y marian@, y read para Integrantes. Las dos identidades ya tienen el nivel solicitado; no se alteraron ACL ni grupos.

## 3. Mapa físico de particiones

Se inspeccionó el código `src/backend/exports/rawSharePointRouting.js` y se utilizó su allowlist como autoridad. Diez dominios distribuidos en ocho raíces:

- Ocho dominios bajo `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw`.
- Inventario bajo `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente`.
- Laboral bajo `07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM`.

Con marian@ se comprobó que las diez particiones de diciembre de 2026 existen. En ocho dominios se encontraron archivos de evidencia QA anteriores; inventario y laboral estaban vacíos. La partición 2027/01 no existe en las diez rutas inspeccionadas.

Se intentó crear 2027/01 con la acción de carpeta disponible, pero no permite seleccionar el Drive canónico explícitamente y devolvió NOT_FOUND; la última petición recibió 429 RATE_LIMITED (Retry-After 62 s). No se repitió la operación y no se creó ninguna carpeta. El aprovisionamiento queda pendiente de una operación Graph que seleccione el Drive ID exacto, con marian@.

## 4. Escritura y lectura delegadas

Se subió con marian@ el informe de auditoría a:

`08_Auditoria_y_Trazabilidad/ADRs_Decisiones_Arquitectura/MM-CAPA-EXTERNA-AUTH-ACL-ROUTING-20261222.md`

SharePoint devolvió item ID `01KPIOMPYBXB4VMKWHEJBLIEIETRWIR5BS`, versión 1.0, tamaño 4.390 bytes, creado por Marian Madrid. La lectura posterior confirmó metadatos y versión del archivo.

Además, la prueba sintética anterior `PRUEBA-ROUNDTRIP-CAPA3-20261222-v2.json` se subió y recuperó en `08_Documentos/2026/12`; SHA-256 previo y posterior coincidente: `44f8cecc818fa4a64af3085fc3b3a116520b7b3126d8b9edc82ebf5e910ecb1f`, 257 bytes. Esto acredita la escritura delegada de marian@ en esa carpeta, no la identidad app-only de Wix.

## 5. Bloqueo actual del writer Wix → Graph

La inspección de `rawSourceWriter.js`, `rawSourceWriterCore.js`, `rawSourceOutbox.js`, `sharePointGraph.js` y las referencias en main confirma:

- El writer predeterminado no inyecta `createRawSourceOutboxAdapter()`.
- El core exige `outbox.reserveEvent` y `outbox.markDelivered`; sin ellos devuelve `NOT_QUEUED / RAW_OUTBOX_ATOMIC_ADAPTER_REQUIRED`.
- El wrapper fija `environment: "synthetic-qa"`.
- Los productores ordinarios no aportan ese adaptador por defecto.
- El transporte Graph implementa destino canónico, allowlist, create-only y read-back SHA-256, pero no se ha demostrado el principal app-only desde Wix Runtime.

No se conectó el writer predeterminado: hacerlo ahora podría etiquetar payloads de eventos reales como sintéticos. Antes debe existir un camino de prueba aislado que solo acepte fixtures explícitas `PRUEBA`, con Outbox Wix, Graph app-only y read-back verificados en Runtime.

## 6. Límites y estado

- No se modificaron colecciones Wix, datos transaccionales, secretos, permisos ni grupos.
- No se habilitaron escritores de negocio/fiscales, automatizaciones, jobs, pagos, notificaciones ni remisiones AEAT.
- No se desplegó ni publicó código.
- RELEASE permanece **NO-GO**.


## Revalidación Wix CMS conectada — 2026-12-22

Lecturas contra el sitio Draft `Marian Madrid Peluquería y Estética` (site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`):

- Get Data Collection: HTTP 200; `RawSourceOutbox`, `NATIVE`, revision `19`, 35 fields, updatedDate `2026-12-13T20:14:41.374Z`.
- CMS permissions: read/insert/update/remove = ADMIN.
- `serialized`: TEXT required, encrypted, immutable. `payload`: OBJECT required, unencrypted; current adapter stores a pointer/checksum only.
- Search Data Items (metadata-only projection, page size 1): HTTP 200, count 0, total 0. No serialized payloads were read and no CMS mutations occurred.
- No duplicate collection or schema migration is required. The adapter's memoryStore tests remain offline evidence only; Wix Runtime insert/read-back and duplicate-ID concurrency remain unverified.
- Code inspection on current main: public writer forces `synthetic-qa` and does not inject the Outbox adapter; core returns `RAW_OUTBOX_ATOMIC_ADAPTER_REQUIRED`. Domain producers already call the dispatcher. `data.js` has no RawSourceOutbox-specific hook exports; the relevant insert validation is in `dataAccessPolicy.js` and the DAL.
- Do not connect the default writer to business producers yet: its forced synthetic label does not prove that incoming payloads are synthetic. First provide a dedicated, authenticated QA fixture path, with no Graph transport, and verify insert/read-back in Wix Runtime.

No writes, collection changes, permissions, secrets, flows, or deployments were performed.

