# Contrato histórico retirado — anotaciones E2E en colección CMS

**Estado actual verificado: RETIRADO / NO EXISTE EN WIX LIVE (2026-12-28).** Este documento conserva el contexto histórico de una propuesta anterior; no describe el estado operativo vigente.

## Verificación actual

- La consulta Wix Data API a la colección `QAE2ESimulaciones` devolvió `WDE0025: The QAE2ESimulaciones collection does not exist`.
- La ruta de código `src/backend/qaE2eAnnotations.web.js` no existe en la rama `main` consultada.
- No se debe recrear la colección, restaurar el WebMethod ni crear una colección o biblioteca QA paralela.
- Las referencias históricas a anotaciones E2E, su writer, cleanup o sincronización Graph no son autorización ni evidencia de que esos componentes estén activos.

## Sustitución vigente

El propietario ordenó preparar anotaciones y simulacros TPV con código operativo, manteniendo AEAT bloqueado y pagos simulados. No ejecutar apertura/cierre de caja, ventas, pagos, movimientos, Ticket X/Z ni devoluciones sin alcance expreso. Los nuevos marcadores serán `PRUEBA-AAAAMMDD-XXXXXXX`; se conserva compatibilidad con `QA-...` histórico y la generación automática permanece deshabilitada.

La evidencia sintética de SharePoint puede registrarse mediante el conector delegado de Marian Madrid, autorizado el 2026-12-29 como escritor exclusivo de anotaciones en `MarianMadrid_RegistroFiscal/08_Auditoria_y_Trazabilidad`. La primera anotación fue creada y leída de vuelta. Este mecanismo no escribe CMS ni sustituye el writer app-only de Wix para sincronización de datos de negocio.

No existe un writer CMS de anotaciones no transaccionales en el contrato actual. No usar escrituras CMS directas, `ControlOperativo` ad hoc ni writers retirados. No crear `QAE2ESimulaciones`, colecciones QA ni rutas paralelas.

Ver el runbook vigente: [TPV-MANUAL-SIMULATION-RUNBOOK.md](../TPV-MANUAL-SIMULATION-RUNBOOK.md) y la política: [QA-TESTING-POLICY.md](../QA-TESTING-POLICY.md).
