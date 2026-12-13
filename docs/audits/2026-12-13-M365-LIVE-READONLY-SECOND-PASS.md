# Revalidación operativa M365 / SharePoint — 2026-12-13 (segunda pasada)

## Alcance y método

Inspección GET-only desde las conexiones delegadas disponibles en esta sesión. Se resolvió el sitio canónico, se enumeraron las bibliotecas, se leyó la raíz de la biblioteca fiscal y se revisó el catálogo de herramientas disponibles. No se realizaron escrituras en SharePoint, Power Automate, Entra ID ni Wix.

## Identidad y sitio

- Perfil SharePoint efectivo: `marian@marianmadrid.onmicrosoft.com`.
- Sitio canónico resuelto: `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`.
- Site ID: `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`.
- Bibliotecas devueltas por Graph: `Documentos` y `MarianMadrid_RegistroFiscal`.
- Drive ID de `MarianMadrid_RegistroFiscal`: `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.

La ruta `/sites/marianmadrid` resuelve a un sitio distinto (nombre `marianmadrid`, biblioteca `Documents`) y no debe utilizarse para el archivo de cumplimiento. La ruta canónica es `/sites/MarianMadridCumplimiento`.

## Estructura física observada

La lectura de la raíz de `MarianMadrid_RegistroFiscal` devolvió seis carpetas:

- `01_Facturacion_Emitida`
- `02_Facturacion_Recibida_Proveedores`
- `03_Cierres_Z_Diarios`
- `04_Libros_Registro_AEAT`
- `06_Inventario_y_Stock`
- `08_Auditoria_y_Trazabilidad`

No se observaron en la raíz una zona raw dedicada, una zona de derivados separada, `_QA_SINTETICO`, ni una lista técnica de entregas/idempotencia. La enumeración de listas del sitio devolvió las dos bibliotecas y la lista de sistema oculta `wte`; no se observó una lista técnica personalizada. Esta lectura no sustituye una inspección de columnas/ACL con identidad administrativa.

## Power Automate

El propietario confirmó previamente que las conexiones Power Automate Management, Power Platform para administradores V2 y SharePoint están creadas y autenticadas en la interfaz de Microsoft. Esta segunda pasada no contradice esa confirmación.

El catálogo de herramientas invocables disponible en esta sesión no contiene acciones de administración Power Automate / Power Platform para:
- enumerar flujos del entorno;
- obtener definiciones de flujos;
- inspeccionar soluciones y connection references;
- revisar propietarios, permisos de ejecución e historial;
- crear o modificar flujos.

Por tanto, el inventario actual del entorno `marianmadrid (default)` sigue sin evidencia en vivo desde esta sesión. No se afirma que el entorno esté vacío ni que PA-01..PA-05 estén creados. La solución `MM_RawSource_Integration` y los flujos siguen clasificados como diseño pendiente de verificación/implementación.

## Decisiones de seguridad mantenidas

- No crear carpetas QA dentro de la biblioteca fiscal real: aún no se ha identificado y autorizado una ubicación Dev/QA aislada con ACL efectiva.
- No mover, renombrar, borrar ni modificar históricos.
- No crear listas/columnas técnicas hasta aprobar biblioteca/lista, esquema, propietario y permisos.
- No modificar ACL, grant `Sites.Selected`, secretos, conexiones ni configuración de Wix.
- No activar triggers HTTP, recurrencias, gateway, writers, outbox ni entregas sintéticas.
- Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true`; producción **NO-GO**.

## Próximas acciones administrativas necesarias

1. Desde el entorno Power Automate `marianmadrid (default)`, usar las conexiones administrativas ya autenticadas para ejecutar `List Flows as Admin (V2)` y `Get Flow as Admin`; no crear conexiones duplicadas.
2. Exportar inventario/definiciones sin secretos y comprobar solución, trigger, acciones, connection references, owners, run-only users, estado e historial.
3. Identificar un destino Dev/QA aislado y validar ACL efectiva para gestoría, administrador, cuenta de integración y aplicación.
4. Aprobar lista técnica `EventKey` única/indexada, metadatos, retención, versionado y protección de originales.
5. Solo después construir PA-01/PA-03/PA-04 en QA, inicialmente deshabilitados, y ejecutar pruebas sintéticas con create-only, lectura posterior y SHA-256.

## Resultado

- Sitio y biblioteca canónicos: **PASS (lectura delegada)**.
- Raíz de biblioteca y listas visibles: **PASS (lectura delegada)**.
- Separación física raw/derivados y QA: **NO CONFIGURADA / NO OBSERVADA**.
- ACL efectiva y grant app-only Wix: **NO VERIFICADOS**.
- Inventario y configuración Power Automate: **BLOQUEADO por ausencia de acciones administrativas invocables en esta sesión**.
- Escrituras y E2E: **NO EJECUTADOS**.
- Liberación M365: **NO-GO**.
