> **RETIRADO / SUPERSEDIDO — 2026-12-22:** no ejecutar instrucciones de este documento que reactiven RawSourceOutbox, dispatch/captura RAW, recovery, parity o flujos PA-RAW. El propietario ordenó eliminar ese circuito. La fuente son las colecciones Wix originales y el exportador directo Wix/Graph está pendiente; SharePoint debe recibir copias fieles sin write-back. Power Automate solo alertas/conciliación. La última lectura live encontró RawSourceOutbox aún presente con 0 filas; su borrado físico/read-back está pendiente. Ver STATE-NOW y WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE.

# Registro histórico revocado — provisión SharePoint QA externa

**HISTÓRICO — NO EJECUTAR**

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
- El latch global `EXTERNAL_INTEGRATION_READ_ONLY` fue retirado de main; no asumir que protege el writer. El camino predeterminado de captura RAW no persiste porque falta el adaptador Outbox. No realizar escrituras; consultar [REQUIREMENT-TRACEABILITY](../REQUIREMENT-TRACEABILITY.md#6-m365-raw-hallazgo-de-wiring-y-bloqueo-de-persistencia) y [STATE-NOW](../STATE-NOW.md) antes de cualquier intervención.
- No ejecutar el antiguo script de aprovisionamiento ni los comandos descritos en versiones históricas de este documento.

Para el estado actual consultar [STATE-NOW](../STATE-NOW.md), [guía operativa](../OPERATIONS-QUICK-REFERENCE.md) y [auditoría de reconciliación](../audits/2026-12-13-DOCUMENTATION-RECONCILIATION.md).
