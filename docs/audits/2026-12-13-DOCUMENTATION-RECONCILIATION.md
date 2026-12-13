# Auditoría de reconciliación documental — SharePoint, M365 y accesos

**Fecha:** 2026-12-13  
**Base revisada:** `main` en `440b46f9e5666ca7f6f15db4172e68f74d918113` (PR #1290).  
**Rama de corrección:** `docs/reconcile-canonical-m365-state-20261213`.

## Resultado
Se detectaron procedimientos y guías que seguían exponiendo como válidos un sitio QA externo y la biblioteca `Documents`, pese a que la decisión vigente fija un único destino: `MarianMadridCumplimiento / MarianMadrid_RegistroFiscal`. También había diferencias entre los permisos históricos y las confirmaciones posteriores del propietario.

## Discrepancia P0 de código detectada durante la revisión
En `src/backend/exports/sharePointGraph.js`, el transporte RAW sigue configurado con `RAW_QA_SITE_ID` y `RAW_QA_DRIVE_ID` del sitio QA externo revocado y `RAW_QA_LIBRARY_NAME="Documents"`. La constante `TARGET_LIBRARY_NAME="MarianMadrid_RegistroFiscal"` corresponde a otra ruta y no corrige las constantes usadas por RAW. La documentación no modifica código funcional: esta discrepancia queda destacada como P0 para una corrección de código separada, con pruebas de contrato y CI.

## Rectificaciones aplicadas en esta rama
- `STATE-NOW.md`: nueva rectificación de autoridad, registra reconexión y aumento de permisos de ambos perfiles comunicados por el propietario, consentimiento/app-only previamente confirmado, conexiones administrativas autenticadas y distingue lo confirmado de lo pendiente de probar.
- `OPERATIONS-QUICK-REFERENCE.md`: elimina la presentación de `Documents` como biblioteca del proyecto; destaca los accesos ya confirmados y el trabajo que falta sin repetir verificaciones completadas.
- `operations/SHAREPOINT-RAW-QA-PROVISIONING.md`: retira el procedimiento operativo y los detalles ejecutables del sitio externo; conserva solo el hecho histórico y el alcance exacto del grant anterior.
- `integraciones/PLAN-EJECUCION-M365-CAPA-EXTERNA-2026-12-11.md`: retira comandos, script y pasos de provisión que inducían a ejecutar una configuración supersedida.
- `architecture/RAW-SOURCE-ACCESS-MATRIX.md`: elimina la propuesta de bibliotecas/sitios separados incompatible con el destino único y actualiza la matriz de identidades y verificaciones.
- Se preservan las auditorías fechadas como evidencia histórica; no se borran registros de acciones ya realizadas.

## Verificaciones y permisos que deben aprovecharse
1. El propietario confirmó que `admin@marianmadrid.es` y `marian@marianmadrid.onmicrosoft.com` fueron reconectados y recibieron permisos ampliados el 2026-12-13.
2. El propietario confirmó previamente consentimiento de aplicación, permisos app-only y `Sites.Selected: write`. La evidencia documentada de grant se refiere al sitio QA externo revocado; no demuestra grant sobre el sitio canónico.
3. El propietario confirmó conexiones autenticadas para Power Automate Management, Power Platform Admin V2 y SharePoint. No implica que los flujos estén desplegados.
4. Lecturas Graph anteriores resolvieron el sitio canónico, biblioteca y Drive ID, e inventariaron las ocho raíces. No repetir el descubrimiento de sitio ni recrear raíces sin evidencia de cambio.
5. El error 403 histórico se produjo en una comprobación anterior del perfil alternativo sobre el recurso QA externo. Los perfiles se reconectaron y permisos aumentaron después; solo una prueba nueva en el sitio canónico puede determinar el acceso actual.

## Pendientes reales, no duplicados
- Confirmar ACL efectiva de ambos perfiles sobre el sitio y biblioteca canónicos, con read-back por identidad.
- Confirmar grant app-only `Sites.Selected` específicamente sobre el sitio canónico.
- Confirmar ubicación y ACL del subárbol sintético dentro de la biblioteca canónica.
- Validar token y acceso desde Wix Runtime.
- Completar read-back de bytes y SHA-256 E2E.
- Inventariar flujos y connection references Power Automate mediante las conexiones administrativas ya autenticadas.
- Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true` hasta superar gates.

## Criterio de seguridad
Esta rama modifica únicamente documentación. No se cambiaron permisos, conexiones, carpetas, archivos, Wix, SharePoint, Power Automate ni datos. No se afirma que las pruebas pendientes se hayan ejecutado. Los documentos históricos conservados no son instrucciones operativas.


---

## Addendum de cierre de la discrepancia de transporte — 2026-12-13

Esta auditoría describe el corte anterior a PR #1293. Su diagnóstico P0 de
`RAW_QA_SITE_ID` / `RAW_QA_DRIVE_ID` quedó **resuelto en código** mediante
PR #1293, fusionada por squash en
`2493206648305e69bdc20925584af006264f3ce8`.

El writer RAW ahora toma `GRAPH_SITE_ID` y `GRAPH_DRIVE_ID`, valida
`MarianMadrid_RegistroFiscal` y resuelve las rutas QA dentro de la biblioteca
canónica. No reutiliza el sitio QA externo ni la biblioteca `Documents`.

La discrepancia residual ya no es de constantes del writer: es de provisión
física y seguridad del subárbol QA. El script
`scripts/m365/Provision-MarianaMadridRawQaTree.ps1` fue corregido en la rama
`fix/canonical-qa-sharepoint-schema` para usar Site ID/Drive ID canónicos y
las cuatro raíces QA y once destinos terminales mensuales de [QA-TESTING-POLICY](../QA-TESTING-POLICY.md). La ejecución
en tenant, la lectura de vuelta, las ACL únicas y el grant app-only del sitio
canónico siguen pendientes hasta obtener evidencia directa.

Los datos históricos de esta auditoría se conservan como evidencia del estado
anterior; no deben interpretarse como descripción del código vigente.
