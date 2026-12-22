# Índice histórico — capa externa Marian Madrid

**Estado:** contenido operativo anterior retirado. No usar como plan, contrato de rutas, permisos ni diseño de flujos.

La única especificación técnica vigente es:
- [Arquitectura técnica Wix → Microsoft 365](architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md).
- [Registro de 1.230 campos CMS → destinos Excel candidatos](architecture/WIX-M365-FIELD-TO-EXCEL-REGISTER-2026-12-22.json).

Decisiones actuales: Wix es SSOT; SharePoint es custodia documental y almacén de artefactos derivados; backend Wix + Graph v1.0 es el único writer operativo; Power Automate no extrae datos de Wix ni escribe documentos/libros y se limita a observación, alertas y conciliación. No existe segundo RAW Outbox objetivo.

Los documentos RAW/Outbox, PA writer y ADR 2026-12-11 se conservan en Git como antecedentes. No se ejecutan sus instrucciones. La biblioteca canónica sigue siendo `MarianMadrid_RegistroFiscal`; no crear bibliotecas/sitios QA ni árboles paralelos.

**Estado de implementación:** diseño documental; callsites RAW/cron siguen presentes en código; writer Graph general, mapping legal, read-back y E2E no acreditados. RELEASE NO-GO.
