> **WORKFLOW RETIRADO Y DOCUMENTO HISTÓRICO.** No ejecutar ni configurar este preflight RAW. Las rutas y latches descritos aquí pertenecen al diseño anterior; la nueva arquitectura se rige por el contrato Wix→SharePoint 2026-12-22. No reactivar _QA_SINTETICO ni el cron legacy.

# GitHub Actions — preflight SharePoint QA retirado

> **RETIRADO — 2026-12-17. NO EJECUTAR.** El workflow de preflight heredado dependía del aprovisionador de rutas _QA_SINTETICO. Ese árbol fue eliminado y el workflow está retirado como no-op. No configurar sus secretos, no activar el workflow ni reconstruir carpetas QA.

La auditoría vigente debe ser GET-only y consultar directamente la biblioteca canónica MarianMadrid_RegistroFiscal. El destino RAW no lleva prefijo QA; las rutas las define src/backend/exports/rawSharePointRouting.js. La ruta laboral es 07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM. No se crean particiones año/mes automáticamente.

Para el diseño PA-01..PA-05, consultar [POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md](architecture/POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md). Para el estado físico, consultar [STATE-NOW.md](STATE-NOW.md).

No confundir el estado de conexión de Power Automate en el tenant con la disponibilidad de herramientas de administración de flows en esta sesión. El inventario/definición real de flujos y el endpoint Wix GET-only de Outbox siguen pendientes.

Los latches globales `RAW_SOURCE_CAPTURE_MODE` y `EXTERNAL_INTEGRATION_READ_ONLY` fueron retirados de main; no citarlos como gates efectivos. La ruta predeterminada de captura RAW no persiste porque `rawSourceWriter.js` no inyecta el adaptador Outbox requerido por el core. Mantener el writer sin conexión operativa hasta resolver los gates de [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md#6-m365-raw-hallazgo-de-wiring-y-bloqueo-de-persistencia). RELEASE permanece NO-GO.
