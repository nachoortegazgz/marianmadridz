# AI-CONTEXT

Punto de entrada compacto. No contiene estado histórico ni duplica contratos.

## Orden de lectura

1. [AGENTE](../AGENTE.md): misión, autoridad, límites y forma de trabajo.
2. [STATE-NOW](STATE-NOW.md): estado operativo único; revalidar SHA, PR, checks y sistemas externos.
3. [AI-PROJECT-CONTEXT](AI-PROJECT-CONTEXT.md): contexto estable y mapa de sistemas.
4. [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md): autoridad, SSOT, autonomía y autorizaciones.
5. [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md): procedimiento de ejecución.
6. Contrato, runbook y tests del dominio afectado.

## Precedencia

1. Instrucción expresa más reciente del propietario: objetivo, alcance y autorización.
2. Normativa y documentación oficial del proveedor: obligaciones y contratos externos.
3. Contratos y decisiones vigentes del repositorio: arquitectura y reglas de dominio.
4. Código y tests del SHA inspeccionado: implementación versionada.
5. Lecturas actuales del tenant: configuración, permisos y datos efectivos.
6. CI, Runtime y E2E: cada evidencia acredita solo lo ejecutado.
7. Auditorías, handoffs y conversaciones: contexto histórico; nunca estado actual.

## Fuentes de verdad

- Wix Apps: entidades y operaciones nativas.
- Wix CMS: entidades propias y proyecciones.
- GitHub: código versionado; no acredita sincronización con Wix.
- SharePoint: custodia documental; no gobierna transacciones.
- [STATE-NOW](STATE-NOW.md): estado operativo y evidencias actuales.

## Reglas críticas

- No asumir transacciones multi-documento en Wix Data.
- Aplicar autorización server-side, validación, idempotencia, locks, correlación, read-back y conciliación según el contrato.
- No activar pagos/capturas reales, notificaciones, automatizaciones, jobs, writers externos ni remisiones AEAT sin sus gates y autorización.
- AEAT permanece aislada; no habilitar escrituras ni comunicaciones fiscales.
- No declarar Runtime, despliegue, permisos o aceptación a partir de CI offline.
- No mantener procedimientos, flags o arquitecturas retirados como alternativas vigentes. Consultar el estado y contrato actuales antes de modificar integraciones.

## Mapa por dominio

- **Continuidad:** [contexto de proyecto](AI-PROJECT-CONTEXT.md) y [contrato operativo](AI-OPERATING-CONTRACT.md).
- **Reservas:** [contratos y matriz E2E](E2E-RESERVAS-MATRIZ.md).
- **TPV:** [flujo](TPV-UNIFIED-FLOW.md) · [guía](TPV-DEVELOPMENT-GUIDE.md) · [backend](../src/backend/tpv/README.md).
- **Wix/Velo:** [contrato](WIX-DEVELOPMENT-CONTRACT.md) · [backend](../src/backend/README.md).
- **CMS/QA:** [política QA](QA-TESTING-POLICY.md) · [matriz Runtime](../tests/runtime/QA-EXECUTION-MATRIX.md).
- **Fiscal:** [canon AEAT](architecture/AEAT-CANONICAL-FISCAL-SNAPSHOT.md); revalidar normativa antes de cambios.
- **Microsoft 365:** [índice de integración](INDEX.md).
- **Aceptación:** [RELEASE-READINESS](RELEASE-READINESS.md).

El catálogo está en [INDEX](INDEX.md). Las versiones anteriores y las decisiones retiradas se recuperan desde el historial Git cuando sea necesario.
