# ADR-2026-12-08 — Capa 3: transporte Graph directo y permiso acotado al sitio

- **Estado:** Aprobado para la PoC sintética; sin autorización para producción.
- **Fecha:** 2026-12-08.
- **Rama:** `feat/capa3-sharepoint-auto-sync`.
- **Contexto:** [estado corregido de la integración](../integraciones/CAPA3-SHAREPOINT-IMPLEMENTATION-STATE-2026-12-08.md).

## Contexto

El backend Wix prepara un artefacto de Capa 3 y necesita transportarlo a la biblioteca real `MarianMadrid_RegistroFiscal`. La aplicación Entra `wix-marianmadrid-capa3-sync` dispone del permiso de aplicación `Sites.Selected` con consentimiento administrativo. Ese permiso por sí solo no habilita el acceso al sitio: requiere además una concesión explícita sobre el recurso.

La evidencia de Microsoft Graph confirma que crear la concesión de sitio requiere el scope delegado `Sites.FullControl.All`; el rol que se debe otorgar a la aplicación runtime es una decisión separada y puede limitarse a `write`. Este scope administrativo no se añadirá a la aplicación runtime Wix. La documentación oficial de Graph explica los permisos seleccionados y el endpoint de creación de permisos [1] [2].

Los recursos objetivo comprobados son tenant `f1524d4e-8509-4e25-b280-dc69d338c1f5`, site collection `d79a8c74-095b-47b0-b8ff-cf7b7160474b`, web `bd23dc90-bba6-4657-a380-0db8d163f1ba`, list `e5041520-5d71-46fa-9553-cb2c74faaf01` y drive específico de RegistroFiscal devuelto por `lists/{listId}/drive`. Wix Secrets API confirmó internamente la coincidencia con `MM_GRAPH_DRIVE_ID`; no se documenta aquí ningún valor secreto.

## Decisiones

1. **Transporte:** Wix backend llamará directamente a Microsoft Graph para la carga y la lectura posterior. Power Automate no será un segundo transporte ni una fuente de verdad en esta PoC.
2. **Ámbito de app runtime:** mantener `Sites.Selected`; se verificó la concesión `write` de `wix-marianmadrid-capa3-sync` en la site collection indicada. No conceder permisos amplios de sitio a la aplicación runtime.
3. **Ámbito temporal de administración:** `Sites.FullControl.All` delegado se usó únicamente en Graph Explorer para crear/verificar la concesión. Revisar y revocar su consentimiento desde el service principal de Graph Explorer si ello no altera permisos de la app Wix. El grant de Wix es independiente y debe permanecer intacto.
4. **Contención:** el código de la rama permite únicamente el destino `_QA_SINTETICO`, rechaza filas que no porten el marcador de prueba y crea archivos nuevos sin sobrescribir. No habilitar una ruta productiva en este cambio.
5. **Integridad:** considerar entrega verificada solo tras lectura de vuelta de bytes y SHA-256 coincidente. La escritura de archivo no sustituye el PATCH/read-back de metadatos; este se implementará tras consultar el esquema real completo.
6. **Credenciales:** emplear únicamente Wix Secrets Manager con nombres canónicos `MM_GRAPH_TENANT_ID`, `MM_GRAPH_CLIENT_ID`, `MM_GRAPH_CLIENT_SECRET`, `MM_GRAPH_SITE_ID` y `MM_GRAPH_DRIVE_ID`. Los secretos aún no existen en Runtime; sus valores no se guardarán en el repositorio, CMS ni logs.
7. **Estado de salida:** `TipoDocumento` es Choice, con `FillInChoice=false`; `ACCOUNTING_QUARTERLY` no es una opción. No usar `EstadoEnvioAEAT` como sustituto para un paquete interno. Antes de implementar metadatos, leer todos los campos y tipos por GET y mapear solo valores permitidos.

## Consecuencias

La solución reduce el alcance de acceso de la aplicación Wix y conserva una ruta reversible para QA. La primera carga E2E está bloqueada hasta verificar el grant, configurar de forma segura las credenciales, leer el esquema completo de la biblioteca y probar el flujo en Runtime. El código y las pruebas offline no acreditan que SharePoint esté conectado.

La biblioteca histórica no se moverá, renombrará ni limpiará; no se alterará ningún ledger append-only. No se programará ni ejecutará un cron productivo en esta fase.

## Evidencia de implementación

El merge y las pruebas offline están publicados como commit `66562e1297bcaa545b9b64df52e02efa05e5468a` en `feat/capa3-sharepoint-auto-sync`. Las suites focalizadas pasaron 62/62 con el loader del proyecto. La restricción QA y el checksum se prueban en `src/backend/tests/sharePointGraph.contract.test.mjs`; el outbox append-only y la paginación se prueban en `src/backend/tests/integrationOutbox.contract.test.mjs`. No hay ejecución de Runtime ni archivo remoto creado.

## Actualización de evidencia — 2026-12-09

Graph Explorer devolvió el grant `write` específico para la app Wix en el sitio configurado. Un GET a la biblioteca confirmó el drive específico; la Wix Secrets API comparó internamente el identificador configurado sin mostrarlo. Se leyó una parte del esquema de columnas. No se escribió ningún archivo o metadato y no hubo ejecución Wix Runtime/E2E. El consentimiento delegado temporal de Graph Explorer queda pendiente de revisión/revocación separada.

## Referencias

[1]: https://learn.microsoft.com/en-us/graph/api/site-post-permissions?view=graph-rest-1.0 "Microsoft Graph create site permission"
[2]: https://learn.microsoft.com/en-us/graph/permissions-selected-overview "Microsoft Graph selected permissions overview"
[3]: https://learn.microsoft.com/en-us/graph/api/listitem-update?view=graph-rest-1.0 "Microsoft Graph update list item fields"
