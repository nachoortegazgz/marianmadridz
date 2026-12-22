# GitHub Actions — preflight SharePoint QA retirado

> **RETIRADO — NO EJECUTAR.** El workflow de preflight heredado dependía del aprovisionador `_QA_SINTETICO`. No reconstruir el árbol ni activar este workflow.

La arquitectura técnica vigente está en [WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE](architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md). El diseño actual no usa una outbox RAW paralela ni permite a Power Automate escribir documentos. Wix backend + Graph es el único writer objetivo; PA se limita a observación/alertas/conciliación.

Este runbook no acredita configuración actual de SharePoint, ACL, app-only, carpetas ni ejecución de flows. Para la evidencia histórica, consultar auditorías fechadas y [STATE-NOW](STATE-NOW.md). RELEASE NO-GO.
