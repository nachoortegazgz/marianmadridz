# Estado corregido de la integración Capa 3 — Wix → SharePoint

**Fecha de corte:** 2026-12-09
**Repositorio:** `nachoortegazgz/marianmadridz`
**Rama de trabajo autorizada:** `feat/capa3-sharepoint-auto-sync`
**Estado:** código de transporte y salvaguardas verificados offline; grant `Sites.Selected` con rol `write` y drive de la biblioteca confirmados. Los cinco secretos requeridos están configurados y no vacíos en Wix, pero la autenticación OAuth, Runtime, metadatos y prueba E2E siguen pendientes. La integración no está operativa ni acreditada.

> Esta es una copia corregida del adjunto de estado recibido. El original permanece intacto. Los nombres de colecciones, IDs, permisos y rutas aquí descritos sustituyen las referencias erróneas o no verificadas del adjunto. Este documento no acredita una conexión activa entre Wix y SharePoint.

## Aclaraciones y correcciones frente al adjunto

El repositorio actualizado en esta intervención es `nachoortegazgz/marianmadridz`, rama `feat/capa3-sharepoint-auto-sync`; el merge de la rama remota quedó publicado en el commit `66562e1297bcaa545b9b64df52e02efa05e5468a`. No se publicó ningún cambio en `main`. El `HEAD` remoto de `main` se observó como `d19e47a7313082f51a29b522287782d73720c47e` únicamente mediante lectura; no fue modificado.

La identidad `Admin Marian Madrid` y el tenant `marianmadrid` se hidrataron correctamente en Graph Explorer tras la recarga. La lectura actual de permisos del sitio confirmó un grant de aplicación con rol `write` para `wix-marianmadrid-capa3-sync`, limitado al site collection objetivo. La app runtime conserva `Sites.Selected`; el permiso administrativo delegado `Sites.FullControl.All` se usó únicamente en Graph Explorer para la gestión de la concesión. Está pendiente verificar y retirar ese consentimiento delegado temporal si puede hacerse sin modificar permisos de la app Wix. El error histórico `interaction_in_progress` y el 403 del 2026-12-08 son evidencia anterior y han sido supersedidos para la comprobación del grant.

**Actualización 2026-12-08 04:23 CET:** se consultó exclusivamente la clave no secreta `sessionStorage['msal.interaction.status']`; no había valor presente. La documentación MSAL de Microsoft recomienda esperar la interacción activa y probar una carga nueva o pestaña nueva. Se hizo una carga completa de Graph Explorer, se confirmó el tenant y la única fila `Sites.FullControl.All`, y se accionó el consentimiento una vez; reapareció `Scope consent failed - interaction_in_progress`. La apertura directa de pestaña nueva desde la consola fue bloqueada por el navegador. No hay evidencia de consentimiento nuevo ni de una petición POST. No se inspeccionaron tokens ni contenido de almacenamiento de credenciales. La recuperación por vía automatizada queda pendiente de un contexto realmente nuevo o un flujo administrativo alternativo cuya lista exacta de permisos pueda verificarse antes de aceptar.

**Configuración de sesión revisada 2026-12-08:** Wix y GitHub aparecen habilitados; Microsoft Learn está deshabilitado y no hay conector Microsoft/SharePoint habilitado. Este inventario no concede ni prueba permisos de Graph.

La aplicación runtime Wix mantiene el permiso de aplicación `Sites.Selected` con consentimiento administrativo. El grant específico `write` se observó en la respuesta Graph para la app y el sitio indicados. No se añadirá `Sites.FullControl.All` ni `Sites.ReadWrite.All` a esa aplicación. El consentimiento delegado administrativo temporal es independiente; su revocación queda pendiente.

Graph Explorer devolvió HTTP 200 para el GET del drive de la lista y confirmó que RegistroFiscal usa un drive distinto de `Documentos`. La API de secretos Wix comparó internamente el `MM_GRAPH_DRIVE_ID` configurado con el ID del drive RegistroFiscal y confirmó igualdad, sin exponer ni cambiar el secreto. Un GET por la API de secretos Wix devolvió HTTP 200 y `nonEmpty=true` para los cinco nombres `MM_GRAPH_*`; no se devolvió ni registró ningún valor. Esto confirma presencia, no validez criptográfica del client secret. No hay evidencia de carga/alteración de archivos, escritura de metadatos, Wix Runtime o E2E.

## Recursos e IDs comprobados

| Recurso | Valor verificado |
|---|---|
| Tenant Microsoft Entra | `f1524d4e-8509-4e25-b280-dc69d338c1f5` |
| Site collection ID | `d79a8c74-095b-47b0-b8ff-cf7b7160474b` |
| Web ID | `bd23dc90-bba6-4657-a380-0db8d163f1ba` |
| Biblioteca/lista de SharePoint | `MarianMadrid_RegistroFiscal` |
| List ID | `e5041520-5d71-46fa-9553-cb2c74faaf01` |
| Drive ID | `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B` |
| Aplicación Entra | `wix-marianmadrid-capa3-sync` |
| Client ID de la aplicación | `7f2fe5bf-b5b2-483a-bafd-d3479e11ffef` |
| Object ID de la aplicación | `a6180cde-379f-408b-9bd1-da4c1b38d9a8` |

El ID Graph compuesto del sitio se forma con `marianmadrid.sharepoint.com`, el site collection ID y el web ID anteriores. Los identificadores no son credenciales. No se incluyen valores secretos.

## Configuración SharePoint conocida

La columna `TipoDocumento` es de tipo `Choice` y `FillInChoice=false`. Las opciones permitidas verificadas son `F1`, `F2`, `R1`, `Albaran`, `CierreZ`, `Paquete`, `Laboral`, `Inventario` y `Otro`. `ACCOUNTING_QUARTERLY` no es un valor permitido para esa columna. No se debe usar `EstadoEnvioAEAT` para clasificar el paquete interno. El GET `/columns` se leyó parcialmente. Además de `TipoDocumento`, se confirmaron `FechaOperacion` (dateOnly/indexada), `PreviousHash` (texto single-line hasta 64), `NIFEmisor` (texto), `PeriodoFiscal` (texto hasta 7), `BaseImponible` y `CuotaIVA` (Currency, locale `es-ES`). Quedan columnas personalizadas y opciones/propiedades completas por capturar. No se ha programado ni ejecutado PATCH; hasta cerrar el inventario y comparar con el contrato del payload no escribir metadatos.

Para la prueba aislada, la ruta permitida por el código es `_QA_SINTETICO` dentro de la biblioteca real `MarianMadrid_RegistroFiscal`. No se emplearán rutas alternativas del adjunto, ni archivos existentes como sustitutos de una prueba nueva.

## Código y pruebas publicados

El transporte en `src/backend/exports/sharePointGraph.js` obtiene credenciales mediante Wix Secrets Manager, comprueba que el drive corresponde al sitio esperado, crea archivos sin sobrescritura y verifica por descarga/read-back el SHA-256 del contenido. El resultado verificado se registra en `RegistroIntegracion`, colección de outbox append-only.

La clasificación de exportación usa el marcador canónico `hasPruebaMarker`. Es fail-closed: si una fila carece del marcador, la preparación falla con `C3_EXPORT_RECORD_CLASSIFICATION_INCOMPLETE`. El transporte solo permite `_QA_SINTETICO`; se retiró la ruta productiva de este flujo. El barrido del outbox procesa páginas de más antiguo a más reciente y mantiene la lógica de reintentos remotos.

El merge `66562e1` se validó offline con 62 pruebas focalizadas PASS (TPV/C3, transporte Graph y outbox), `node --check` de los módulos de transporte y `git diff --check`. La invocación directa sin el loader de pruebas del proyecto falló por alias de importación y no se contó como validación; la repetición con `src/backend/tests/loader.mjs` pasó.

Los nombres canónicos de Wix Secrets Manager son `MM_GRAPH_TENANT_ID`, `MM_GRAPH_CLIENT_ID`, `MM_GRAPH_CLIENT_SECRET`, `MM_GRAPH_SITE_ID` y `MM_GRAPH_DRIVE_ID`. El 2026-12-09, un GET de Wix confirmó HTTP 200 y valor no vacío para cada nombre. Ningún valor fue devuelto, registrado o guardado en el repositorio.

## Pendientes para acreditar una conexión real

1. Verificar si el consentimiento delegado temporal `Sites.FullControl.All` concedido a Graph Explorer puede revocarse en su service principal sin afectar a la app Wix. Mantener intactos `Sites.Selected` y el grant específico `write` ya verificado.
2. Completar el GET de todas las columnas, tipos, required/indexed/readOnly y todas las opciones de Choice; revisar el contrato del artefacto. Solo entonces implementar PATCH y read-back de metadatos con valores permitidos.
3. Validar que los valores configurados permiten adquirir un token OAuth de aplicación. Un intento desde `ExecuteWixAPI` terminó en `TOKEN_REQUEST_FAILED` sin código HTTP; el resultado no permite atribuir el fallo a las credenciales ni confirmarlas.
4. Verificar la llamada app-only desde Wix Runtime autenticado, preservando el scope y las rutas QA. `TOTAL_TOKEN` no se usó; el conector Wix disponible bastó para comprobar presencia de secretos.
5. Ejecutar una única prueba sintética no sobrescribible en `_QA_SINTETICO`; confirmar existencia, metadatos por read-back y SHA-256 de descarga coincidente. Solo esa evidencia cerrará el E2E Wix→Graph→SharePoint.

Hasta completar esas comprobaciones, el estado es **NO-GO para declarar la conexión operativa**. La integración es una implementación en rama con pruebas offline verdes, no una conexión runtime acreditada.

## Evidencia de esta continuación — 2026-12-09

- [Verificado en Graph Explorer] El grant devuelve rol `write` para la aplicación Wix en el sitio permitido.
- [Verificado en Graph Explorer] El drive obtenido desde la lista es el de `MarianMadrid_RegistroFiscal` y difiere de `Documentos`.
- [Verificado internamente por Wix Secrets API] `MM_GRAPH_DRIVE_ID` coincide con el drive de RegistroFiscal; no se mostró ni modificó su valor.
- [Verificado internamente por Wix Secrets API] Los cinco secretos `MM_GRAPH_*` responden HTTP 200 y tienen valor no vacío. Ningún valor secreto se devolvió ni registró.
- [Intento no concluyente] Dos pruebas seguras de token OAuth mediante `ExecuteWixAPI` devolvieron `TOKEN_REQUEST_FAILED` sin código HTTP. No confirman ni descartan la validez del secreto.
- [Navegador cloud] Graph Explorer abrió sin sesión Microsoft autenticada; no se ejecutaron nuevas peticiones Graph ni escrituras durante esta continuación.
- [GET de esquema ejecutado] Columnas de RegistroFiscal, respuesta 200. Lectura segmentada aún parcial; evidencia temporal: `/tmp/capa3-graph-columns-evidence.txt`.
- [No comprobado] Token app-only válido, llamada desde Wix Runtime, PATCH, carga, read-back remoto y E2E.

## Revalidación independiente de recursos — 2026-12-09 (sesión actual)

- [Verificado en vivo mediante Microsoft SharePoint connector] El sitio resuelve a `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`.
- [Verificado en vivo] `MarianMadrid_RegistroFiscal` tiene Drive ID `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.
- [Verificado en vivo] `Documentos` tiene otro Drive ID: `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bqsrrxhtHH7QZ7ObcrM4F0S`. No es destino de Capa 3.
- [Corrección documental] La tabla de recursos de esta página queda corregida: el identificador de RegistroFiscal es el que termina en `q8B`; el que termina en `M4F0S` corresponde a Documentos.
- [Verificado en vivo mediante Wix Secrets Manager inventory] Los cinco nombres `MM_GRAPH_*` aparecen en el inventario de secretos del sitio. La consulta devolvió solo nombres; no solicitó valores ni confirmó que el client secret permita OAuth.
- [Verificado en vivo] También aparece `TOTAL_TOKEN`. Su documentación en el repositorio lo define como API key Wix para dos comprobaciones de permisos Wix (`SITE_LIST.READ` y `SITE_SETTINGS.VIEW`); no es un secreto de Microsoft Graph ni sustituye las cinco credenciales `MM_GRAPH_*`. No se leyó su valor ni se utilizó.
- [Verificado en vivo mediante Wix GetSiteContext] El sitio `www.marianmadrid.es` es Wix Editor/Classic, Velo habilitado, estado `Draft`, zona `Europe/Madrid`, moneda EUR. El contexto muestra Bookings, Payments, Stores V3 e Invoices V1, entre otras aplicaciones.
- [No comprobado] Adquisición OAuth app-only desde Wix Runtime, acceso de la app a Graph, creación de carpeta QA, carga, read-back SHA-256, PATCH/read-back de metadatos y evento `C3_PACKAGE_VERIFIED`.
- [No comprobado] Sincronización del código de esta rama con el sitio Wix; no se ha desplegado ni publicado código.
- [Control Git] La rama de trabajo está 15 commits por delante y 434 por detrás de `main` (comparación GitHub consultada el 2026-12-09). No fusionar ni hacer fast-forward sin reconciliar primero los 434 commits de divergencia. No se encontró un workflow run asociado al HEAD actual de la rama.

## Referencias técnicas

- [Microsoft Graph: crear permisos de sitio](https://learn.microsoft.com/en-us/graph/api/site-post-permissions?view=graph-rest-1.0)
- [Microsoft Graph: permisos seleccionados](https://learn.microsoft.com/en-us/graph/permissions-selected-overview)
- [Microsoft Graph: actualizar campos de una lista](https://learn.microsoft.com/en-us/graph/api/listitem-update?view=graph-rest-1.0)
- [Microsoft Learn: errores `interaction_in_progress` de MSAL](https://learn.microsoft.com/entra/identity-platform/msal-error-handling-js)
- [Dossier técnico Capa 3](../architecture/CAPA3-REGISTRO-EXTERNO-DOSSIER.md)
- [Directrices de proyecto](../PROJECT-DIRECTIVES.md) y [política de QA](../QA-TESTING-POLICY.md)
