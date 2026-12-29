> **SNAPSHOT HISTÓRICO / NO OPERATIVO — 2026-12-29:** esta auditoría describe lecturas y configuración del 28-12. M365/SharePoint Capa Externa queda fuera del MVP Fase 1 y el writer está default-off. No reutilizar su inventario de secretos/ACL como autorización ni ejecutar preflights/uploads. Prevalecen [STATE-NOW](../STATE-NOW.md), [Integraciones — alcance y vigencia](../integraciones/README.md) y la auditoría writer default-off.

# Auditoría — writer app-only Wix y Runtime autenticado (2026-12-28)

**Baseline:** `main@859d07111eb1c4bc83caa76937d913838a51eee0`. Sitio Wix `188bed94-177c-4bc9-a9f0-35080d874f3e`.

## Resultado ejecutivo

**NO-GO para activar el writer.** Los cinco nombres de secretos `MM_GRAPH_*` requeridos existen en Wix Secrets Manager. Se consultó únicamente la lista de metadatos; no se invocó `Get Secret Value`, no se copiaron ni modificaron credenciales. El preflight Velo actual es Admin-only y read-only, pero no se pudo invocar desde las herramientas disponibles: Wix Site API/Secrets metadata no expone una llamada directa a WebMethods Velo del Editor clásico.

La última evidencia Runtime de app-only es histórica, aportada el 2026-12-22: `runSharePointAppOnlyPreflight` devolvió `OK`, token Bearer, `roles=[Sites.Selected]`, Graph drive-root HTTP 200 y cero escrituras. No demuestra el estado actual ni el grant de escritura. No se debe tratar como revalidación del 2026-12-28.

## Wix y Secrets Manager — lectura actual

- `GetSiteContext`: sitio Published, Wix Classic Editor, Velo enabled, EUR, Europe/Madrid.
- La operación oficial `List Secret Info` (GET `/_api/cloud-secrets-vault-server/api/v1/secrets`) confirmó que existen los nombres:
  - `MM_GRAPH_TENANT_ID`
  - `MM_GRAPH_CLIENT_ID`
  - `MM_GRAPH_CLIENT_SECRET`
  - `MM_GRAPH_SITE_ID`
  - `MM_GRAPH_DRIVE_ID`
- No se ejecutó `Get Secret Value`; no se copiaron, rotaron ni modificaron credenciales.
- Código actual: `src/backend/exports/sharePointPreflight.web.js`. `runSharePointAppOnlyPreflight` usa `Permissions.Admin`, token client-credentials y Graph GET; devuelve solo DTO sanitizado (`ok/status/errorCode/checkedAt/configured/identityValid/reachable`). No realiza uploads.
- `runSharePointSyncDryRun` también es Admin-only y read-only.

## SharePoint — destino y artefacto existente

Biblioteca canónica: `MarianMadrid_RegistroFiscal`, drive ID `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.

La ruta física `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/Ejecuciones/2026/12` existe. Contiene `TPV-SIMULACRO-20261228-QA-20261228-CCNFMRC.json`:
- Creado 2026-12-28 08:48:41Z; revisión 8.0; 5,758 bytes.
- El contenido declara `PREPARED_CI_PASS_RUNTIME_NOT_EXECUTED`, `tpvUiInvoked=false`, sin apertura de caja, ventas, pagos, devoluciones ni cierre Z.
- La revisión de SharePoint atribuye la creación/modificación a usuario Marian Madrid mediante aplicación `Microsoft Graph` (conector delegado), no al client ID de la aplicación Wix. Por tanto, este archivo no demuestra que el writer app-only de Wix funcione.
- La ACL leída en carpeta/archivo muestra grupos humanos y permisos de usuario; no muestra un principal de aplicación en esas entradas. Esta lectura de item ACL no prueba ni descarta el permiso app-only asignado en el sitio.
- `QA_Annotations/2026/12` también existe y contiene un canario delegado anterior; no se modificó ningún archivo en esta auditoría.

## Gates de código

- La bandera global `SHAREPOINT_SYNC_CONFIG.ENABLED` fue retirada por PR #2074. El runner general y el cron están habilitados en código; no se ha acreditado que este SHA esté desplegado ni ejecutándose en Wix Runtime.
- `EXECUTION_TRACES_SYNC_ENABLED=false`: writer manual de trazas PII-free permanece cerrado.
- El método manual `syncExecutionTracesToSharePoint` está protegido por `requireTpvMarianManager` (rol ADMIN o rol manager TPV); su dominio se limita a `executionTraces`.
- El writer histórico de `QAE2ESimulaciones` está retirado; `QAE2ESimulaciones` no existe en Wix LIVE. No recrear la colección ni restaurar el writer QA antiguo.
- La ruta lógica de trazas es `.../08_Documentos/Ejecuciones/AAAA/MM`; su existencia física actual ya está comprobada, pero ACL app-only y escritura/read-back Wix siguen sin demostrar.

## Runtime autenticado — campañas disponibles

Los workflows actuales son `wix-preview-readonly-battery.yml` y `wix-booking-preview-authenticated-readonly-runtime.yml`. Ambos son `workflow_dispatch` y solo ejecutan lecturas:
- TPV Preview requiere `WIX_TPV_STORAGE_STATE_JSON` y la URL exacta del Wix Editor `external_preview` definida como default en el workflow.
- Bookings autenticado requiere `WIX_BOOKING_STORAGE_STATE_JSON` o `WIX_BOOKING_MEMBER_STORAGE_STATE_JSON`; apunta al sitio publicado `?rc=test-site` para lectura, no es aislamiento CMS.
- Ejecución #52182482078 (2026-12-27): TPV falló en la guardia de host/ruta Preview antes de validar storage state o abrir navegador. No prueba ausencia/presencia del secreto.
- Ejecución #52182473648 (2026-12-27): Bookings finalizó como `SKIPPED_SITE_DRAFT`; no consumió sesión autenticada ni navegó disponibilidad.
- El contexto Wix actual es Published. Una nueva ejecución debe seleccionar `expected_site_state=published`, mantener la URL externa Preview exacta por defecto para TPV y verificar que ambos storage-state secrets están configurados. La conexión GitHub disponible permite leer y revisar Actions, pero no despachar `workflow_dispatch`; el lanzamiento debe realizarse desde GitHub Actions.

## Qué falta para habilitar escritura app-only

1. Ejecutar en Wix Preview, como Admin, `runSharePointAppOnlyPreflight`. PASS exige `status=OK`, `configured=true`, `identityValid=true`, `reachable=true`. No publicar Wix para ejecutar este diagnóstico.
2. En Entra, verificar que la aplicación de `MM_GRAPH_CLIENT_ID` conserva Microsoft Graph **Application** permission `Sites.Selected` con admin consent. No añadir `Sites.ReadWrite.All` ni `Sites.FullControl.All` a la app operativa.
3. En el sitio `MarianMadridCumplimiento`, verificar el grant específico de esa aplicación. Para writer se requiere rol de sitio `write` (el permiso `read` basta solo para preflight GET). La concesión de `Sites.Selected` en Entra, por sí sola, no concede acceso a ningún sitio.
4. La creación/lectura del grant específico requiere un administrador con permiso suficiente para crear permisos de sitio. No hay conector Entra/Graph admin disponible en esta sesión; el conector SharePoint delegado no puede certificar ni conceder este grant.
5. Tras preflight PASS y grant `write` confirmado, ejecutar la aceptación controlada del writer app-only. El runner general ya está habilitado en código; no reintroducir un latch global. La ejecución Runtime y la conciliación de dominios permanecen sin aceptar hasta disponer de evidencia correlacionada.
6. Ejecutar una única traza sintética `SYNTHETIC_TEST` con UUID, `sourceMarker` explícito, SHA del commit y evidencia escalar allowlisted. Verificar respuesta de upload, GET del mismo item, SHA-256 de bytes leídos y conciliación Wix/SharePoint. No ejecutar TPV/Bookings transaccionales en esta prueba.
7. Si el writer no admite reset exacto, no borrar el archivo; dejarlo como evidencia inmutable y documentar el item ID.

Microsoft exige dos controles independientes para `Sites.Selected`: consentimiento de la aplicación y concesión explícita en el sitio. Referencias oficiales:
- [Selected permissions overview](https://learn.microsoft.com/graph/permissions-selected-overview)
- [Create site permission](https://learn.microsoft.com/en-us/graph/api/site-post-permissions)
- [Microsoft Graph permissions reference](https://learn.microsoft.com/graph/permissions-reference)
Wix:
- [List Secret Info](https://dev.wix.com/docs/api-reference/business-management/secrets/list-secret-info)
- [Velo web modules and permissions](https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/backend-code/web-modules/about-web-modules)
- [Testing code in Preview](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/testing-monitoring/testing-troubleshooting/about-testing-your-code-in-preview-mode)

## Seguridad y dictamen

No se modificaron secretos, Entra, ACL, Wix Editor, flags, cron, CMS, Bookings, TPV, Payments, AEAT ni archivos SharePoint. No se ejecutó writer Wix ni una prueba autenticada nueva.

**Dictamen: writer app-only aún no aceptado y RELEASE NO-GO.** El runner/cron están habilitados en el repositorio, pero no se ha demostrado el grant efectivo ni la ejecución desde Wix Runtime. No confundir habilitación versionada con aceptación del flujo. El estado actual acredita la presencia de nombres de secretos y una ruta física; no acredita el valor de configuración, el token actual, el grant app-only de escritura ni la ejecución autenticada.

---

