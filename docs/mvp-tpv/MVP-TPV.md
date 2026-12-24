# MVP TPV — estado de aceptación

**Corte:** 2026-12-24 · **base de esta actualización:** `3c0a9eb3353b20a574cb1bd545b8a5e8fcd9a81a` (PRs #1746/#1747 documentales); base funcional de código: `d63053884cbd16fb2a843727118cdead751c2a9f`.
**Entrega:** **NO-GO**. No existe evidencia de ejecución autenticada en Wix Runtime ni read-back asociado al SHA actual.

## Diez criterios simultáneos

| # | Criterio | Estado verificado | Evidencia / límite |
|---:|---|---|---|
| 1 | E2E read-only Wix Test Site PASS | NOT RUN | El workflow manual no se ha despachado; no hay artefacto Runtime. |
| 2 | E2E write con `QA-` y read-back PASS | BLOCKED | Test Site comparte CMS LIVE; el workflow TPV disponible es read-only. |
| 3 | Prefijo `QA-` obligatorio en backend | PARTIAL | `qaRecordMarker.js` está integrado y `registrarVentaCore` resuelve el marcador; obligatoriedad global y Runtime no acreditados. |
| 4 | Permisos nativos por webMethod: Member pasa / no-Member falla | NOT MET AS WRITTEN | Los WebMethods TPV usan `Permissions.Anyone` como transporte y guards de rol en backend; no equivale a permisos nativos `SiteMember`/`Admin`. |
| 5 | Idempotencia por `_id` único y concurrencia | PARTIAL | Venta usa idempotencyKey como `TransaccionesTPV._id`, lectura fuerte y replay fingerprint; no se ha acreditado `ProcessedEvents` ni concurrencia Runtime. |
| 6 | `onMessage`/`postMessage` con origen validado | PARTIAL / PLATFORM LIMIT | El bridge valida source, nonce, bridgeId y correlación; Wix `HtmlComponent.onMessage` expone `event.data`, no un `event.origin` autenticable. |
| 7 | Backend ≤500 líneas | NOT MET | `src/backend/tpv/tpvVentas.web.js` tiene 1.664 líneas por sí solo. No refactorizar antes de E2E de referencia. |
| 8 | Un solo flag `WIX_TPV_E2E_MODE` | NOT VERIFIED | Falta inventario reproducible de referencias de código y workflows. |
| 9 | Onboarding nuevo dev ≤30 min | NOT VERIFIED | No se ha ejecutado una prueba cronometrada. |
| 10 | README ≤20 líneas por módulo | PARTIAL | README backend y TPV reducidos en esta rama; falta comprobar todos los módulos/servicios dentro del alcance. |

## Entorno y seguridad

- GetSiteContext actualizado el 2026-12-24 07:25 confirma MARIAN MADRID Draft, Editor clásico y Velo activo; no confirma qué código está publicado ni sincronizado con el Editor.
- El destino QA declarado es `https://www.marianmadrid.es/?rc=test-site`; el CMS propio es LIVE compartido. `rc=test-site` no aísla escrituras.
- El workflow autenticado TPV está fijado a `WIX_TPV_E2E_MODE=read-only`. No se han ejecutado ventas, reservas, pagos, escrituras de negocio ni notificaciones.
- AEAT sigue en `TEST_EXTERNAL`; producción no aprobada, escrituras fiscales y comunicaciones externas desactivadas. `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- SharePoint Sync permanece deshabilitado/fail-closed. No se ha ejecutado upload ni avance de cursores.

## Criterio de cierre

No declarar MVP ni GO hasta demostrar E2E read-only autenticado, autorización real con perfiles, persistencia/idempotencia y conciliación. Las escrituras QA requieren un entorno y efectos externos contenidos y autorización específica. No publicar ni activar pagos reales/AEAT.