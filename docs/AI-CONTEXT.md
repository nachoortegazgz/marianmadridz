# AI-CONTEXT — punto de entrada compacto

**Orden de inicio obligatorio:** [AGENTE](../AGENTE.md) → [STATE-NOW](STATE-NOW.md) → [AI-PROJECT-CONTEXT](AI-PROJECT-CONTEXT.md) → [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md) → contrato del dominio afectado.

- [STATE-NOW](STATE-NOW.md) es la única fuente del estado vivo. Revalidar rama, HEAD, PR, checks, issues y sistemas externos antes de actuar.
- [AI-PROJECT-CONTEXT](AI-PROJECT-CONTEXT.md) es el dossier transversal de continuidad: objetivo, arquitectura, sistemas propietarios, invariantes, preparación local y mapa de código. No sustituye estado ni contratos.
- [AGENT-SELF-CORRECTION-PROTOCOL](AGENT-SELF-CORRECTION-PROTOCOL.md) define medición de eficacia, autocorrección y cierre por evidencia.
- [INDEX](INDEX.md) es el catálogo de contratos, runbooks, auditorías y mapas de código.

## Precedencia y SSOT

1. Propietario: objetivos, requisitos, alcance, prioridades y autorizaciones.
2. Documentación oficial del proveedor y normativa BOE/AEAT: contratos técnicos y legales.
3. Contratos canónicos y ADR aprobados del repositorio.
4. Código y tests del SHA inspeccionado: implementación versionada.
5. Lecturas actuales de Wix/Microsoft/proveedores: configuración, permisos y datos efectivos.
6. CI, Runtime, E2E y despliegue: cada nivel acredita solo lo ejecutado.
7. Documentación histórica, handoffs y conversaciones: contexto, nunca prueba del estado actual.

Wix Apps gobierna sus dominios nativos; Wix CMS, entidades propias y proyecciones; GitHub, código versionado; SharePoint, custodia documental. GitHub no demuestra sincronización con Wix Editor.

## Último corte Git — 2026-12-29

- `main` confirmado tras PR #2157: `aded1a04170e674bd324caa369934fb51612c9c0`.
- PR #2154 y #2157 fusionadas por squash; no quedan PR abiertas en el corte documentado.
- Cierres Z documentales leen `MovimientosCaja` filtrando `movementType=TPV_TICKET_Z` y `payloadFiscal.logicalCollection=TPV_LOGICAL_TICKET_Z`; `CajaActual.bizumAmount` recibe Bizum.
- CSV de Libro Registro de Facturas Expedidas está cableado a las acciones de administración y al bridge TPV; el generador sigue en `fiscalAggregator.web.js`.
- Trazas de ejecución: paginación acotada a 100 páginas de 100 registros. El límite es deliberado y falla cerrado.
- CI de PR2/PR3 SUCCESS. No implica Runtime, E2E, Wix Editor sincronizado ni aceptación comercial. RELEASE continúa NO-GO.

## Corrección de cierre Z (2026-12-29)\n\n- El filtro de cierres en `MovimientosCaja` debe usar `movementType=TPV_TICKET_Z` y `payloadFiscal.logicalCollection=TPV_LOGICAL_TICKET_Z`; PR #2162 corrige el discriminador físico y sus fixtures.\n\n## Lectores TPV — estado 2026-12-29\n\n- Los lectores `tpvRepository.js`, `tpvExport.web.js`, `cajas.web.js` y `sharePointSync.js` consumen `readMovementField`; el helper conserva null fiscal cuando `taxValuesNotApplicable=true`. Cierres físicos: `movementType=TPV_TICKET_Z` + `payloadFiscal.logicalCollection=TPV_LOGICAL_TICKET_Z`.\n\n## Límites de entorno

- Wix Editor clásico + Velo + JavaScript SDK V2; no migrar a Wix Studio ni introducir APIs legacy.
- Test Site `?rc=test-site` comparte CMS LIVE; no es sandbox de escrituras.
- No activar pagos/capturas reales, notificaciones, automatizaciones, jobs, writers externos, uploads Graph ni remisiones AEAT sin gates y autorización específica.
- Veri*Factu/producción fiscal fuera del MVP; mantener `TEST_EXTERNAL` y writers/comunicaciones deshabilitados.
- No asumir transacciones multi-documento Wix Data; usar locks, idempotencia, correlación, read-back y conciliación conforme a contratos.

## Mapa de lectura por dominio

- Reservas: contratos de Bookings/F1-F2, [matriz E2E](E2E-RESERVAS-MATRIZ.md), [plan Runtime](../tests/runtime/RUNTIME-TEST-PLAN.md).
- TPV: [flujo único](TPV-UNIFIED-FLOW.md), [guía](TPV-DEVELOPMENT-GUIDE.md), [mapa backend](../src/backend/tpv/README.md).
- Wix/Velo: [contrato de desarrollo](WIX-DEVELOPMENT-CONTRACT.md), [mapa backend](../src/backend/README.md).
- QA/CMS: [política QA](QA-TESTING-POLICY.md), contratos de colección y [matriz Runtime](../tests/runtime/QA-EXECUTION-MATRIX.md).
- Fiscal: [snapshot AEAT](architecture/AEAT-CANONICAL-FISCAL-SNAPSHOT.md) y dossier Veri*Factu/QR; consultar BOE/AEAT antes de cambiar código.
- M365: arquitecturas Wix→Graph/SharePoint y backlog de integración enlazados desde [INDEX](INDEX.md).
- Aceptación: [RELEASE-READINESS](RELEASE-READINESS.md) y [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md).

## Disciplina

Aplicar siempre el algoritmo canónico F0–F12 de [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md). Recuperar contexto progresivamente y no duplicar instrucciones; investigar y comparar alternativas antes de editar. Definir PASS/FAIL antes de editar; medir criterios con numerador/denominador; ante fallo conservar evidencia, localizar causa raíz, corregir sin debilitar gates y repetir prueba original. Distinguir estático, offline, CI, Runtime, tenant, E2E, aceptación y despliegue. No repetir auditorías sin baseline nuevo ni presentar NOT RUN/BLOCKED como PASS.
