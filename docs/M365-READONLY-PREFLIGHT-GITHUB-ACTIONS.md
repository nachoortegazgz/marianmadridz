> **Rectificación — 2026-12-22:** este workflow heredado y sus instrucciones de aprovisionamiento QA están retirados; no despacharlo ni recrear `_QA_SINTETICO`. RawSourceOutbox y su circuito fueron retirados (PR #1584). PR #1597 integró un motor incremental y `runSharePointSyncDryRun` para ocho dominios, pero el flag normal sigue `ENABLED=false`; el dry-run requiere lectura Wix y crea/libera un lock en `ControlOperativo`, por lo que no es estrictamente read-only y requiere autorización antes de Runtime. No hay upload/read-back E2E ni mapping legal aprobado. Ver [STATE-NOW](STATE-NOW.md). Power Automate solo alertas/conciliación.

# GitHub Actions — preflight SharePoint QA retirado

> **RETIRADO — 2026-12-17. NO EJECUTAR.** El workflow de preflight heredado dependía del aprovisionador de rutas _QA_SINTETICO. Ese árbol fue eliminado y el workflow está retirado como no-op. No configurar sus secretos, no activar el workflow ni reconstruir carpetas QA.

La auditoría vigente debe ser GET-only y consultar directamente la biblioteca canónica MarianMadrid_RegistroFiscal. El destino RAW no lleva prefijo QA; las rutas las define src/backend/exports/rawSharePointRouting.js. La ruta laboral es 07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM. No se crean particiones año/mes automáticamente.

Para el diseño PA-01..PA-05, consultar [POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md](architecture/POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md). Para el estado físico, consultar [STATE-NOW.md](STATE-NOW.md).

No confundir el estado de conexión de Power Automate en el tenant con la disponibilidad de herramientas de administración de flows en esta sesión. El inventario/definición real de flujos y el endpoint Wix GET-only de Outbox siguen pendientes.

El workflow descrito en este archivo sigue retirado. No usarlo para activar la sincronización nueva: consultar [STATE-NOW](STATE-NOW.md), [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md) y el backlog vigente. El motor F1-T5 permanece deshabilitado y el dry-run requiere autorización por el lock transitorio. RELEASE permanece NO-GO.
