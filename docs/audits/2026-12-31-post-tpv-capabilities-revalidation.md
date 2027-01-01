> **SNAPSHOT HISTÓRICO — 2026-12-31:** las invariantes y ausencia de escrituras de esta auditoría son ciertas para el corte documentado, no describen la autorización posterior del writer SharePoint general. Consultar [STATE-NOW](../STATE-NOW.md) para el estado actual.

# Revalidación GitHub y Wix — 2026-12-31 (post TPV capabilities)

## Baseline GitHub

- `main`: `12495ad222f637987e48ce63c731685bba47663e`.
- PR abiertas: 0 tras #2289 y #2288.
- Issues abiertas: 32 en la lectura del corte.
- Release: NO-GO.

## PR #2288 — capacidades TPV explícitas

- Fusionada por squash en el HEAD actual.
- Backend expone capacidades presentacionales calculadas desde identidad y rol canónicos.
- Widget TPV usa las capacidades para la visibilidad/habilitación de apertura, ventas, movimientos, devoluciones, auditoría, exportaciones y Cierre Z.
- Cada WebMethod mantiene autorización independiente en backend; el payload de capacidades no es una frontera de seguridad.
- CI PR head final `4a99670cd425c589c5fa7ea33849373f3a0957b1`: Backend offline quality gates SUCCESS (run 52891228613); Wix platform guards SUCCESS (run 52891228639).
- CI main exact HEAD `12495ad222f637987e48ce63c731685bba47663e`: Backend offline quality gates SUCCESS (run 52891456769); Wix platform guards SUCCESS (run 52891456743).
- La primera iteración falló dos aserciones obsoletas de Layer 1 y otra aserción obsoleta en Layer 2. Se actualizaron los tests para reflejar `CONTROL_CAPABILITY_BY_ID` y `canOperateTpv`; los nuevos checks pasaron antes del merge.

## Wix — estado del sitio

GetSiteContext para Marian Madrid Peluquería y Estética devuelve:
- Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`.
- Estado Draft, Editor clásico, Velo enabled, Premium, EUR, Europe/Madrid.
- Wix Bookings, Forms & Payments, Members Area, Payments y Stores Catalog V3 instalados.
- No se publicó ni se modificó configuración, CMS, reservas, pagos, stock, perfiles, automatizaciones ni secretos.

## Issue #520 — automatizaciones

- Revisión de docs oficiales Automations API: Query/Get exponen el estado actual `configuration.status`, pero el estado no acredita el resultado de ejecuciones pasadas.
- La documentación oficial dice que el `activationId` y resultados se consultan en el run log / activity view del Dashboard. No se encontró endpoint público de lectura de historial.
- No se llamaron Run Automation, Test Automation ni Rerun Activation: son ejecuciones/mutaciones y Test Automation ejecuta acciones reales.
- Se añadió comentario a #520 indicando que el siguiente paso es inspección manual del Activity/Run log del Dashboard, capturando solo metadatos de ejecución, sin payloads personales.
- No se dispararon automatizaciones ni se modificó ningún estado.

Fuentes:
- https://dev.wix.com/docs/api-reference/business-management/automations/skills/automations-activation-status
- https://dev.wix.com/docs/api-reference/business-management/automations/triggers/triggered-events/introduction

## Protección de main

- Consulta de branch protection devuelve HTTP 403 `Resource not accessible by integration`.
- No se ha podido certificar ni configurar branch protection. Issue #210 sigue abierta. Los checks SUCCESS no prueban que estén configurados como requeridos.

## Invariantes

- `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, `PRODUCTION_APPROVED=false`, entorno permitido solo `TEST_EXTERNAL`.
- `SHAREPOINT_SYNC_CONFIG.ENABLED=false`, `EXECUTION_TRACES_SYNC_ENABLED=false`.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- No hubo escrituras en Wix, CMS, pagos, reservas, caja, stock, automatizaciones, SharePoint ni publicación.

## Conclusión

GitHub vuelve a quedar sin PR abiertas y con Backend + Wix platform guards en SUCCESS sobre el HEAD actual. La aceptación Runtime sigue pendiente; RELEASE permanece NO-GO. La siguiente prioridad requiere entorno de pruebas realmente aislado y lectura manual de los run logs Wix, sin ejecutar efectos externos.
