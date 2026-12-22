# Evidencia conectada — Graph App-Only y SharePoint QA residual

**Fecha de ejecución:** 2026-12-22 (UTC)  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Base Git verificada:** `main` = `4ad32446a75d799c99680885c74da1d3ff5e366d` (PR #1579, squash merge).  
**Alcance:** registro reproducible de validaciones conectadas Wix → Microsoft Graph y lectura SharePoint; no es certificación E2E ni autorización de escrituras.

## 1. Wix Runtime — MM GRAPH PREFLIGHT

El operador ejecutó `backend/exports/sharePointPreflight.web.js / runSharePointAppOnlyPreflight` y aportó la salida completa del 2026-12-22 12:11:09.988Z. Evidencia recibida en conversación; no se invocó el WebMethod desde MCP.

| Control | Resultado observado |
|---|---|
| Resultado general | `status=OK`, `error=null`, `errorCode=null` |
| Secret provider | `wix-secrets-backend.v2`; cinco secretos presentes; no se copiaron valores |
| Biblioteca objetivo | `MarianMadrid_RegistroFiscal`; `canonicalMatch=true` |
| OAuth | `authenticated=true`, token Bearer |
| Claims JWT | `claimsAvailable=true`; `roles=[Sites.Selected]`; `scopes=[]` |
| Audiencia | `https://graph.microsoft.com` |
| App ID | `7f2fe5bf-b5b2-483a-bafd-d3479e11ffef` |
| `azp` | `null`; no bloqueante para esta validación, dado que `appid` identifica la aplicación y `aud` Graph |
| Graph root | `attempted=true`, HTTP 200, `accessible=true`, `itemIdPresent=true` |
| Enumeración del drive | `attempted=true`, HTTP 200, `driveFound=true`, `diagnosticCode=null` |
| Ruta de acceso | `GET /drives/{driveId}/root` |
| Escrituras | `writesPerformed=0` |
| Trace | `log-mxynxh0p-dc75c47f-8217-4695-93c5-285ca17bff5c` |

**Dictamen:** PASS para autenticación App-Only, claims mínimos `Sites.Selected` y lectura Graph de raíz + descubrimiento de drive en esa ejecución. No demuestra carga de ficheros, escritura, read-back, hash, permisos delegados de usuarios ni E2E de negocio.

## 2. SharePoint — inventario conectado de biblioteca canónica

Conector Microsoft SharePoint, identidad delegada `marian@marianmadrid.onmicrosoft.com` (link Primary). Operaciones realizadas exclusivamente de lectura:

- `get_site`: `marianmadrid.sharepoint.com/sites/MarianMadrid` resolvió el sitio `marianmadrid`, site ID `a69260a4-d593-433a-9be6-ffe2c94f9647`, web ID `60aeb92e-2a1f-4f47-8e4c-b23f75881aae`.
- `list_site_drives`: devolvió dos bibliotecas:
  - `MarianMadrid_RegistroFiscal`, drive ID `b!pGCSppPVOkOb5v_iyU-WRy65rmAfKkdPjkyyP3WIGq60D2KSizr9RK7JZhR_d__A`.
  - `Documents`, biblioteca distinta; no se modificó.
- `list_folder_items` sobre la raíz de `MarianMadrid_RegistroFiscal`: devolvió un único elemento, carpeta `_QA_SINTETICO` (item ID `015MPBPOP7VASPPOGVGVCZOE7AE2BXWFXD`, childCount=1).
- Lectura de `_QA_SINTETICO`: un hijo `08_Auditoria_y_Trazabilidad` (item ID `015MPBPOK6SLJOO4ZSA5CKY2XUAAVJOHF3`, childCount=1).
- Lectura de `_QA_SINTETICO/08_Auditoria_y_Trazabilidad`: un hijo `01_Fuentes_Atomicas_Raw` (item ID `015MPBPOODN45DPKCI7VBZ4776EXWAQKDY`, childCount=2).
- Lectura de `.../01_Fuentes_Atomicas_Raw`: dos hijos:
  - `01_Reservas` (item ID `015MPBPONBNVI3VRH36RGKQEXMRYFUQ7IN`, childCount=1).
  - `02_Pedidos` (item ID `015MPBPOMYESJYULEPYZAZ5DTXJPLG36GQ`, childCount=1).
- Lectura de `.../01_Reservas`: un hijo `2026` (item ID `015MPBPOOVM55SUFPM2RD25KFOAWJNC35R`, childCount=1); dentro, un hijo `12` (item ID `015MPBPOLEUA66VYNGONFJOL3QF6GFFKAW`, childCount=0).
- Lectura de `.../02_Pedidos`: un hijo `2026` (item ID `015MPBPOL5EQV5XYJGGJAYOLIPE53GVSNQ`, childCount=1); dentro, un hijo `12` (item ID `015MPBPOIYXAA2LTFR5VEZKFFFF4Z3KI6D`, childCount=0).

Las dos rutas terminales inspeccionadas (`01_Reservas/2026/12` y `02_Pedidos/2026/12`) están vacías según Graph (`childCount=0`). No se ha recorrido el resto del árbol ni se ha probado que no haya otros elementos fuera de las ramas listadas.

Una llamada inicial a `list_drive_item_children` falló con HTTP 400 `ObjectHandle is Invalid`; la ruta de lectura soportada `list_folder_items` funcionó. No se usó el resultado fallido como evidencia de ausencia de contenido.

**Cobertura:** inventario parcial por rutas, no inventario recursivo completo. No se han leído contenidos de archivos. Los `childCount` observados en algunos niveles justifican continuar la exploración.

## 3. Cambios y efectos

- No se crearon, actualizaron ni eliminaron elementos SharePoint.
- No se modificaron ACL, grupos, permisos, secretos, conexiones ni configuración de tenant.
- No se activaron Power Automate, jobs, notificaciones, writers ni remisiones fiscales.
- No se publicó Wix ni se cambió el estado Draft/Live.
- No se ejecutaron cobros, capturas, operaciones CMS ni escrituras transaccionales.
- La integración GitHub se usó para abrir esta rama y registrar esta evidencia; no se tocó `main`.

## 4. Próximas acciones autorizadas sin efectos destructivos

1. Continuar el inventario de las rutas aún no inspeccionadas bajo `_QA_SINTETICO` mediante `list_folder_items`, registrando ruta, ID, tipo, childCount y metadatos de revisión; no descargar contenidos personales ni secretos.
2. Clasificar los elementos en: evidencia que debe preservarse, artefactos sintéticos verificables y contenido desconocido. No inferir que algo es sintético solo por su ubicación o fecha.
3. Cruzar referencias del árbol con scripts/contratos del repositorio antes de proponer retirada.
4. Mantener cualquier borrado, cambio ACL, carga de prueba o activación de writer fuera de esta fase hasta que exista inventario completo, plan reversible y autorización explícita.
5. Tras inventario, añadir un nuevo addendum con resultados exactos y abrir PR; no editar `main` directamente.

## 5. Límites y estado de release

- Graph App-Only read-only: **PASS** para la operación exacta documentada.
- Inventario de `_QA_SINTETICO`: **IN PROGRESS**.
- SharePoint write/read-back desde Wix Runtime: **NOT RUN**.
- Wix Preview/Runtime sincronizado con `main`: **NOT VERIFIED**.
- ACL efectiva y matriz de permisos: **NOT VERIFIED en esta ejecución**.
- Power Automate live flows: **NOT READ**.
- Release: **NO-GO**.

**Nota de precedencia:** este documento registra observaciones conectadas fechadas y reemplaza cualquier afirmación histórica incompatible sobre la presencia/ausencia de `_QA_SINTETICO` en esta biblioteca y sobre el resultado del preflight del 12:11Z. No convierte los snapshots anteriores de `docs/STATE-NOW.md` en estado actual; el encabezado operativo canónico deberá reconciliarse en una PR documental posterior con el diff completo revisado.
