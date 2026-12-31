# Plan operativo Wix → SharePoint — sincronización incremental

**Versión:** 1.0.0 · **Corte:** 2026-12-31  
**Estado:** especificación operativa documentada; aceptación Runtime externa pendiente.  
**SSOT:** Wix · **Destino único:** SharePoint / `MarianMadridCumplimiento` / `MarianMadrid_RegistroFiscal`.

> Este plan fija el comportamiento esperado y documenta los valores existentes en código. No habilita por sí mismo permisos, secretos, publicación Wix ni una exportación. La matriz de campos es un inventario de mapeo, no una allowlist universal: el writer aplica sus proyecciones y gates propios.

## 1. Arquitectura y autoridad

`Wix Apps / Wix CMS → syncSharePointRegistryJob → runSharePointSync → proyecciones allowlisted → Microsoft Graph v1.0 → MarianMadrid_RegistroFiscal`

- Wix conserva la autoridad de cada hecho. Una copia externa nunca confirma, revierte ni modifica una operación Wix.
- Un único escritor de archivos: backend Wix + Microsoft Graph app-only.
- SharePoint es custodia documental derivada, no sistema transaccional, libro fiscal legal ni mecanismo de write-back.
- Power Automate queda limitado a alertas y conciliación auxiliar de evidencias ya producidas. No lee CMS para extraer, no escribe archivos fuente, no actualiza Wix, no reintenta el writer.
- No reconstruir `RawSourceOutbox`, flujos PA-01..PA-05 retirados, carpetas QA, bibliotecas paralelas ni un segundo writer.

## 2. Destino canónico

- Host: `marianmadrid.sharepoint.com`.
- Sitio: `/sites/MarianMadridCumplimiento`, ID Graph `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`.
- Biblioteca: `MarianMadrid_RegistroFiscal`, Drive ID `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.
- La biblioteca `Documentos` no es destino del writer.
- El resolver calcula rutas con `occurredAt` y `Europe/Madrid`; el writer resuelve carpetas ya existentes y falla cerrado si falta la ruta. No aprovisionar carpetas desde Power Automate.

### Rutas de dominio implementadas

| Dominio | Raíz relativa |
|---|---|
| bookings | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas` |
| orders | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos` |
| payments | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/03_Pagos_Transacciones` |
| refunds | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/06_Devoluciones_Reembolsos` |
| tpv | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/04_TPV` |
| cash | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/05_Caja_Movimientos` |
| closures | `03_Cierres_Z_Diarios` |
| invoices | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/07_Facturas` |
| inventory | `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente` |
| labor | `07_Laboral_RD8_2019/Registros_Horarios_Mensuales` |
| documents | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos` |
| executionTraces | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/Ejecuciones` |

Cada ruta se particiona por `AAAA/MM`, derivado de la fecha del hecho. Laboral usa `07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM`.

## 3. Fuentes, dominios y gates

| Dominio | Fuente de autoridad | Estado de ejecución |
|---|---|---|
| bookings | Wix Bookings Reader V2 | incluido por defecto |
| orders | Wix eCommerce Orders | incluido por defecto |
| payments | Wix Order Transactions | incluido por defecto; no equivale a pedido |
| refunds | Wix Order Transactions | incluido por defecto; enlazar al pedido |
| tpv | CMS `TransaccionesTPV` | incluido por defecto sujeto a proyección |
| cash | CMS `MovimientosCaja` | incluido por defecto sujeto a proyección |
| inventory | Wix Stores Inventory Items V3 | incluido por defecto; snapshot, no movimiento |
| invoices | Wix Invoices V1 (pendiente de inspección de esquema/API y aprobación) | soportado como dominio, **excluido de DEFAULT_DOMAINS**; el origen heredado `LibroAsientosContablesDetalle` es una proyección contable interna y no puede alimentar la carpeta de facturas |
| closures | `MovimientosCaja` | soportado pero fuera de dominios por defecto |
| labor | `RegistrosHorariosStaff` | soportado, no predeterminado; requiere revisión legal/ACL |
| executionTraces | `TrazabilidadEjecuciones` | gate independiente `EXECUTION_TRACES_SYNC_ENABLED=false` |
| documents | origen documental aprobado | resolver soporta ruta; no asumir que es un dominio programado |

`CitasF2` no sustituye Bookings API V2. `CajaActual` es proyección, no movimiento. `HistoricoCierresZ` no se debe tratar como fuente canónica sin reconciliación. `AeatFiscalLedger`/`AeatFiscalOutbox` no prueban presentación AEAT. Datos personales, campos restringidos, secretos, payloads fiscales sensibles y objetos no aprobados no se deben exportar por inferencia. Si la proyección devuelve `RESTRICTED_FIELDS_OMITTED_PENDING_APPROVAL`, el proceso se detiene para ese registro y no avanza su cursor.

## 4. Formato y versionado del archivo

**Formato actual:** un archivo JSON UTF-8 por registro y revisión, extensión `.json`; no CSV/Excel como transporte fuente.

Convención de nombre implementada: `<sourceIdentity>__<recordRef>__v<revision>.json` (componentes saneados y acotados; máximo 120 caracteres). Cada artefacto contiene, según dominio, `sourceDomain`, `occurredAt` ISO-8601 con offset, `timeZone=Europe/Madrid`, `sourceReference` (plataforma, tipo, colección/API, revisión y referencia estable), metadatos de origen, `payload` minimizado y `privacyReview`. Pagos y devoluciones incluyen referencia opaca correlacionada al pedido, no datos de contacto.

- Serialización del contenido en JSON; checksum SHA-256 calculado antes de transportar.
- Graph crea el archivo sin sobrescribir una revisión existente; un duplicado se trata idempotentemente.
- El writer lee de vuelta el contenido desde Graph y compara el SHA-256; solo considera verificada la entrega si el checksum devuelto es válido.
- Correcciones/cambios generan una revisión/archivo nuevo, no una edición destructiva de la evidencia previa.
- CSV de la matriz maestra sirve para gobernanza del mapping; Excel será derivado reproducible y nunca SSOT ni ledger.
- Los objetos/arrays solo se permiten en payload si la proyección los autoriza explícitamente; no copiar documentos o estructuras completas por defecto.

## 5. Frecuencia y parámetros de ejecución

Valores leídos del repositorio en `main` al corte:

| Parámetro | Valor configurado | Decisión operativa |
|---|---:|---|
| Cron `syncSharePointRegistryJob` | `9 * * * *` | cada hora, minuto 09, zona `Europe/Madrid` |
| Límite de lote/página | 25 | conservar; limitar consumo y duración |
| Presupuesto de ejecución | 120.000 ms | cortar con checkpoint seguro al agotar |
| Ventana de solape | 900.000 ms | releer 15 min para absorber retrasos/empates |
| Safety lag | 60.000 ms | no consultar el último minuto potencialmente inestable |
| TTL de lock | 240.000 ms | mutex 4 min |
| Concurrencia cron | `Forbid` | no solapar ejecuciones |
| Timeout de job | 300 s | techo de ejecución |
| Política de reintento del job | 3 reintentos, inicial 60 s, multiplicador 2 | aplica al job conforme al runtime Wix |
| Reintento Graph | máximo 4 intentos, base 500 ms, máximo 8.000 ms | solo errores transitorios; outcome incierto se reconcilia, no se duplica a ciegas |

**SLA objetivo:** desfase normal máximo aproximado 1 h 15 min (cadencia horaria + cola/reintento). No es garantía contractual; medir en Runtime. No ejecutar sync de alta frecuencia ni habilitar PA como writer. Los datos de fichaje y trazas mantienen sus gates independientes.

## 6. Idempotencia, cursores y recuperación

- Cursores por dominio/flujo, con escritura compare-and-swap (CAS); un conflicto CAS detiene el avance.
- Ventana incremental con solape, orden temporal y desempate estable por ID donde la API lo permite.
- Lote limitado; checkpoints tras páginas/registros completados.
- Lock distribuido en `ControlOperativo`; concurrencia `Forbid`.
- Archivos create-only y nombre versionado: reejecución segura ante respuesta incierta; no asumir que un timeout significa que el archivo no existe.
- Si Graph devuelve resultado incierto, revalidar el destino exacto por ID/nombre/checksum antes de reintentar.
- Si falta carpeta, mapping, fuente, ID, timestamp o permiso: fail closed, alerta operativa y cursor sin avanzar más allá del último registro confirmado.
- Alertas con dominio, traceId y código técnico; nunca incluir payload/PII/secretos.

## 7. Pruebas y aceptación

### Pruebas ya verificadas en esta intervención

- GitHub PR #2313 fusionada; CI de documentación y Backend offline quality gates completados con SUCCESS.
- Microsoft Graph: resolución del sitio y enumeración de bibliotecas devuelve sitio canónico y dos bibliotecas; se confirma que `MarianMadrid_RegistroFiscal` es el drive destino y `Documentos` es otro drive.
- No se pudo enumerar contenido del drive con el conector en esta sesión: Graph devolvió `ObjectHandle is Invalid` (400). No se interpreta como ausencia de carpetas ni como fallo de permisos.

### Pruebas previas documentadas (alcance limitado)

- `docs/audits/2026-12-31-sharepoint-delegated-annotation-readback.md`: canario sintético manual delegado con read-back y SHA-256 coincidente. No es writer app-only Wix.
- Las auditorías de Capa 3 aportan atestaciones de operador para preflight app-only; no equivalen a ejecución independiente de este agente.

### Corrección P0 aplicada en código — 2026-12-31

El runner heredado incluía `invoices` en `DEFAULT_DOMAINS` aunque `DOMAIN_SOURCES.invoices` apuntaba a `LibroAsientosContablesDetalle`, una proyección contable interna, no a Wix Invoices V1. Se ha retirado `invoices` de la ejecución programada por defecto. El dominio continúa soportado para ejecución explícita, pero no debe seleccionarse hasta completar el esquema nativo V1, mapping, privacidad y aprobación fiscal. Se añade contrato CI para impedir que vuelva a la lista predeterminada. No se ha reintroducido `SHAREPOINT_SYNC_CONFIG.ENABLED` ni un interruptor global.

### Gates pendientes antes de aceptación productiva

1. Confirmar despliegue actual del sitio Wix y sincronización Git → Wix (el contexto Wix más reciente devuelve estado Draft).
2. Ejecutar `runSharePointAppOnlyPreflight` en Wix Runtime y acreditar identidad/app, grant `Sites.Selected` write y destino canónico.
3. Ejecutar dry-run sin writes y revisar recuentos, rutas, proyecciones, campos omitidos y cursores.
4. Ejecutar canario sintético estrictamente aislado; upload create-only → read-back Graph → SHA-256 coincidente → limpieza controlada del canario.
5. Probar idempotencia, timeout incierto, 429/5xx, retry, CAS conflict, missing folder, privacidad bloqueada y no-advance cursor.
6. Conciliar IDs, revisiones, timestamps y checksums entre origen Wix y destino Graph; archivar evidencia de aceptación.
7. Aprobar finalidad, base jurídica, retención y ACL por dominio; laboral y fiscal siguen segregados.
8. No habilitar producción hasta que QA y responsable de negocio/gestoría firmen el resultado.

## 8. Decisión de despliegue

El código contiene un cron horario y `runSharePointSync` ya no tiene el antiguo gate global `SHAREPOINT_SYNC_CONFIG.ENABLED`. Por ello, **no asumir que el writer está apagado por un interruptor global**: la ejecución depende de que el sitio tenga desplegada esa revisión, de los secretos Graph, permisos, proyecciones, gates por dominio y rutas físicas. El sitio Wix figura Draft en la lectura de cuenta; el despliegue/cron Runtime de esta revisión no está probado aquí.

En este cierre no se publican cambios Wix, no se modifica ACL/Entra, no se ejecuta `runSharePointSync`, no se cargan documentos reales, no se crean carpetas y no se activan flujos Power Automate. La lista predeterminada se ha endurecido para no exportar la proyección contable bajo el dominio de facturas. La verificación de sitio/drive es read-only. **Release externo: NO-GO hasta completar los gates anteriores.**

## 9. Fuentes de implementación

- `src/backend/exports/sharePointSync.js`
- `src/backend/exports/sharePointGraph.js`
- `src/backend/exports/sharePointGraphRetry.js`
- `src/backend/exports/rawSharePointRouting.js`
- `src/backend/exports/sharePointSourceProjection.js`
- `src/backend/exports/sharePointNativeSourceProjection.js`
- `src/backend/executionTracesConfig.js`
- `src/backend/jobs.config`
- `docs/architecture/WIX-SHAREPOINT-MASTER-FIELD-MATRIX-2026-12-31.csv`
- `docs/architecture/WIX-SHAREPOINT-MASTER-FIELD-MATRIX-2026-12-31.md`
