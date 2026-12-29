> **SNAPSHOT HISTÓRICO — main@7943a05 (2026-12-29):** esta auditoría describe el código y tenant en aquel SHA. Sus afirmaciones de writer default-off y rechazo a retirar el gate quedaron supersedidas por la instrucción posterior del propietario y PR #2223. El cron actual está programado y puede escribir si se publica; esta auditoría no acredita Runtime, Graph, ACL ni read-back. Prevalecen [STATE-NOW](../STATE-NOW.md), [Integraciones — alcance y vigencia](../integraciones/README.md) y [auditoría de retirada del gate](2026-12-29-sharepoint-global-gate-removal.md).

# Verificación de capa externa Wix → SharePoint — 2026-12-29

## Estado ejecutivo

- `main` verificado en `7943a058b0427041620b0690d825c666e03d8e1e`.
- El writer SharePoint permanece deshabilitado por `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; el job horario declarado es no-op bajo ese gate. No se ejecutó el cron ni se hicieron uploads.
- La propietaria cerró la PR #2190 y rechazó expresamente retirar el gate global o añadir `HistoricoCierresZ` al sync por defecto. Esa decisión prevalece: la fuente de cierres Z aprobada sigue siendo `MovimientosCaja`.
- PR #2146 y PR #2185 están integradas. La sanitización de cierres Z y el aislamiento de privacidad laboral permanecen en `main`.
- Checks post-merge del SHA actual: Documentation quality SUCCESS (`52471901542`) y Backend offline quality gates SUCCESS (`52471901543`). Wix platform guards SUCCESS en el SHA de código padre `70fe0d735d1fdcd938df27f3b98d7be9ffdf2ba7` (`52471013947`); el commit `7943a058` fue documental. Los workflows son CI offline/estáticos; no acreditan Runtime Wix ni Graph app-only.

## Wix — comprobación de solo lectura

Sitio publicado y Velo habilitado; la API Wix Data respondió HTTP 200 al consultar metadatos de colecciones. Se inspeccionaron esquemas, no elementos ni registros de negocio.

Las cinco colecciones SSOT cotejadas coinciden con `CMS_SOURCE_FIELDS`, excluidos los cuatro campos de sistema de Wix:

| Colección | Campos de negocio Wix | Campos mapeados | Campos autorizados |
| --- | ---: | ---: | ---: |
| `HistoricoCierresZ` | 63 | 63 | 27 |
| `LibroAsientosContablesDetalle` | 100 | 100 | 21 |
| `MovimientosCaja` | 114 | 114 | 24 |
| `RegistrosHorariosStaff` | 44 | 44 | 0 |
| `TransaccionesTPV` | 23 | 23 | 14 |

No hay campos de negocio live sin mapear ni campos del mapa que falten en Wix. Las allowlists no autorizan exportar automáticamente todos los campos de una colección: los campos restringidos con valor provocan cierre por privacidad.

### Fuentes y decisiones de exportación

- `TransaccionesTPV`, `MovimientosCaja` y `LibroAsientosContablesDetalle` mantienen sus dominios de sincronización y sus proyecciones allowlisted.
- Los cierres Z aprobados se identifican en `MovimientosCaja` con `movementType=TPV_TICKET_Z` y `payloadFiscal.logicalCollection=TPV_LOGICAL_TICKET_Z`. `payloadFiscal.logicalCollection` se usa solo como selector de consulta; el sobre `payloadFiscal` se elimina antes de la proyección. No se copia payload fiscal al artefacto externo.
- `HistoricoCierresZ` está cotejada a nivel de esquema, pero permanece fuera de los dominios por defecto. No añadir un dominio de exportación de resúmenes Z: duplicaría la fuente aprobada de `MovimientosCaja` y la allowlist actual incluye agregados tributarios que no están autorizados para esta ruta.
- `RegistrosHorariosStaff` tiene cero campos autorizados y permanece fuera del sync por defecto. Una solicitud explícita falla cerrada sin upload ni avance de cursor.
- Un fallo de privacidad en un dominio no debe permitir exportar el registro bloqueado ni avanzar su cursor. Se mantiene la separación de errores por dominio para no convertir una proyección no autorizada en un artefacto externo.

## SharePoint — destino y ACL

- Destino único de integración: sitio `MarianMadridCumplimiento`, biblioteca `MarianMadrid_RegistroFiscal`. La biblioteca heredada `Documentos` no es destino del writer.
- La raíz de la biblioteca canónica contiene las ocho raíces aprobadas: `01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `05_Paquetes_Gestoria_Trimestral`, `06_Inventario_y_Stock`, `07_Laboral_RD8_2019` y `08_Auditoria_y_Trazabilidad`.
- También existe una carpeta preexistente `2026/T4` fuera de esas ocho raíces; no se creó, movió ni eliminó.
- La lectura independiente de permisos en las ocho raíces confirma rol `read` para el invitado de Gestoría en 8/8. Esto verifica la ACL Graph configurada, no autenticación interactiva ni descarga real con la sesión invitada.
- El código del writer usa destino canónico, creación sin sobrescritura y read-back SHA-256. No se ha ejecutado un upload de prueba; tampoco se ha acreditado `Sites.Selected: write` desde el proceso Wix.

## Ejecución, gates y despliegue

- `syncSharePointRegistryJob` está declarado en `jobs.config` con ejecución horaria. `SHAREPOINT_SYNC_CONFIG.ENABLED=false` hace que el runner devuelva no-op antes de lock, query, upload o cursor.
- `EXECUTION_TRACES_SYNC_ENABLED=false` permanece como gate independiente para trazas.
- AEAT permanece en `TEST_EXTERNAL`; producción fiscal no aprobada; escrituras fiscales y fichaje deshabilitados.
- No se leyeron registros de negocio, no se escribieron elementos CMS, no se ejecutó el job, no se subieron archivos Graph y no se invocaron WebMethods escritores.
- No se ha probado desde Wix Runtime `runSharePointAppOnlyPreflight`, `runSharePointSyncDryRun`, permiso app-only, read-back SHA-256, CAS/cursor ni conciliación.

## Enlace de código con Wix

- El sitio está publicado y Velo está habilitado. El repositorio contiene el script `wix dev` y dependencias npm Wix, pero no se ha podido demostrar que GitHub Integration del sitio esté enlazada precisamente a `nachoortegazgz/marianmadridz`.
- El enlace inicial de Git Integration requiere autorización interactiva desde el panel Code del Wix Editor. La guía oficial documenta el flujo en [Set up Git Integration with Wix CLI](https://dev.wix.com/docs/develop-websites-sdk/code-your-site/developer-environments/ides/git-integration/set-up-git-integration-with-wix-cli). El flujo documentado crea un repositorio GitHub nuevo; no se ha iniciado para evitar duplicar el repositorio canónico.
- La publicación/preview posterior requiere Wix CLI. En este entorno no hay ejecutable `wix` instalado y Node es 22.16; la guía actual de Wix CLI requiere Node 24.22.1 o superior. No se ha autenticado una CLI ni se ha publicado/sincronizado código al sitio.
- Para completar el enlace sin duplicar repositorios, primero hay que confirmar desde Wix Editor si GitHub Integration ya muestra exactamente este repositorio. Después se podrá ejecutar Preview y la batería de aceptación Runtime; no publicar producción ni habilitar el writer sin la autorización correspondiente.

## Límites preservados

- Sin `RawSourceOutbox), sin nuevas colecciones, esquemas, carpetas QA o bibliotecas alternativas.
- Sin `09_Eventos_Operativos_Raw` ni `_QA_SINTETICO`.
- Power Automate no sustituye al writer Wix → Graph.
- No se ha exportado PII de clientes o empleados ni se han usado datos reales para QA.
