# Estado corregido de la integración Capa 3 — Wix → SharePoint

**Fecha de corte:** 2026-12-08
**Repositorio:** `nachoortegazgz/marianmadridz`
**Rama de trabajo autorizada:** `feat/capa3-sharepoint-auto-sync`
**Estado:** código de transporte y salvaguardas verificados offline; consentimiento Graph, permiso específico de sitio, secretos Wix, Runtime y prueba E2E pendientes. La integración no está operativa ni acreditada.

> Esta es una copia corregida del adjunto de estado recibido. El original permanece intacto. Los nombres de colecciones, IDs, permisos y rutas aquí descritos sustituyen las referencias erróneas o no verificadas del adjunto. Este documento no acredita una conexión activa entre Wix y SharePoint.

## Aclaraciones y correcciones frente al adjunto

El repositorio actualizado en esta intervención es `nachoortegazgz/marianmadridz`, rama `feat/capa3-sharepoint-auto-sync`; el merge de la rama remota quedó publicado en el commit `66562e1297bcaa545b9b64df52e02efa05e5468a`. No se publicó ningún cambio en `main`. El `HEAD` remoto de `main` se observó como `d19e47a7313082f51a29b522287782d73720c47e` únicamente mediante lectura; no fue modificado.

La identidad `Admin Marian Madrid` y el tenant `marianmadrid` se hidrataron correctamente en Graph Explorer tras la recarga. Para el GET exacto a `/sites/marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba/permissions`, Modify Permissions mostró únicamente `Sites.FullControl.All` delegado, `Admin consent required: Yes`, estado `Consent`. Un único intento posterior a la recarga limpia falló con `Scope consent failed - interaction_in_progress`; el GET de solo lectura devolvió HTTP 403 `accessDenied` el 2026-12-08T00:09:19, request ID `9048b825-e572-4a33-99d4-3bfa5b039e62`. El consentimiento no está aplicado ni verificado. No se envió el POST ni existe una lectura GET exitosa de permisos del sitio.

**Actualización 2026-12-08 04:23 CET:** se consultó exclusivamente la clave no secreta `sessionStorage['msal.interaction.status']`; no había valor presente. La documentación MSAL de Microsoft recomienda esperar la interacción activa y probar una carga nueva o pestaña nueva. Se hizo una carga completa de Graph Explorer, se confirmó el tenant y la única fila `Sites.FullControl.All`, y se accionó el consentimiento una vez; reapareció `Scope consent failed - interaction_in_progress`. La apertura directa de pestaña nueva desde la consola fue bloqueada por el navegador. No hay evidencia de consentimiento nuevo ni de una petición POST. No se inspeccionaron tokens ni contenido de almacenamiento de credenciales. La recuperación por vía automatizada queda pendiente de un contexto realmente nuevo o un flujo administrativo alternativo cuya lista exacta de permisos pueda verificarse antes de aceptar.

**Configuración de sesión revisada 2026-12-08:** Wix y GitHub aparecen habilitados; Microsoft Learn está deshabilitado y no hay conector Microsoft/SharePoint habilitado. Este inventario no concede ni prueba permisos de Graph.

La aplicación runtime Wix mantiene el permiso de aplicación `Sites.Selected` con consentimiento administrativo. No se añadirá `Sites.FullControl.All` ni `Sites.ReadWrite.All` a esa aplicación. El grant específico `write` en el sitio objetivo sigue pendiente de comprobar y, si falta, conceder mediante el flujo administrativo autorizado. La autorización temporal para Graph Explorer es distinta de los permisos app-only de Wix.

No se ha creado un client secret ni se han escrito valores en Wix Secrets Manager. El adaptador solo comprueba la presencia de los secretos canónicos. No se ha cargado ni modificado ningún archivo en SharePoint. No hay evidencia de ejecución en Wix Runtime o de una prueba E2E.

## Recursos e IDs comprobados

| Recurso | Valor verificado |
|---|---|
| Tenant Microsoft Entra | `f1524d4e-8509-4e25-b280-dc69d338c1f5` |
| Site collection ID | `d79a8c74-095b-47b0-b8ff-cf7b7160474b` |
| Web ID | `bd23dc90-bba6-4657-a380-0db8d163f1ba` |
| Biblioteca/lista de SharePoint | `MarianMadrid_RegistroFiscal` |
| List ID | `e5041520-5d71-46fa-9553-cb2c74faaf01` |
| Drive ID | `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bqsrrxhtHH7QZ7ObcrM4F0S` |
| Aplicación Entra | `wix-marianmadrid-capa3-sync` |
| Client ID de la aplicación | `7f2fe5bf-b5b2-483a-bafd-d3479e11ffef` |
| Object ID de la aplicación | `a6180cde-379f-408b-9bd1-da4c1b38d9a8` |

El ID Graph compuesto del sitio se forma con `marianmadrid.sharepoint.com`, el site collection ID y el web ID anteriores. Los identificadores no son credenciales. No se incluyen valores secretos.

## Configuración SharePoint conocida

La columna `TipoDocumento` es de tipo `Choice` y `FillInChoice=false`. Las opciones permitidas verificadas son `F1`, `F2`, `R1`, `Albaran`, `CierreZ`, `Paquete`, `Laboral`, `Inventario` y `Otro`. `ACCOUNTING_QUARTERLY` no es un valor permitido para esa columna. No se debe usar `EstadoEnvioAEAT` para clasificar el paquete interno. Antes de escribir metadatos se debe leer el esquema completo de columnas y sus tipos; todavía no se ha programado ni ejecutado un PATCH de metadatos.

Para la prueba aislada, la ruta permitida por el código es `_QA_SINTETICO` dentro de la biblioteca real `MarianMadrid_RegistroFiscal`. No se emplearán rutas alternativas del adjunto, ni archivos existentes como sustitutos de una prueba nueva.

## Código y pruebas publicados

El transporte en `src/backend/exports/sharePointGraph.js` obtiene credenciales mediante Wix Secrets Manager, comprueba que el drive corresponde al sitio esperado, crea archivos sin sobrescritura y verifica por descarga/read-back el SHA-256 del contenido. El resultado verificado se registra en `RegistroIntegracion`, colección de outbox append-only.

La clasificación de exportación usa el marcador canónico `hasPruebaMarker`. Es fail-closed: si una fila carece del marcador, la preparación falla con `C3_EXPORT_RECORD_CLASSIFICATION_INCOMPLETE`. El transporte solo permite `_QA_SINTETICO`; se retiró la ruta productiva de este flujo. El barrido del outbox procesa páginas de más antiguo a más reciente y mantiene la lógica de reintentos remotos.

El merge `66562e1` se validó offline con 62 pruebas focalizadas PASS (TPV/C3, transporte Graph y outbox), `node --check` de los módulos de transporte y `git diff --check`. La invocación directa sin el loader de pruebas del proyecto falló por alias de importación y no se contó como validación; la repetición con `src/backend/tests/loader.mjs` pasó.

Los nombres canónicos esperados por Wix Secrets Manager son `MM_GRAPH_TENANT_ID`, `MM_GRAPH_CLIENT_ID`, `MM_GRAPH_CLIENT_SECRET`, `MM_GRAPH_SITE_ID` y `MM_GRAPH_DRIVE_ID`. Solo los nombres están documentados; ninguno de sus valores se ha configurado ni expuesto en el repositorio.

## Pendientes para acreditar una conexión real

1. Resolver el consentimiento delegado temporal de Graph Explorer para el único scope requerido `Sites.FullControl.All` (consentimiento administrativo). El flujo actual está bloqueado con `interaction_in_progress`; no considerar el permiso concedido ni repetir el mismo intento desde esta sesión. Solo cuando el consentimiento sea verificable, ejecutar GET de `/permissions`; después conceder únicamente `write` a la app indicada en el site indicado y verificar identidad/rol con otro GET. Retirar el permiso temporal amplio si es revocable sin afectar a Wix.
2. Leer mediante GET todos los campos y tipos reales de la biblioteca antes de implementar el mapeo de metadatos; después realizar PATCH y read-back únicamente con valores permitidos.
3. Crear y custodiar el client secret y configurar los cinco secretos `MM_GRAPH_*` directamente por canales seguros, sin que sus valores aparezcan en código, CMS, logs, adjuntos o Git.
4. Verificar qué parte del flujo puede ejecutarse en Wix Runtime autenticado y documentar el resultado sin equipararlo a los tests offline.
5. Ejecutar una única prueba sintética no sobrescribible en `_QA_SINTETICO`; confirmar existencia, metadatos por read-back y SHA-256 de descarga coincidente. Solo esa evidencia cerrará el E2E Wix→Graph→SharePoint.

Hasta completar esas comprobaciones, el estado es **NO-GO para declarar la conexión operativa**. La integración es una implementación en rama con pruebas offline verdes, no una conexión runtime acreditada.

## Referencias técnicas

- [Microsoft Graph: crear permisos de sitio](https://learn.microsoft.com/en-us/graph/api/site-post-permissions?view=graph-rest-1.0)
- [Microsoft Graph: permisos seleccionados](https://learn.microsoft.com/en-us/graph/permissions-selected-overview)
- [Microsoft Graph: actualizar campos de una lista](https://learn.microsoft.com/en-us/graph/api/listitem-update?view=graph-rest-1.0)
- [Microsoft Learn: errores `interaction_in_progress` de MSAL](https://learn.microsoft.com/entra/identity-platform/msal-error-handling-js)
- [Dossier técnico Capa 3](../architecture/CAPA3-REGISTRO-EXTERNO-DOSSIER.md)
- [Directrices de proyecto](../PROJECT-DIRECTIVES.md) y [política de QA](../QA-TESTING-POLICY.md)
