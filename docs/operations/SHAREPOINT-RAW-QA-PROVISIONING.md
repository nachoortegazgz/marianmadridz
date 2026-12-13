# Registro histórico revocado — provisión SharePoint QA externa

<badge>HISTÓRICO — NO EJECUTAR</badge>

**Estado:** destino revocado el 2026-12-13. Este archivo ya no es un runbook ni una especificación de infraestructura vigente.

## Rectificación vinculante
El sitio `marianmadrid-QA-Sintetico-Integraciones` y su biblioteca `Documents` NO pertenecen al destino autorizado del proyecto. No se debe utilizar, consultar como destino actual, ampliar, borrar ni replicar su árbol como parte de esta integración.

Destino único: [MarianMadridCumplimiento](https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento) / biblioteca `MarianMadrid_RegistroFiscal`. La separación QA/desarrollo debe definirse dentro de ese sitio y biblioteca, con rutas y ACL aprobadas, sin crear otro sitio o biblioteca.

## Evidencia histórica que se conserva
El registro anterior documentó creación de carpetas en el sitio externo y un grant app-only `Sites.Selected: write` para ESE sitio. Esa evidencia:
- solo se refiere al sitio QA externo;
- no concede ni demuestra permisos sobre `MarianMadridCumplimiento`;
- no demuestra token desde Wix Runtime ni E2E;
- no autoriza el uso actual del árbol externo.

El registro histórico también consignó una respuesta 403 de `marian@marianmadrid.onmicrosoft.com` en ese recurso. El propietario comunicó posteriormente que ambos perfiles SharePoint fueron reconectados y sus permisos aumentados. El 403 no debe tratarse como bloqueo vigente sin una nueva prueba en el sitio canónico.

## Estado vigente y siguientes verificaciones
- Consultar permisos efectivos de `admin@marianmadrid.es` y `marian@marianmadrid.onmicrosoft.com` en el sitio canónico.
- Verificar por separado el grant app-only `Sites.Selected` sobre el sitio canónico.
- Acordar y comprobar el subárbol sintético dentro de `MarianMadrid_RegistroFiscal`.
- Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true` hasta superar E2E y read-back SHA-256.
- No ejecutar el antiguo script de aprovisionamiento ni los comandos descritos en versiones históricas de este documento.

Para el estado actual consultar [STATE-NOW](../STATE-NOW.md), [guía operativa](../OPERATIONS-QUICK-REFERENCE.md) y [auditoría de reconciliación](../audits/2026-12-13-DOCUMENTATION-RECONCILIATION.md).
