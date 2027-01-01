> **EVIDENCIA HISTÓRICA — 2026-12-29:** esta lectura documenta solo el preflight de aquel corte. Las frases sobre gate global cerrado/no-op describen un estado anterior y no son instrucciones vigentes. La decisión del propietario de 2027-01-01 autoriza el writer general sin latch; la aceptación de escritura Runtime sigue pendiente.

# Evidencia Runtime — preflight Microsoft Graph app-only
Fecha de ejecución declarada por el operador: 2026-12-29 12:45:43.582 UTC
Repositorio inspeccionado: `nachoortegazgz/marianmadridz`
SHA de `main` inspeccionado: `c98660792df727bd94164bf4233d9abee7692c94`

## Resultado aportado desde Wix Runtime

```json
{
  "ok": true,
  "status": "OK",
  "errorCode": null,
  "checkedAt": "2026-12-29T12:45:43.582Z",
  "configured": true,
  "identityValid": true,
  "reachable": true
}
```

Registro correlacionado:
- HTTP status: 200
- hasConfiguration: true
- identityValid: true
- traceId: `log-my8p8vmn-43df25a2-dd02-406f-abdb-1f73cb28c534`
- message: `MM GRAPH PREFLIGHT`

No se incluyen secretos, tokens ni valores de credenciales.

## Interpretación validada contra el código de main

En `src/backend/exports/sharePointPreflight.web.js`:
- `configured=true` requiere que todos los secretos Graph obligatorios estén presentes y que el destino no contradiga el destino canónico.
- `identityValid=true` requiere `clientIdMatches === true`, `roles.length === 1`, `roles[0] === "Sites.Selected"` y `scopes.length === 0`.
- `reachable=true` requiere `identityValid=true` y `graph.root.accessible === true`.

En `src/backend/exports/sharePointPreflightCore.js`:
- Se comprueba client ID, site ID y drive ID canónicos.
- Se obtiene token mediante OAuth2 client_credentials y scope `https://graph.microsoft.com/.default`.
- Se rechazan tokens delegados (scopes no vacíos), ausencia de `Sites.Selected` y roles de aplicación adicionales.
- Se ejecuta `GET /drives/{driveId}/root`; el resultado satisfactorio requiere respuesta OK e ID de elemento.
- Las peticiones Graph del preflight son GET. El intercambio de token es POST a Entra. El preflight declara `writesPerformed: 0`.
- El código realiza además enumeración de drives del sitio, pero el resumen público no expone `siteDriveEnumeration.driveFound`; por ello no se usa como criterio acreditado aquí.

## Matriz de aceptación

| Control | Estado | Evidencia |
|---|---|---|
| Secretos/configuración Graph presentes | PASS | `configured=true` |
| Client ID canónico | PASS | Condición interna de `identityValid` |
| Token app-only sin scopes delegados | PASS | Condición interna `scopes=[]` |
| Rol único `Sites.Selected` | PASS | Condición interna `roles.length===1` |
| Lectura de raíz del drive canónico | PASS | Condición interna `reachable=true` |
| Grant/ACL efectivo de escritura | NOT RUN | Preflight solo lectura |
| Upload de artefacto QA | NOT RUN | No se ejecutó writer |
| Read-back y SHA-256 | NOT RUN | No se ejecutó writer |
| Conciliación E2E | NOT RUN | No ejecutada |
| Activación del cron/sincronización | NOT RUN | No se despachó job |

## Límites y decisión operativa

- Este resultado acredita identidad app-only con el rol de aplicación mínimo esperado y acceso de lectura a la raíz del drive seleccionado.
- No acredita permiso `write` en la asignación `Sites.Selected`, ni capacidad de crear archivos.
- El cron `syncSharePointRegistryJob` está definido en `src/backend/jobs.config` con expresión `9 * * * *`; PR #2239 (merge SHA `b19d0991a8eab02591caee538d6e138d27986019`) restauró `SHAREPOINT_SYNC_CONFIG.ENABLED=false`. El cron retorna `SKIPPED` antes de llamar al runner y `runSharePointSync()` aplica una segunda barrera antes de lock, CMS queries, Graph upload, cursores o alertas. El dry-run read-only sigue permitido.
- La última lectura de Wix GetSiteContext disponible en esta auditoría indicaba estado Draft. El estado Draft no equivale a despliegue/activación de cron.
- No se ejecutaron escrituras en Wix CMS ni SharePoint, no se crearon carpetas/archivos, no se cambiaron ACLs ni se publicó Wix.
- Próximo gate: recibir la salida read-only de `Audit-M365Capa3.ps1` para grant `write` y rutas; después preparar el canario sintético `QA-CANARY-*` con `conflictBehavior=fail`, read-back SHA-256 y limpieza posterior, sin tocar datos operativos. No habilitar el flag hasta aceptar ese resultado.

