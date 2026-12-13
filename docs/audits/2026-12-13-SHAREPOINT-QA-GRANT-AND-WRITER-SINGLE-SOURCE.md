> **RECTIFICACIÓN VIGENTE — 2026-12-13:** este documento contiene observaciones históricas del sitio QA externo `marianmadrid-QA-Sintetico-Integraciones/Documents`. Ese recurso está revocado para este proyecto. El único destino es `MarianMadridCumplimiento/MarianMadrid_RegistroFiscal`. No ejecutar procedimientos ni reutilizar IDs, rutas, grants o errores 403 de aquel recurso. El propietario comunicó posteriormente que ambos perfiles SharePoint fueron reconectados y sus permisos ampliados. Ver [STATE-NOW](../STATE-NOW.md) y [auditoría de reconciliación](2026-12-13-DOCUMENTATION-RECONCILIATION.md). El contenido que sigue se conserva exclusivamente como evidencia del corte histórico indicado.

---

# Revalidación del sitio QA, grant Graph y escritor único — 2026-12-13

## Alcance y evidencia

Esta actualización separa el sitio QA recién autorizado del sitio histórico de cumplimiento. Se basa en:
- concesión ejecutada por el propietario mediante Microsoft Graph PowerShell;
- lectura posterior `Get-MgSitePermission -SiteId $qa`;
- consultas delegadas del conector SharePoint al sitio QA;
- inspección del código versionado en `main` tras el merge de PR #1236.

No se leyeron valores de secretos, no se cambió Wix, no se modificaron flujos y no se realizó ninguna escritura de archivos en SharePoint.

## Sitio QA aislado y permiso de aplicación

- Sitio: `marianmadrid-QA-Sintetico-Integraciones`.
- URL: `https://marianmadrid.sharepoint.com/sites/marianmadrid-QA-Sintetico-Integraciones`.
- Site ID: `marianmadrid.sharepoint.com,88e0cd3b-cb87-4d13-bc20-18255b5b1378,65ce9319-d152-4a7a-a7ab-a02807e5f2cd`.
- Aplicación: `wix-marianmadrid-capa3-sync`.
- Client ID: `7f2fe5bf-b5b2-483a-bafd-d3479e11ffef`.
- Grant devuelto por `New-MgSitePermission`: ID `aTowaS50fG1zLnNwLmV4dHw3ZjJmZTViLWJiYjItNDgzYS1iYWZkLWQzNDc5ZTExZmZAZjE1MjRkNGUtODUwOS00ZTI1LWIyODAtZGM2OWQzMzhjMWY1`.
- Read-back de `Get-MgSitePermission`: `GrantedToIdentitiesV2.Application.Id` coincide exactamente con el Client ID; `DisplayName` coincide; `Roles` contiene `write`.

**Resultado:** grant app-only `Sites.Selected` con rol `write` confirmado para este sitio QA. Esta evidencia no acredita acceso a otro sitio ni prueba que Wix haya obtenido un token o realizado una operación de escritura.

## Biblioteca del sitio QA

La enumeración delegada del sitio QA devolvió una sola biblioteca:
- Nombre: `Documents`.
- Drive ID: `b!O83giIfLE028IBglW1sTeBmTzmVS0XpKp6ugKAfl8s3JFRsIu5KES6utdGeLriaC`.
- Contenido de la raíz: vacío en la consulta realizada.

No existe en este sitio QA una biblioteca `MarianMadrid_RegistroFiscal`. No se creó una biblioteca ni carpetas durante esta intervención.

## Separación respecto al sitio histórico

El sitio `MarianMadridCumplimiento` y su biblioteca `MarianMadrid_RegistroFiscal` son recursos distintos. La concesión de este documento se hizo exclusivamente en el sitio QA aislado; no debe interpretarse como grant en el sitio de cumplimiento ni como autorización para escribir en su biblioteca fiscal.

## Revisión del código y bloqueo de integración

En el HEAD revisado:
- `src/backend/exports/sharePointGraph.js` fija `TARGET_LIBRARY_NAME = "MarianMadrid_RegistroFiscal"`.
- `src/backend/exports/sharePointGraph.js` antepone `_QA_SINTETICO` a la ruta del writer raw y comprueba que el drive configurado tenga el nombre de biblioteca anterior.
- `src/backend/exports/rawSourceWriter.js` solo acepta `environment === "synthetic-qa"`, requiere un adaptador outbox con reserva idempotente y registro de entrega, y solo marca entregado cuando el transporte devuelve `readBackVerified === true`.
- `uploadAndVerifyRawSourceArtifact` resuelve la carpeta QA ya provisionada; no crea la jerarquía raw. La función trimestral heredada usa una ruta diferente y no debe reutilizarse como capturador raw.
- Los IDs de sitio y drive se obtienen de Wix Secrets Manager mediante `MM_GRAPH_SITE_ID` y `MM_GRAPH_DRIVE_ID`. Sus valores no se han leído ni cambiado en esta intervención.
- `EXTERNAL_INTEGRATION_READ_ONLY=true` bloquea el transporte raw antes de autenticarse y escribir.
- El sitio QA actual solo ofrece la biblioteca `Documents`, mientras el transporte exige `MarianMadrid_RegistroFiscal`. Por tanto, conceder el permiso no basta para que el writer actual funcione con este sitio.

**Conclusión técnica:** no modificar únicamente el nombre de biblioteca ni reutilizar los secretos existentes. Hace falta un perfil QA explícito y aislado (siteId + driveId + nombre esperado de biblioteca), junto con una ruta física QA compatible y una habilitación manual temporal del transporte. Debe mantenerse separado del perfil productivo.

## Decisión de arquitectura — escritor único

Decisión del propietario:
- Wix es el único escritor directo de datos/artefactos en SharePoint mediante Microsoft Graph.
- Power Automate se limita a alertas y conciliación; no debe duplicar las escrituras que realiza Wix.
- `FLUJO CIERRE Z DIARIO` y `FLUJO REGISTRO CONTA` permanecen desactivados hasta auditar sus acciones y demostrar que no escriben datos ya gestionados por Wix.

No se inspeccionaron ni activaron flujos Power Automate en esta intervención. La decisión arquitectónica no acredita que el tenant ya esté configurado conforme a ella.

## Próximos gates verificables

1. Configurar en Wix un perfil de secretos QA con el Site ID y Drive ID anteriores, sin sobrescribir ni reutilizar el perfil productivo.
2. Decidir si se crea una biblioteca QA dedicada o si se adapta el writer para usar explícitamente `Documents`; la opción elegida debe quedar limitada al sitio QA.
3. Provisionar la jerarquía exacta exigida por `rawSharePointRouting.js` bajo una raíz QA aislada y verificar cada carpeta/ACL antes de escribir.
4. Revisar el adaptador CMS/outbox real, su idempotencia y el caller administrativo; no basta con que el helper puro exista.
5. Habilitar temporalmente el transporte sintético solo tras verificar el commit desplegado en Wix Draft/Preview y la configuración QA.
6. Ejecutar una única entrega sintética manual, create-only, con read-back y SHA-256 coincidente; comprobar el ledger de entrega y el replay idempotente.
7. Retirar la bandera de entrega y confirmar que vuelve a bloquear.
8. Mantener cron, automatizaciones y producción desactivados hasta aceptación separada.

## Estado

- Grant de aplicación en sitio QA: **CONFIRMADO por PowerShell y read-back**.
- Biblioteca QA `Documents` y raíz vacía: **CONFIRMADO por conector delegado**.
- Grant en sitio histórico de cumplimiento: **NO INFERIDO / NO VERIFICADO por esta concesión**.
- Configuración de secretos Wix apuntando al sitio QA: **NO COMPROBADA**.
- Jerarquía física raw QA: **NO CREADA**.
- Token app-only obtenido desde Wix: **NO COMPROBADO**.
- Writer raw desde Wix Runtime, read-back y SHA-256: **NO EJECUTADOS**.
- Power Automate solo alertas/conciliación: **DECISIÓN APROBADA; CONFIGURACIÓN TENANT NO AUDITADA**.
- `EXTERNAL_INTEGRATION_READ_ONLY=true`: **MANTENER**.
- Producción y automatización: **NO-GO**.

## Addendum vinculante — revalidación posterior a PR #1245 (2026-12-13)

Este addendum supersede las conclusiones de implementación del apartado «Revisión del código y bloqueo de integración» y el estado de «Próximos gates» de este documento, que corresponden a un corte anterior a PR #1245.

- HEAD actual revisado: `8e20469d3fe6ba0b4b1eea2a535aa9a276e15646`.
- `src/backend/exports/sharePointGraph.js` contiene dos transportes separados. El transporte C3 heredado conserva `TARGET_LIBRARY_NAME = "MarianMadrid_RegistroFiscal"` y usa el perfil de secretos C3. El transporte RAW `uploadAndVerifyRawSourceArtifact` usa constantes independientes `RAW_QA_SITE_ID`, `RAW_QA_DRIVE_ID` y `RAW_QA_LIBRARY_NAME = "Documents"`; no consume `MM_GRAPH_SITE_ID` ni `MM_GRAPH_DRIVE_ID` del perfil C3.
- El transporte RAW exige `environment === "synthetic-qa"`, checksum SHA-256 previo, allowlist de rutas, `EXTERNAL_INTEGRATION_READ_ONLY` desactivado, bandera `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY=true`, token app-only, resolución de carpetas ya existentes, creación de archivo con `conflictBehavior=fail` y read-back SHA-256. Devuelve `readBackVerified: true` solo tras coincidencia.
- El código y el test contractual `raw Graph writer is pinned to the dedicated QA site and Documents drive` confirman que el nombre correcto de la biblioteca QA es `Documents`. Por tanto, la afirmación anterior de que el writer RAW exige `MarianMadrid_RegistroFiscal` queda obsoleta; esa biblioteca corresponde al transporte C3 del sitio histórico.
- `rawSourceWriter.js`, `rawSourceOutbox.js` y `rawSourceRecovery.js` existen en el HEAD. La outbox usa reservas deterministas y recibos separados; no se ha demostrado ejecución Runtime.
- Wix CMS consultado en vivo devuelve 44 colecciones y no incluye `RawSourceOutbox`. `RegistroIntegracion` y `AeatFiscalOutbox` no deben reutilizarse.
- El árbol QA de SharePoint está documentado como provisionado; el conector de esta sesión no pudo reabrir el sitio QA (HTTP 403). La lectura del sitio histórico devolvió `roles: []`, por lo que la ACL efectiva sigue sin verificarse.

**Estado corregido:** el bloqueo ya no es la discrepancia de nombre de biblioteca del código RAW. Los bloqueos son el acceso/read-back QA desde identidad autorizada, la colección CMS ausente y su destino Wix aún no decidido, la autenticación app-only desde Wix Runtime, ACL/retención y E2E. `EXTERNAL_INTEGRATION_READ_ONLY=true` permanece activo; no se ejecutó ninguna escritura.


## Addendum — current Wix CMS and target identity reconciliation (2026-12-13)

- The earlier Wix CMS statement that RawSourceOutbox was absent is superseded: later authenticated Get Data Collection returned revision 16; strong query returned zero items. PR #1323 merged the physical field mapping; Runtime insert/read-back remains untested.
- The current SharePoint connector can enumerate the canonical MarianMadrid_RegistroFiscal library and all eight roots. This does not prove that the Graph writer uses that library.
- The code path reads SECRETS.GRAPH_SITE_ID and SECRETS.GRAPH_DRIVE_ID. Their deployed Wix Runtime values have not been read. The contract test's QA-site/Documents expectation is a code-level assertion, not proof of actual secret values or live target.
- The separate QA site grant previously documented must not be assumed to apply to MarianMadridCumplimiento. The canonical site app-only grant and token acquisition from Wix Runtime remain unverified.
- No SharePoint files, ACLs, secrets or Wix records were changed by the later read-only checks.
