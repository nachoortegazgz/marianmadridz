# Documento supersedido — Plan SharePoint Marian Madrid

**Estado:** sustituido; no usar como instrucción operativa ni como definición de bibliotecas/rutas.

Este documento contenía una propuesta anterior que trataba `Documentos` como biblioteca de trabajo y proponía una estructura documental paralela. Esa propuesta queda retirada.

La arquitectura documental vigente está consolidada en:
- [SHAREPOINT-REAL-ARCHITECTURE](architecture/SHAREPOINT-REAL-ARCHITECTURE.md).
- [Dossier operativo maestro Capa Externa](architecture/CAPA-EXTERNA-MASTER-DOSSIER.md).
- [Dossier técnico Capa 3](architecture/CAPA3-REGISTRO-EXTERNO-DOSSIER.md).
- [ADR raw-source vinculante (2026-12-11)](architecture/ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md).
- [Plan de acción raw-source](architecture/RAW-SOURCE-REPOSITORY-ACTION-PLAN.md).
- [ADR de metadatos condicionales](architecture/ADR-2026-10-04-001-Metadatos-Condicionales.md), solo como antecedente de columnas opcionales.

La biblioteca de cumplimiento existente es `MarianMadrid_RegistroFiscal`, dentro del sitio `Marian Madrid - Archivo de Cumplimiento`. Debe preservarse; no crear bibliotecas paralelas ni migrar el histórico. La biblioteca `Documentos` existe en el sitio, pero no sustituye a la biblioteca de cumplimiento.

El contenido histórico de este documento no se conserva aquí para evitar que sus instrucciones obsoletas o datos personales se reutilicen accidentalmente. La evidencia histórica versionada permanece en Git y debe consultarse únicamente con contexto histórico.


**Corrección posterior 2026-12-13:** aunque este plan está supersedido, sus afirmaciones de que `Documentos` no sustituye al destino de cumplimiento ya no describen la decisión vigente. El propietario ha confirmado `Documentos` / `Documentos compartidos` como destino raw. La biblioteca independiente `MarianMadrid_RegistroFiscal` permanece intacta. La autoridad actual es el [ADR raw-source](architecture/ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md) y la [auditoría de corrección](audits/2026-12-13-SHAREPOINT-DOCUMENTOS-LIBRARY-CORRECTION.md).
