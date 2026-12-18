# Release readiness — 2026-12-18

**Base de main:** `6bf1a51c02f5b1d514218177544d2e7a7584455f`.  
**Veredicto:** **NO-GO**. No autoriza publicación Wix, producción, pagos reales, notificaciones, escritores fiscales ni activación automática de Power Automate.

## Gates de código y configuración

| Control | Estado en main |
|---|---|
| Latches globales `RAW_SOURCE_CAPTURE_MODE` y `EXTERNAL_INTEGRATION_READ_ONLY` | Retirados |
| Módulo temporal `rawCaptureWindow.web.js` | Retirado |
| `FISCAL_EXTERNAL_INTEGRATION_READ_ONLY` | `true` |
| `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED` | `false` |
| `AEAT_TPV_FISCAL_WRITES_ENABLED` | `false` |
| `LEGACY_CAJAS_FISCAL_WRITES_ENABLED` | `false` |
| `STAFF_CLOCKING_CONFIG.WRITES_ENABLED` | `false` |
| `BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED` | `false` |
| RAW delivery | `GRAPH_QA_DELIVERY_ENABLED` y `EXPORT_TARGET_MODE="QA_SINTETICO"`; no equivalen a aprobación de producción |
| Endpoint `get_rawSourceReconcile` | Implementado en main; secreto y prueba Test Site pendientes |

## Evidencia física M365

- Cuatro listas `MM_Integration*` creadas, alineadas 1:1 con SCHEMAS, cuatro índices únicos y herencia rota.
- Diez particiones `2026/12` presentes y vacías.
- Diez particiones `2027/01` pendientes.
- Flujos Power Automate antiguos eliminados.
- Hardening pendiente: `Wix_AppendOnly_SinBorrado`, retirada de `write` a Integrantes en raíz/01–04/06, versionado 500, NoCrawl, MFA y Break Glass.
- Los flujos PA-01..PA-05 deben construirse/revisarse dentro de Solución y mantenerse OFF. PA-02 requiere Premium para HTTP; en Business Standard + Power Automate Free queda en `SHAREPOINT_OBSERVATION_ONLY` y la paridad se realiza con `verifyRawSourceParity` desde Zona Marian a 0 €.

## Evidencia Wix

- Cinco HTML `#html*.txt` actualizados manualmente en Editor Draft.
- 24/24 servicios duales verificados en `ServiciosCatalogo`.
- Seis secretos `MM_GRAPH_*` presentes por nombre.
- Pendiente cargar `MM_FISCAL_ISSUER_CONFIG` (12 claves) y `MM_RAW_RECONCILE_API_TOKEN`.
- Pendiente verificar `/confirmacion-reserva` si se configura como retorno directo Cart V2.
- Pendiente ejecutar `wix-preview-sandbox-tpv.yml`: `read-only` y, después, `e2e` autorizado con datos sintéticos y efectos externos protegidos.

## GitHub

PR #1475 continúa en curso y fuera del alcance de esta PR documental. La PR documental no modifica `src/`, no modifica PR #1475 y no cambia gates de release.

## Condición de salida

No cambiar a GO hasta verificar Test Site E2E, read-back de Runtime/CMS, permisos SharePoint/Entra, endpoint/token, PA, conciliación, ausencia de efectos externos no autorizados y aceptación fiscal/operativa aplicable. CI documental u offline no sustituye estos gates.
