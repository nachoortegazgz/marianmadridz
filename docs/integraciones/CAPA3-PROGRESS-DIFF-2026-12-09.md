# Informe de avance y diffs — Capa 3 Wix → SharePoint

**Fecha:** 2026-12-09  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Rama:** `feat/capa3-sharepoint-auto-sync`  
**HEAD de estado previo a publicar este informe:** `baa606ca32c6bad89bd0c1753e006030a06f6ff1`  
**Resultado global:** avance documental y verificación de recursos completados; integración Runtime todavía NO-GO.

## 1. Qué se ha completado en esta continuación

1. Reconsultado Wix GetSiteContext para `www.marianmadrid.es`: Wix Editor/Classic, Velo habilitado, estado `Draft`, región ES, zona `Europe/Madrid`, EUR. Se identificaron las aplicaciones instaladas y sus versiones relevantes: Bookings, Payments, Stores V3 e Invoices V1.
2. Reconsultado el sitio SharePoint mediante el conector M365: el sitio `Marian Madrid - Archivo de Cumplimiento` existe y su URL es `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`.
3. Enumeradas en vivo las bibliotecas del sitio. Confirmado que el destino correcto es `MarianMadrid_RegistroFiscal`, no `Documentos`.
4. Consultado el inventario Wix Secrets Manager (HTTP 200) sin recuperar valores: aparecen los cinco nombres `MM_GRAPH_TENANT_ID`, `MM_GRAPH_CLIENT_ID`, `MM_GRAPH_CLIENT_SECRET`, `MM_GRAPH_SITE_ID`, `MM_GRAPH_DRIVE_ID`, además de `TOTAL_TOKEN`.
5. Revisados en repositorio el consumidor `src/backend/secretAccess.js`, el adaptador Graph, el contrato de exportación, el Outbox y el validador de `TOTAL_TOKEN`.
6. Corregida una discrepancia documental de Drive ID que podía apuntar a la biblioteca equivocada.
7. Actualizados los documentos de estado y ADR. No se hicieron escrituras en CMS, SharePoint, Entra ni publicación/despliegue Wix.

## 2. Diffs aplicados

### A. `docs/integraciones/CAPA3-SHAREPOINT-IMPLEMENTATION-STATE-2026-12-08.md`

- **Corregido:** Drive ID de `MarianMadrid_RegistroFiscal`:
  - Antes (incorrecto): `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bqsrrxhtHH7QZ7ObcrM4F0S` — pertenece a `Documentos`.
  - Ahora (verificado en vivo): `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B` — pertenece a `MarianMadrid_RegistroFiscal`.
- **Añadido:** sección de revalidación independiente con IDs de sitio, ambos drives, inventario de secretos, semántica de `TOTAL_TOKEN`, estado Wix Draft y límites de evidencia Runtime.

Commit: `06ceb79bf0278a4bbbc1c01475363f93734e7307`.

### B. `docs/architecture/ADR-2026-12-08-CAPA3-SHAREPOINT-SITE-GRANT.md`

- **Corregido:** la afirmación antigua de que los cinco secretos Graph no existían en Runtime. Ahora refleja que sus nombres están en el inventario; la comprobación previa documentó valores no vacíos, pero eso no acredita OAuth.
- **Añadido:** IDs verificados en vivo de RegistroFiscal y Documentos, y el recordatorio de que `TOTAL_TOKEN` es una API key Wix para `SITE_LIST.READ` y `SITE_SETTINGS.VIEW`, no una credencial Graph.
- **Añadido:** referencia a la documentación oficial Wix Secrets API.

Commit: `5f6c05ccb2d10df749f8d15c6c2597d8058c8b4b`.

### C. `docs/STATE-NOW.md`

- **Añadido:** snapshot actual de Wix, SharePoint, inventario de secretos, separación de identidades delegated/app-only, divergencia Git y criterios pendientes.
- **Explícito:** no se ha probado token app-only, Runtime, carga, metadatos ni E2E; no se ha desplegado el código ni activado el cron.

Commit: `baa606ca32c6bad89bd0c1753e006030a06f6ff1`.

## 3. Qué significa TOTAL_TOKEN

El inventario confirma que existe el nombre `TOTAL_TOKEN`. El propio proyecto documenta `scripts/validate-wix-total-token.mjs` para comprobar únicamente:
- `SITE_LIST.READ` mediante Query Sites.
- `SITE_SETTINGS.VIEW` mediante Get Site Properties.

No se leyó su valor ni se ejecutó el script porque requiere suministrar el secreto en un entorno de ejecución local seguro. No es el client secret de Entra ni concede permisos Microsoft Graph. El adaptador Capa 3 no lo consume; utiliza los cinco secretos `MM_GRAPH_*`.

## 4. Estado técnico tras la revisión

| Control | Estado | Evidencia |
|---|---|---|
| Wix sitio/entorno identificado | Verificado | GetSiteContext; Draft, Editor/Classic, Velo enabled |
| SharePoint sitio identificado | Verificado | get_site en vivo |
| Biblioteca destino correcta | Verificado | list_site_drives en vivo; ID exacto |
| Nombres de secretos Graph | Verificado | Wix Secrets inventory HTTP 200 |
| Valores no vacíos de secretos | Evidencia previa | Estado anterior del proyecto; no se recuperaron valores ahora |
| `TOTAL_TOKEN` presente y propósito | Verificado | Wix inventory + script/documentación del repositorio |
| Grant app `Sites.Selected`/rol `write` | Evidencia anterior registrada | Graph Explorer según documentación de estado; no revalidado desde el conector actual |
| OAuth client_credentials desde Wix | Pendiente | No se ha adquirido token en esta revisión |
| Llamada Graph app-only desde Wix Runtime | Pendiente | No hay ejecución Runtime acreditada |
| Esquema completo de columnas SharePoint | Pendiente | GET previo parcial; el conector actual no expone una operación de columnas |
| Upload sintético no sobrescribible | Pendiente | No se ha creado archivo |
| Read-back SHA-256 | Pendiente | No ejecutado |
| PATCH/read-back de metadatos | Pendiente | No ejecutado |
| Outbox `C3_PACKAGE_VERIFIED` | Pendiente | No ejecutado |
| Despliegue Wix / sincronización Git↔sitio | Pendiente | GetSiteContext devuelve Draft; no se publicó código |
| Cron Capa 3 | No activar | Mantener apagado hasta aceptación E2E |

## 5. Estado Git y CI

- HEAD de la rama: `baa606ca32c6bad89bd0c1753e006030a06f6ff1`.
- Comparación con `main`: `diverged`, 18 commits ahead y 434 commits behind.
- No se ha modificado `main`.
- No se encontró un workflow run asociado al HEAD actual consultado. Las 62 pruebas focalizadas PASS citadas en la documentación corresponden a una ejecución offline anterior del lote de Capa 3, no a CI de este HEAD.
- Por la divergencia, no fusionar esta rama ni publicarla en Wix sin reconciliarla primero con el HEAD vigente de `main` y volver a ejecutar los quality gates.

## 6. Próximos pasos de cierre

1. Reconciliar la rama con `main` mediante integración controlada y resolver conflictos preservando cambios posteriores de TPV, reservas y fiscalidad.
2. Ejecutar quality gates completos y secret scanning sobre el resultado reconciliado.
3. En Wix Runtime, verificar el token OAuth app-only con salida limitada a status/error code, sin devolver ni registrar token o secretos.
4. Verificar que la app Wix puede leer el drive RegistroFiscal con `Sites.Selected` y grant `write` específico.
5. Completar inventario de columnas SharePoint y mapeo de metadatos permitidos; no usar valores Choice no admitidos.
6. Ejecutar una única prueba QA sintética en `_QA_SINTETICO`, nombre no sobrescribible; descargar y comparar SHA-256; comprobar evento Outbox verificado.
7. Solo después, valorar despliegue controlado y activación de cron. No habilitar exportación productiva ni presentar el paquete como libro oficial/AEAT.

## 7. Fuentes oficiales consultadas

- Wix: [Get Secret Value](https://dev.wix.com/docs/api-reference/business-management/secrets/get-secret-value) — los valores se usan solo en backend y no se exponen.
- Microsoft: [Sites.Selected permissions overview](https://learn.microsoft.com/en-us/graph/permissions-selected-overview).
- Microsoft: [Create site permission](https://learn.microsoft.com/en-us/graph/api/site-post-permissions?view=graph-rest-1.0).
- Microsoft: [List drives for a site](https://learn.microsoft.com/en-us/graph/api/drive-list?view=graph-rest-1.0).

**Criterio de aceptación no satisfecho todavía:** la conexión legal externa Wix→SharePoint no se considera completa hasta demostrar en Wix Runtime la secuencia app-only → carga QA → read-back hash → Outbox verificado.