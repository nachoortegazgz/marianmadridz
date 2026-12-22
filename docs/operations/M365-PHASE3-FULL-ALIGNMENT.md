# M365 Phase 3 — procedimiento QA retirado

> **RETIRADO — NO EJECUTAR.** Este runbook aprovisionaba carpetas bajo `_QA_SINTETICO` y dependía de la arquitectura RAW anterior. No reconstruir carpetas, bibliotecas ni sitios QA a partir de este documento.

La referencia técnica vigente es [WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE](../architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md) y el inventario de campos [WIX-M365-FIELD-TO-EXCEL-REGISTER](../architecture/WIX-M365-FIELD-TO-EXCEL-REGISTER-2026-12-22.json).

La biblioteca canónica es `MarianMadrid_RegistroFiscal` en el sitio `MarianMadridCumplimiento`, con ocho raíces documentadas. La existencia física de carpetas, ACL y permisos app-only debe leerse de nuevo antes de cualquier operación; este runbook no los acredita.

No se ejecuta preflight ni aprovisionamiento. Wix es SSOT; backend Wix + Graph será el único writer cuando esté implementado y autorizado; Power Automate solo observará/alertará/conciliará. No existe evidencia de writer general, XLSX legal aprobado, read-back E2E ni flows PA verificados. RELEASE NO-GO.
