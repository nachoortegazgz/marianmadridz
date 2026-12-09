# Informe de verificación del hito AEAT y Capa 3 — 2026-12-09

**Corte:** 2026-12-09 01:xx Europe/Madrid  
**Rama AEAT:** `fix/aeat-xml-generation-20261208`  
**PR:** [#1051 — fix(aeat): align event audit counter tags with official XSD](https://github.com/nachoortegazgz/marianmadridz/pull/1051)  
**Commit verificado:** `fa3824c7f4f3d62b1d7ac3a6a077aa1eec941a23`

## 1. Resultado ejecutivo

- **Capa 3 / permisos Graph:** configuración de permisos confirmada. La aplicación Wix tiene `Sites.Selected` como permiso Application y un único grant `write` en la site collection `MarianMadridCumplimiento`.
- **AEAT / CI:** las pruebas contractuales, la validación del bundle XSD/WSDL y los fixtures sintéticos pasan en CI.
- **Integración efectiva:** todavía no demostrada desde Wix Runtime. No se ha obtenido token app-only desde Wix ni se ha hecho upload/read-back a SharePoint.
- **Fiscal / producción:** NO-GO. No hay firma real, certificado productivo, envío a AEAT ni aceptación fiscal externa.
- **Integración de código:** PR #1051 permanece en borrador porque la rama está divergida respecto a `main` (114 commits ahead, 93 behind al último compare). No fusionar hasta re-integrar sobre el HEAD actual de `main` y repetir CI.

## 2. Evidencia Entra ID / Microsoft Graph

Aplicación:
- Nombre: `wix-marianmadrid-capa3-sync`
- Client ID: `7f2fe5bf-b5b2-483a-bafd-d3479e11ffef`
- Tenant: `marianmadrid.es`

Consulta de asignaciones de rol de aplicación:
`GET /servicePrincipals(appId='7f2fe5bf-b5b2-483a-bafd-d3479e11ffef')/appRoleAssignments`

Resultado HTTP 200: una asignación a Microsoft Graph con `appRoleId=883ea226-0bf2-4a8f-9f9d-92c9162a727d`. La referencia oficial de Microsoft identifica este GUID como `Sites.Selected` (Application). No se añadieron permisos amplios a la aplicación Wix.

Sitio SharePoint:
- URL: https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento
- Site ID: `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`

Consulta de permisos del sitio:
`GET /sites/{siteId}/permissions`

Resultado HTTP 200: se encontró y volvió a verificar un único grant para la aplicación Wix:
- Grant ID: `aTowaS50fG1zLnNwLmV4dHw3ZjJmZTViZi1iNWIyLTQ4M2EtYmFmZC1kMzQ3OWUxMWZmZUBmMTUyNGQ0ZS04NTA5LTRlMjUtYjI4MC1kYzY5ZDMzOGMxZjU`
- Application ID: `7f2fe5bf-b5b2-483a-bafd-d3479e11ffef`
- Role: `write` únicamente.

El grant ya existía: no se creó duplicado ni se cambió ningún permiso de sitio. No se concedió `Sites.ReadWrite.All` ni `Sites.FullControl.All` a la aplicación Wix. Tampoco se añadió un permiso temporal `Sites.FullControl.All` a Graph Explorer.

Fuentes oficiales:
- [Microsoft Graph permissions reference](https://learn.microsoft.com/en-us/graph/permissions-reference) — identifica el GUID de `Sites.Selected`.
- [Selected permissions overview](https://learn.microsoft.com/en-us/graph/permissions-selected-overview) — exige consentimiento del scope y asignación explícita de rol al sitio.

## 3. Evidencia CI AEAT

Commit: `fa3824c7f4f3d62b1d7ac3a6a077aa1eec941a23`.

- [AEAT XML generation and XSD integration — run 48199308005](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48199308005): SUCCESS.
  - 135 suites, 1.174 tests pass, 0 fail.
  - Seis XSD AEAT compilados offline.
  - Bundle XSD/WSDL verificado; digest `56D33F23B948216D3158ACC29F495EBE498747D9FAA4DC658E421EF0FDF40512`.
  - Fixtures sintéticos de alta, anulación y remisión aceptados por los XSD oficiales.
  - Resolución de red bloqueada; DTD y entidades desactivados.
- [Backend offline quality gates — run 48199308111](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48199308111): SUCCESS.
  - 135 suites, 1.174 tests pass, 0 fail.
  - Layer 1, Layer 2, suite completa, verificadores SDK y ESLint completados.
- [Secret scanning — run 48199307979](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48199307979): SUCCESS.

El fallo anterior `AEAT-OUTBOX-08` se debía a que el constructor interno de eventos de Outbox exigía `sourceMovementId` incluso para un `RegistroEvento` de sistema. Se cambió el identificador de origen del sobre Outbox a `sourceItemId` genérico; el campo `sourceMovementId` sigue opcional dentro del payload y no se inventa un movimiento. La suite completa y la validación XSD pasaron después del cambio.

Nota: los pasos de auditoría npm aparecen omitidos en el job de backend; el resultado SUCCESS no equivale a una auditoría de dependencias completa ni a una certificación AEAT.

## 4. Estado Wix / ejecución efectiva

Consulta de contexto Wix del 2026-12-09:
- Sitio `188bed94-177c-4bc9-a9f0-35080d874f3e`, Velo habilitado, estado **Draft**.
- La presencia de los cinco nombres de secretos Graph fue verificada anteriormente, pero no se leyeron sus valores ni se probó que coincidan con el secreto activo de Entra.

Pendiente de evidencia Runtime:
1. Comprobar adquisición de token client-credentials desde Wix Backend usando Secrets Manager, sin revelar valores.
2. Verificar identidad y acceso al drive `MarianMadrid_RegistroFiscal`.
3. Ejecutar una entrega exclusivamente sintética en `_QA_SINTETICO/`, con creación sin sobrescritura.
4. Releer bytes y comparar SHA-256; registrar `C3_PACKAGE_VERIFIED` en Wix `RegistroIntegracion`.
5. Mantener las operaciones comerciales desacopladas de fallos Graph/SharePoint.

No desplegar, publicar, activar cron ni exportar datos reales como consecuencia de este informe.

## 5. Próximo plan de trabajo

1. Reintegrar la rama AEAT sobre el HEAD actual de `main` sin mezclar a ciegas los 93 commits divergentes.
2. Repetir los gates CI y revisión del diff consolidado; mantener PR #1051 en borrador hasta entonces.
3. Ejecutar prueba app-only Wix → SharePoint con datos sintéticos, read-back y checksum.
4. Completar los elementos AEAT que siguen pendientes: catálogo completo de validaciones y mapping, validación de respuesta, QR gráfico/impresión, firma real XAdES con certificado y política aprobados, y pruebas externas de transporte en entorno de pruebas.
5. Obtener confirmación de gestoría sobre NIF, razón social, modalidad fiscal y aplicabilidad normativa antes de habilitar producción.

**Conclusión:** el hito de permisos Capa 3 queda verificado; el hito de CI técnico AEAT queda superado en esta rama. La integración completa AEAT/Capa 3 y su puesta en producción siguen pendientes de re-integración, ejecución Wix Runtime y validación fiscal externa.
