> **RECTIFICACIÓN VIGENTE — 2026-12-13:** este documento contiene observaciones históricas del sitio QA externo `marianmadrid-QA-Sintetico-Integraciones/Documents`. Ese recurso está revocado para este proyecto. El único destino es `MarianMadridCumplimiento/MarianMadrid_RegistroFiscal`. No ejecutar procedimientos ni reutilizar IDs, rutas, grants o errores 403 de aquel recurso. El propietario comunicó posteriormente que ambos perfiles SharePoint fueron reconectados y sus permisos ampliados. Ver [STATE-NOW](../STATE-NOW.md) y [auditoría de reconciliación](2026-12-13-DOCUMENTATION-RECONCILIATION.md). El contenido que sigue se conserva exclusivamente como evidencia del corte histórico indicado.

---

# Revisión técnica de despliegue — RAW writer (2026-12-13)

## Resultado ejecutivo

**Estado: NO-GO para despliegue; avance de código offline acreditado.** La PR #1233 sigue Draft. Su último CI consultado para el commit `bd71bf5bb928e3de6c86198c57857235b1fa1fc8` muestra éxito en backend offline quality gates, secret scanning y documentation quality. No existe evidencia de ejecución Wix Runtime → Microsoft Graph → SharePoint ni de lectura posterior/hash en un tenant QA.

## Evidencia del repositorio

- Base `main` consultada: `f29bfa03d9e9b7150f38c107ef2b255d972e1ecd`.
- Head de auditoría de la PR: `b7ee8150b113263e167782c4977d17eb4e696b47`.
- Branch `feat/raw-source-writer` comparada con `main`: 81 commits ahead, 4 behind; merge-base `65f162a5208da69f109a5eccb9c1d6bf94e871a1`.
- Los cuatro commits posteriores de `main` afectan documentación de arquitectura y `src/backend/dataAccessPolicy.js`; requieren reconciliación explícita. No fusionar por fast-forward ni sobrescribir el estado actual de `main`.
- No hay comentarios inline de revisión existentes en PR #1233. Se añadieron dos revisiones generales con los bloqueos descritos abajo.
- El commit documental `b7ee815...` no tiene todavía ejecuciones GitHub Actions visibles (eventos `pull_request` ni `push`); el CI SUCCESS citado corresponde solo a `bd71bf5...`.

## Revalidación online read-only — 2026-12-13 07:15 CET

- SharePoint devolvió el perfil `marian@marianmadrid.onmicrosoft.com`.
- Se consultó la raíz de la biblioteca exacta `MarianMadrid_RegistroFiscal` usando el drive ID fiscal canónico. La respuesta contiene exactamente seis carpetas: `01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `06_Inventario_y_Stock` y `08_Auditoria_y_Trazabilidad`.
- Por tanto, en esta lectura siguen ausentes `05_Paquetes_Gestoria_Trimestral`, `07_Laboral_RD8_2019` y `_QA_SINTETICO`. No se inició ninguna escritura ni se alteró la biblioteca.
- Wix `ListWixSites` en la cuenta conectada devolvió solo dos sitios: `Marian Madrid Peluquería y Estética` y `ortega nacho cv web`. No hay sitio QA aislado identificado; ninguno se ha reutilizado para pruebas.
- La revalidación no inspecciona el entorno Power Platform ni acredita PA-01..PA-05.

## Hallazgo 1 — El outbox no es WORM frente a administradores CMS

El adaptador de aplicación usa inserciones deterministas y recibos separados, y `dataAccessPolicy.js` bloquea update/remove por la vía de acceso de la aplicación. Sin embargo, `RAW-SOURCE-OUTBOX-CMS-CONTRACT.md` declara Update/Remove para ADMIN. Wix indica que los roles CMS Admin conservan acceso completo a las colecciones, incluidas edición y eliminación, también desde CMS.

Consecuencia: la garantía implementada es **append-only a través de la capa de aplicación**, no inmutabilidad frente a administradores del sitio. No describirla como WORM ni como protección legal de registros.

Acción antes de aprobación:
1. Distinguir en contrato y documentación la política de la aplicación de la custodia/inmutabilidad administrativa.
2. Definir quién conserva CMS Admin y cómo se auditan operaciones manuales.
3. Evaluar versionado, retención/Records Management o exportación independiente de evidencia, confirmando licencia, configuración y alcance real.
4. Añadir tests de política de aplicación y una limitación explícita: esos tests no prueban protección frente al administrador del tenant/sitio.

Referencia oficial: https://support.wix.com/en/article/cms-working-with-the-dataset-mode-and-collection-permissions

## Hallazgo 2 — Permisos Graph para upload session sin acreditar

El endpoint Microsoft Graph `driveItem:createUploadSession` documenta como permiso de aplicación menos privilegiado `Sites.ReadWrite.All`; la documentación consultada no demuestra que el token app-only actualmente configurado con `Sites.Selected` sea suficiente para ese endpoint. No se debe inferir compatibilidad entre scopes distintos ni ampliar permisos globales por ensayo.

Acción antes de QA:
1. Identificar permisos de aplicación realmente concedidos a la app Entra y el grant del recurso SharePoint concreto.
2. Contrastar el endpoint de carga binaria con la tabla de permisos vigente de Microsoft Graph.
3. Elegir una estrategia aprobada de mínimo privilegio (incluida alternativa delegada si corresponde) y probarla exclusivamente contra el sitio/biblioteca QA.
4. No añadir `Sites.ReadWrite.All` ni consentimientos amplios sin aprobación y análisis de impacto.

Referencias oficiales:
- https://learn.microsoft.com/graph/api/driveitem-createuploadsession?view=graph-rest-1.0
- https://learn.microsoft.com/es-es/graph/permissions-selected-overview
- https://learn.microsoft.com/en-us/graph/permissions-reference

## Hallazgo 3 — Idempotencia requerida en productores Wix

Wix documenta entrega asíncrona de eventos al menos una vez, con posibles duplicados y desorden. El outbox determinista es coherente con este modelo, pero ningún productor está conectado todavía. Los identificadores y revisiones deben proceder de la fuente Wix; no generar identidad de negocio desde timestamps ni payload transformado.

Referencias oficiales:
- https://dev.wix.com/docs/overview/backend-services/events
- https://dev.wix.com/docs/build-apps/develop-your-app/api-integrations/events-and-webhooks/about-webhooks

## Hallazgo 4 — Power Automate no puede considerarse parte del runtime desplegado

Los foros profesionales muestran incidencias reales de duplicación al reintentar acciones Create item/Create file y recomiendan examinar historial/respuestas y usar reintentos controlados. Esto respalda el diseño idempotente y la comprobación de destino; no sustituye pruebas de aceptación. No hay evidencia en esta sesión de que PA-01..PA-05 estén creados, importados o activados. Las conexiones administrativas declaradas por la propietaria no equivalen a flujos desplegados.

Referencia de comunidad (caso de duplicados en Create item):
https://community.powerplatform.com/forums/thread/details/?threadid=8f11676b-3130-4c69-a67b-323cb794d1e3

## Bloqueos externos de despliegue

1. SharePoint: los scripts de aprovisionamiento fusionados no acreditan creación física; la lectura de las 07:15 confirma que faltan las tres carpetas anteriores.
2. Wix: no hay sitio QA aislado identificado en la cuenta conectada; no crear ni reutilizar el sitio comercial o el sitio CV como QA.
3. Wix CMS: `RawSourceOutbox` no está provisionada en QA.
4. Entra/Graph: identidad app-only, permiso efectivo y grant del recurso no verificados desde Wix Runtime.
5. ACL: acceso efectivo de gestoría, Marian, admin y principal de aplicación no verificado; el intento previo de escritura en carpeta no-QA devolvió 403 y no debe repetirse en producción.
6. Power Automate: PA-01..PA-05 no inspeccionables ni acreditados como desplegados.
7. E2E: no hay evidencia de payload sintético, creación, read-back, SHA-256 ni prueba de concurrencia en Runtime.

## Secuencia de cierre

1. Reconciliar la rama con `main` actual sin perder las actualizaciones documentales de los cuatro commits posteriores.
2. Resolver Hallazgo 1 y Hallazgo 2 en código/documentación y CI.
3. Ejecutar localmente los dos provisioners PowerShell ya fusionados con la cuenta `marian@marianmadrid.onmicrosoft.com`; conservar JSON de IDs/webUrls y verificar el árbol por lectura.
4. Preparar un sitio Wix QA aislado y provisionar allí la colección `RawSourceOutbox`; no usar producción.
5. Acreditar permisos efectivos y probar writer, recuperación, concurrencia, conflicto, read-back y SHA-256 con fixtures sintéticos.
6. Inspeccionar/crear PA-01..PA-05 en entorno Dev/QA solo cuando la administración del entorno sea invocable y exista solución ALM.
7. Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true`, AEAT aislado y producción NO-GO hasta aprobación de todos los gates.

## Límites de esta revisión

No se modificaron Wix, SharePoint, Power Automate, secretos, permisos, datos históricos ni configuración de producción. No se ejecutó carga Graph ni se activó ningún flujo. El CI offline acredita calidad estática/unitaria del commit consultado, no despliegue ni funcionamiento en Runtime.


## Addendum — revalidación posterior (2026-12-13 09:23 CET)

Este addendum supersede los estados anteriores de aprovisionamiento físico SharePoint, pero no cambia la conclusión **NO-GO para despliegue Runtime**.

### SharePoint QA

- El sitio aislado `marianmadrid-QA-Sintetico-Integraciones` está identificado y su biblioteca `Documents` está verificada.
- El grant app-only `Sites.Selected: write` para `wix-marianmadrid-capa3-sync` está confirmado mediante el read-back del propietario con `Get-MgSitePermission`.
- El árbol `_QA_SINTETICO` y las diez rutas RAW de `2026/12` se crearon mediante el conector SharePoint usando la identidad delegada Primary/Admin Marian Madrid. La identidad conectada `marian@` recibió 403 en una lectura y no se utilizó para escribir.
- SharePoint devolvió `created` para 37 carpetas. Lecturas independientes confirmaron las tres ramas raíz, ocho subcarpetas RAW de auditoría, la rama de inventario, la rama laboral y las diez carpetas terminales `12`.
- La lectura de permisos del root mostró Owners/Admin = owner, Members = write y Visitors = read; no apareció enlace anónimo ni de organización. El permiso de la app es un grant de sitio separado y no aparece en la lista de permisos de sharing del folder.
- No se subieron archivos RAW ni datos de negocio.

### Wix CMS

- La cuenta Wix conectada devuelve solo dos sitios: Marian Madrid y el sitio CV. No hay un sitio Wix QA independiente identificado.
- La lista read-only de CMS devolvió 44 colecciones. `RawSourceOutbox` / `RAW Source Outbox` no existe en el sitio Marian Madrid.
- `RegistroIntegracion` existe, pero no satisface el contrato del adaptador RAW: faltan `recordType`, `eventKey`, `environment`, `relativePath`, `fileName`, `contentChecksum`, el payload serializado inmutable y la identidad de recibo separado. Además, sus permisos CMS declaran ADMIN para insert/update/remove/read.
- `AeatFiscalOutbox` es fiscal y no debe reutilizarse como outbox operativo.
- No se creó ni modificó ninguna colección Wix.

### Bloqueos actuales

1. Decidir y aprobar dónde provisionar `RawSourceOutbox`: el sitio Marian Madrid actual (Draft) o un sitio Wix QA separado que aún no existe en la cuenta conectada. No crear la colección hasta resolver el destino.
2. Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true`; no se ha adquirido token app-only desde Wix.
3. No se ha ejecutado writer, recuperación, concurrencia, read-back ni SHA-256 desde Wix Runtime.
4. Power Automate sigue sin auditar y los flujos de escritura permanecen desactivados.

**Estado actualizado:** SharePoint QA folder tree = provisionado y leído; Wix CMS outbox = ausente; Wix Runtime Graph = no probado; producción = NO-GO.


## Addendum — corrección de la barrera pública y preservación RAW (2026-12-13)

La observación histórica sobre reserva antes de transporte queda superada por PR #1252. La entrada pública `writeRawSourceEvent()` comprueba `EXTERNAL_INTEGRATION_READ_ONLY` antes de delegar al core; con el latch activo no procesa el envelope, no reserva outbox y no invoca Graph. La suite `rawSourceWriter.test.mjs` cubre cero reservas/cero transportes y evita que adapters del caller anulen el latch.

El core mantiene la secuencia reserve-before-transport para garantizar reserva atómica y recuperación offline. No debe invocarse como writer público de producción; la frontera pública aplica la política global.

El contrato `buildRawSourceEnvelope` conserva la referencia `rawPayload`, sus tipos, nulls y propiedades ausentes; no proyecta ni normaliza el payload. El checksum se calcula sobre la serialización exacta del envelope y queda fuera del envelope. El C3 trimestral es un derivado separado y no puede sustituir el RAW atómico.

**Pendiente:** ejecución Wix Runtime en QA, provisionamiento de `RawSourceOutbox`, productor de dominio, token app-only, read-back y verificación SHA-256. El código y las pruebas offline no equivalen a integración E2E.


## Addendum — later Wix and SharePoint observations (2026-12-13)

The observations above are historical snapshots. Later read-only checks establish:
- RawSourceOutbox exists on the current Wix Draft site at revision 16; a strongly consistent item query returned zero records. It is not absent from the current site. The collection was not populated and no Wix Runtime E2E was run.
- Both SharePoint profiles enumerate all eight approved root folders in the canonical MarianMadrid_RegistroFiscal library, including 05 and 07; the earlier six-root snapshot is superseded.
- The primary Marian identity still cannot enumerate 07_Laboral_RD8_2019; the admin identity can. No ACL changes were made.
- The Graph writer's actual Runtime target is still unproven because secret values GRAPH_SITE_ID/GRAPH_DRIVE_ID were not read. A code test that pins an injected/default QA target does not establish the values deployed in Wix Runtime.

See docs/audits/2026-12-13-RAW-OUTBOX-LIVE-SCHEMA-RECONCILIATION.md and docs/audits/2026-12-13-WIX-RAW-TECHNICAL-PAUSE.md for current evidence.


## Addendum — exact current permissions (2026-12-13)

Wix Data Permissions API now confirms RawSourceOutbox itemRead/itemInsert/itemUpdate/itemRemove = PRIVILEGED, changed from CMS_EDITOR and read back. Other sensitive CMS collections checked in the same session also return PRIVILEGED for all four actions. The backend dataAccess uses auth.elevate; no records were inserted and RawSourceOutbox remains at zero items.

SharePoint direct folder enumeration confirms marian@... reads 01/02/03/04/06/08 but not 05/07 (404); admin@... reads all eight. Admin's permissions listing for 05 and 07 exposes Owners only. Gestoría access is unproven; no SharePoint ACL was modified.
