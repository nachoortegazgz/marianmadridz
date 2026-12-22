# ADR histórico supersedido — RAW Source Repository (2026-12-11)

**Estado:** esta decisión fue sustituida el 2026-12-22 por la arquitectura técnica Wix → Microsoft 365. Se conserva el identificador para trazabilidad, pero ya no gobierna la implementación.

La decisión vigente está en [WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md](WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md) y el inventario de campos en [WIX-M365-FIELD-TO-EXCEL-REGISTER-2026-12-22.json](WIX-M365-FIELD-TO-EXCEL-REGISTER-2026-12-22.json).

Cambios de criterio:
1. No se crea ni se alimenta una segunda colección RAW/Outbox. La colección heredada `RawSourceOutbox` y sus callsites se retiran mediante micro-PRs tras revisar productores, consumidores, datos y tests.
2. Los hechos de negocio permanecen en Wix Apps/CMS actuales; SharePoint custodia artefactos/documentos derivados y libros Excel reconstruibles.
3. Wix backend + Microsoft Graph v1.0 es el único writer operativo externo.
4. Power Automate se limita a observación, alertas y conciliación auxiliar; no captura Wix ni escribe documentos/libros.
5. Cada campo Excel requiere productor, consumidor, finalidad, base jurídica, transformación, columna y aceptación aprobados. El registro actual contiene 1.230 campos inventariados y cero columnas legales aprobadas.

No usar el texto histórico de este ADR para crear rutas RAW, desplegar Outbox, configurar PA writer ni habilitar transporte. La implementación actual sigue incompleta y RELEASE NO-GO.
