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

## 2. SharePoint — inventario recursivo conectado

Conector Microsoft SharePoint, identidad delegada `marian@marianmadrid.onmicrosoft.com` (link Primary). Operaciones de inventario exclusivamente de lectura:

- `get_site`: `marianmadrid.sharepoint.com/sites/MarianMadrid` resolvió el sitio `marianmadrid`, site ID `a69260a4-d593-433a-9be6-ffe2c94f9647`, web ID `60aeb92e-2a1f-4f47-8e4c-b23f75881aae`.
- `list_site_drives`: devolvió dos bibliotecas:
  - `MarianMadrid_RegistroFiscal`, drive ID `b!pGCSppPVOkOb5v_iyU-WRy65rmAfKkdPjkyyP3WIGq60D2KSizr9RK7JZhR_d__A`.
  - `Documents`, biblioteca distinta; no se modificó.
- Inventario de `MarianMadrid_RegistroFiscal`: la raíz devolvió únicamente `_QA_SINTETICO` (item ID `015MPBPOP7VASPPOGVGVCZOE7AE2BXWFXD`).
- Árbol enumerado completo mediante `list_folder_items` (todos los nodos devueltos; las hojas terminan con `childCount=0`):

```text
MarianMadrid_RegistroFiscal/
└── _QA_SINTETICO/ [015MPBPOP7VASPPOGVGVCZOE7AE2BXWFXD]
    └── 08_Auditoria_y_Trazabilidad/ [015MPBPOK6SLJOO4ZSA5CKY2XUAAVJOHF3]
        └── 01_Fuentes_Atomicas_Raw/ [015MPBPOODN45DPKCI7VBZ4776EXWAQKDY]
            ├── 01_Reservas/ [015MPBPONBNVI3VRH36RGKQEXMRYFUQ7IN]
            │   └── 2026/ [015MPBPOOVM55SUFPM2RD25KFOAWJNC35R]
            │       └── 12/ [015MPBPOLEUA66VYNGONFJOL3QF6GFFKAW] [empty]
            └── 02_Pedidos/ [015MPBPOMYESJYULEPYZAZ5DTXJPLG36GQ]
                └── 2026/ [015MPBPOL5EQV5XYJGGJAYOLIPE53GVSNQ]
                    └── 12/ [015MPBPOIYXAA2LTFR5VEZKFFFF4Z3KI6D] [empty]
```

**Resultado del inventario:** 9 carpetas, 0 archivos devueltos, 2 hojas vacías. Todos los listados devolvieron `next_link=null`. No se descargó ni abrió contenido de archivos. Los nombres `01_Reservas` y `02_Pedidos` son categorías estructurales; no prueban por sí solos que el contenido sea sintético.

Una llamada inicial a `list_drive_item_children` falló con HTTP 400 `ObjectHandle is Invalid`; la ruta `list_folder_items` resolvió la enumeración.

## 3. Intento de retirada y resultado

El propietario había solicitado previamente retirar `_QA_SINTETICO` de la biblioteca original. Tras comprobar que el árbol enumerado solo contiene carpetas vacías, se intentó la eliminación mediante la acción SharePoint `delete_item` con:
- Site: `/sites/MarianMadrid`
- Item path: `MarianMadrid_RegistroFiscal/_QA_SINTETICO`
- Identidad: `marian@`

**Resultado:** HTTP 404 `itemNotFound`. No se eliminó ningún elemento. La acción disponible resuelve rutas contra el drive predeterminado del sitio y no acepta un drive ID explícito; no se intentó otra ruta por conjetura. Se requiere una acción de eliminación exacta que soporte el drive ID de la biblioteca canónica, o un procedimiento controlado desde SharePoint/Graph con el mismo ID verificado. No usar la acción personal OneDrive para este drive de biblioteca.

## 4. Cambios y efectos

- No se crearon, actualizaron ni eliminaron elementos SharePoint.
- No se modificaron ACL, grupos, permisos, secretos, conexiones ni configuración de tenant.
- No se activaron Power Automate, jobs, notificaciones, writers ni remisiones fiscales.
- No se publicó Wix ni se cambió el estado Draft/Live.
- No se ejecutaron cobros, capturas, operaciones CMS ni escrituras transaccionales.
- La integración GitHub se usó para registrar esta evidencia en rama/PR; no se tocó `main`.

## 5. Próximas acciones

1. Resolver una vía de eliminación SharePoint que acepte el drive ID y el item ID exactos, y comprobar que el elemento sigue igual antes de usarla.
2. Retirar únicamente `_QA_SINTETICO` si la solicitud previa del propietario sigue vigente; conservar `MarianMadrid_RegistroFiscal`, sus raíces canónicas y la biblioteca separada `Documents`.
3. Releer la raíz y confirmar ausencia de `_QA_SINTETICO` después de la retirada.
4. Cruzar referencias del árbol con scripts/contratos del repositorio y actualizar el estado operativo canónico en una PR documental independiente.

## 6. Límites y estado

- Graph App-Only read-only: **PASS** para la operación exacta documentada.
- Inventario recursivo de `_QA_SINTETICO`: **COMPLETE** (9 carpetas, 0 archivos devueltos).
- Eliminación de `_QA_SINTETICO`: **BLOCKED** por limitación de la acción disponible (404; sin cambios).
- SharePoint write/read-back desde Wix Runtime: **NOT RUN**.
- Wix Preview/Runtime sincronizado con `main`: **NOT VERIFIED**.
- ACL efectiva y matriz de permisos: **NOT VERIFIED en esta ejecución**.
- Power Automate live flows: **NOT READ**.
- Release: **NO-GO**.

**Nota de precedencia:** este documento registra observaciones conectadas fechadas y reemplaza afirmaciones históricas incompatibles sobre la presencia/ausencia de `_QA_SINTETICO` en esta biblioteca y sobre el preflight del 12:11Z. Los snapshots previos de `docs/STATE-NOW.md` no deben tratarse como estado actual si discrepan de esta evidencia; su cabecera operativa requiere reconciliación con un diff completo revisado.
