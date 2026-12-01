# AI-INDEX — mapa de conocimiento y recuperación

**Vigencia:** 2026-12-01 · **Estado:** ACTIVE  
**Entrada obligatoria:** [AI-ENTRYPOINT](AI-ENTRYPOINT.md)

Buscar primero en el dominio correcto y abrir el documento especializado. Los handoffs y snapshots históricos no son fuente operativa por defecto.

## 1. Ruta de recuperación rápida

| Necesidad | Fuente primaria | Complementar con |
|---|---|---|
| Reanudar la siguiente sesión | [NEXT-SESSION](NEXT-SESSION-2026-12-01.md) | [Auditoría global](audits/2026-12-01-global-audit-and-handoff.md) |
| ¿Cuál es la fotografía de estado más reciente? | [STATE-NOW addendum 2026-12-01](STATE-NOW-ADDENDUM-2026-12-01.md) | [STATE-NOW histórico](STATE-NOW.md) |
| Auditoría técnica global | [Dossier global 2026-12-01](audits/2026-12-01-global-audit-and-handoff.md) | Runtime plan y código |
| Arquitectura e invariantes | [PROJECT-CANON](PROJECT-CANON.md) | AI-ENTRYPOINT |
| TPV/caja/pago/cierre | [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md) | [TPV backend README](../src/backend/tpv/README.md) |
| Capa Externa | [Dossier operativo maestro](architecture/CAPA-EXTERNA-MASTER-DOSSIER.md) | SharePoint, gestoría, PGC y AEAT |
| Exportación Capa 3 | [Dossier técnico Capa 3](architecture/CAPA3-REGISTRO-EXTERNO-DOSSIER.md) | Auditorías y código export |
| VERI*FACTU y QR | [Dossier VERI*FACTU y QR](architecture/VERIFACTU-QR-IMPLEMENTATION-DOSSIER.md) | BOE, AEAT y contrato SIF |
| APIs Wix | Documentación oficial del método concreto | Backend README y tests |
| Esquema físico CMS | [ESQUEMA_CMS](ESQUEMA_CMS.md) | Auditorías CMS fechadas |
| Gates de release | [RELEASE-READINESS](RELEASE-READINESS.md) | [RUNTIME-TEST-PLAN](../tests/runtime/RUNTIME-TEST-PLAN.md) |
| Decisiones históricas | ADRs y decision records | [ARCHIVE-MANIFEST](ARCHIVE-MANIFEST.md) |

## 2. Documentos rectores activos

| Documento | Dominio | Vigencia / límite |
|---|---|---|
| [NEXT-SESSION](NEXT-SESSION-2026-12-01.md) | Secuencia de reanudación | Revalidar GitHub al comenzar |
| [STATE-NOW addendum](STATE-NOW-ADDENDUM-2026-12-01.md) | Último snapshot incorporado | Fotografía 01-12; no es lectura Wix live |
| [Auditoría global](audits/2026-12-01-global-audit-and-handoff.md) | Diagnóstico, evidencia y roadmap | Alcance y límites declarados en el documento |
| [STATE-NOW](STATE-NOW.md) | Historial de estado, commits, CI y observaciones Wix | Contiene bloques históricos; leer addendum primero |
| [PROJECT-CANON](PROJECT-CANON.md) | Autoridad, arquitectura e invariantes | Cambiar solo con decisión aprobada |
| [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md) | Contrato funcional/técnico TPV | Cambiar solo con cambio de contrato |
| [RELEASE-READINESS](RELEASE-READINESS.md) | Gates de release por entorno | No confundir CI con Runtime |
| [ESQUEMA_CMS](ESQUEMA_CMS.md) | Esquema físico y recuentos Wix | Snapshot fechado; no es live |
| [INDEX](INDEX.md) | Catálogo de documentos especializados | Navegación humana |
| [ARCHIVE-MANIFEST](ARCHIVE-MANIFEST.md) | Política y localización de históricos | No es fuente de estado |

## 3. Evidencias y documentos especializados

### Auditorías Wix / CMS / runtime

- [Auditoría global y handoff — 2026-12-01](audits/2026-12-01-global-audit-and-handoff.md): main c30fd850, PR #834/#835, CI 46673291137, evidencia Runtime histórica, discrepancia bootstrap y roadmap.
- [Auditoría de persistencia operativa — 2026-11-28](audits/2026-11-28-operational-persistence-audit.md): lectura CMS real, Bookings V2, eCommerce Orders/Transactions y revisión estática.
- [Verificación de sitio y capas — 2026-11-27](audits/2026-11-27-current-site-layer-verification.md): Site Context, CMS, revisión estática TPV y límites de prueba.
- [Auditoría integral CMS — 2026-11-27](audits/2026-11-27-full-cms-collections-audit.md): lectura de colecciones; revisar fecha y alcance.
- [Auditoría Capa 0 — 2026-11-28](audits/2026-11-27-capa0-hardening.md): correcciones integradas y deuda pendiente.
- [Preparación export Capa 3 — PR #641](audits/2026-11-27-capa3-export-preparation.md): contrato JSON y WebMethod; no demuestra transporte M365.

### QA, contratos y decisiones

- [Contrato transactionId fiscal — 2026-11-27](qa/2026-11-27-p0-fiscal-transaction-contract.md).
- [SSOT escritores fiscales append-only — 2026-11-28](qa/2026-11-28-fiscal-writer-append-only-ssot.md).
- [Contrato de errores accionables TPV — 2026-11-27](qa/2026-11-27-tpv-actionable-error-contract.md).
- [ADR transporte HtmlComponent — 2026-11-26](architecture/ADR-2026-11-26-WIX-HTMLCOMPONENT-TRANSPORT.md).
- [Plan de aceptación Wix Runtime](../tests/runtime/RUNTIME-TEST-PLAN.md).

### Código y contratos

- [Backend general](../src/backend/README.md).
- [Backend TPV](../src/backend/tpv/README.md).
- [Código fuente](../src/backend/): prevalece tras inspeccionar SHA.
- [Tests](../src/backend/tests/): evidencia offline solo según suite realmente ejecutada.

## 4. Documentos heredados y archivo

- [ARCHIVE-MANIFEST](ARCHIVE-MANIFEST.md): política de uso.
- [Archivo noviembre 2026](archive/2026-11/README.md): navegación por auditorías, ADR, QA, handoffs y dossiers.
- Los snapshots antiguos se conservan para trazabilidad; revalidar sus datos antes de utilizarlos como estado actual.

## 5. Reglas de indexación y obsolescencia

1. No indexar cada handoff como documento rector permanente.
2. Recuperar decisiones históricas y comprobar si existe una actualización posterior.
3. Marcar SUPERSEDED cuando exista sustituto demostrable; conservar el archivo.
4. No copiar datos personales, secretos, credenciales ni payloads operativos en índices.
5. Evitar duplicar contenido: cada dato factual tiene un documento rector.
6. Verificar paths reales antes de corregir enlaces; no inventar rutas.
