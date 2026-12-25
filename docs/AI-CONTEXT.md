## Corte verificado — 2026-12-25

El estado único está en [STATE-NOW](STATE-NOW.md). `main@91a9e9174b49a912874b463c64f8e0edfa17a34a`. PR #1798 propone consolidación documental y tiene Documentation quality y Backend offline quality gates SUCCESS en el SHA `2e0716e1273fb04a7448039ca730c6826519d56b`; pendiente de integración. PR #1797 es redundante y debe cerrarse tras integrar #1798.

El workflow escritor Bookings está deshabilitado fail-closed por PR #1796. Runtime read-only #51713819500 terminó FAILURE: `SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND`, sin iframe HTML; disponibilidad dual no alcanzada y cero escrituras. PR #1782 sigue Draft, divergente 43 ahead / 10 behind y afecta 26 archivos. Reservas, TPV, AEAT y SharePoint sin aceptación completa. **RELEASE NO-GO**.

# AI-CONTEXT — entrada compacta

**Fuente única de estado:** [STATE-NOW](STATE-NOW.md).  
**Gobierno:** [AGENTE](../AGENTE.md), [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md), [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md), [AGENT-SELF-CORRECTION-PROTOCOL](AGENT-SELF-CORRECTION-PROTOCOL.md).  
**Índice:** [INDEX](INDEX.md).

## Secuencia de lectura

1. [AGENTE](../AGENTE.md): misión, autoridad, límites y autonomía.
2. [STATE-NOW](STATE-NOW.md): estado, SHA, CI, bloqueos y plan vigente. Revalidar GitHub antes de actuar.
3. [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md): ciclo F0–F11.
4. [AGENT-SELF-CORRECTION-PROTOCOL](AGENT-SELF-CORRECTION-PROTOCOL.md): métricas de eficacia, autocorrección y cierre.
5. [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md): SSOT, autoridad, evidencia y cierre.
4. [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md): SSOT, autoridad, evidencia y cierre.
5. [AI-DOMAIN-ACCEPTANCE](AI-DOMAIN-ACCEPTANCE.md) y [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md): criterios por dominio y trazabilidad real.
6. [WIX-DEVELOPMENT-CONTRACT](WIX-DEVELOPMENT-CONTRACT.md): antes de modificar Velo, SDK, CMS, Wix Apps, permisos o Preview.
7. Para TPV: [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md), [TPV-DEVELOPMENT-GUIDE](TPV-DEVELOPMENT-GUIDE.md) y [README TPV](../src/backend/tpv/README.md).
8. Para M365: [arquitectura Wix→M365](architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md), [backlog técnico](architecture/EXTERNAL-REGISTRY-PENDING-TASKS-2026-12-22.md) y [registro de campos](architecture/WIX-M365-FIELD-TO-EXCEL-REGISTER-2026-12-22.json).
9. Consultar contratos/runbooks específicos antes de ejecutar; abrir [AI-HISTORY](AI-HISTORY.md) solo para recuperar contexto histórico.

## Autoridad y SSOT

- Propietario: objetivos, requisitos, prioridades, alcance y autorizaciones.
- Documentación oficial del proveedor: contratos técnicos y comportamiento de su plataforma.
- BOE/AEAT: obligaciones legales y especificaciones fiscales.
- Wix Apps: autoridad de sus entidades y procesos nativos.
- Wix CMS: autoridad de entidades y proyecciones propias.
- GitHub rama + SHA: código versionado; no acredita publicación Wix.
- Lecturas actuales de tenant: configuración y permisos efectivos observados.
- CI, Runtime y E2E: evidencia limitada a la capa realmente ejecutada.
- SharePoint: custodia documental/evidencial, no autoridad transaccional.
- Fuentes secundarias o IA no fijan contratos ni normativa.

## Entorno Wix vigente — decisión del propietario 2026-12-24

- Pruebas dirigidas al Test Site `https://www.marianmadrid.es/?rc=test-site`; no sustituir por Editor Preview.
- Sandbox CMS eliminado. Las colecciones CMS son LIVE y compartidas; `rc=test-site` no aísla escrituras.
- Payments declarado en TEST/simulado por el propietario; verificar Runtime y proveedor antes de cualquier operación y nunca inferir autorización de cobro real.
- No ejecutar escrituras CMS, notificaciones, automatizaciones, jobs ni writers externos sin gates de seguridad, autorización expresa, marcador QA cuando corresponda, read-back y conciliación.
- La disponibilidad efectiva del Test Site y la sincronización de código Wix no están acreditadas por la mera existencia de la URL o por el estado de GitHub; consultar `STATE-NOW`.

## Invariantes

- Una sola lógica de dominio para pruebas y operación; fixtures/adaptadores aíslan dependencias y efectos externos, no reglas.
- Backend decide autorización, valida entradas y persiste; frontend/HTML no son frontera de seguridad.
- Reservas nativas en Bookings V2; F1/F2 como unidad lógica indivisible con saga, locks, compensación y reconciliación.
- TPV separa venta, pedido, pago, movimiento de caja, devolución, factura, asiento y cierre. Dinero en unidades menores enteras.
- Ledgers, movimientos contabilizados, auditoría y cierres finalizados son append-only.
- No asumir transacciones multi-documento Wix Data.
- Wix→Graph→SharePoint es unidireccional; no recrear RawSourceOutbox. Power Automate solo alertas/conciliación.
- No activar pagos reales, notificaciones, automatizaciones, jobs, writers externos ni remisiones AEAT sin gate y autorización expresa.

## Integración TPV vigente

- WebMethods TPV: `Permissions.Anyone` es transporte; el guard backend central exige MEMBER o USER con rol Wix permitido obtenido server-side. STAFF se compara solo por el ID Wix exacto configurado; para USER, `auth.getTokenInfo()` identifica al usuario pero no autoriza por sí solo: `currentMember.getRoles()` debe confirmar STAFF/PROPIETARIO/Admin. Bookings Staff para USER es atribución opcional, no autorización.
- MEMBER usa `wix-members-backend.currentMember.getRoles()` en backend; STAFF se identifica solo por el ID configurado en código `a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc` (UUID confirmado expresamente por el propietario el 2026-12-24; la lectura independiente del tenant y Runtime siguen pendientes), PROPIETARIO por su rol existente y Admin por rol sistema. Si USER no obtiene roles verificables o carece de rol autorizado, se deniega. Excepción limitada a lectura de roles, no habilita otros módulos legacy.
- STAFF no puede ejecutar operaciones manager-only; propietario/Admin sí.
- No confiar en claims del navegador, email, CMS ni visibilidad de página para autorizar WebMethods.

## Integración externa vigente

- `sharePointSync.js` no exporta `rawPayload`; dominios de negocio producen metadatos opacos, no datos de negocio.
- **Transición de trazabilidad pendiente:** el tenant ya no contiene `QAE2ESimulaciones` (404) y `TrazabilidadEjecuciones` contiene 11 registros. Sin embargo, main aún referencia `QAE2ESimulaciones` en `qaE2eAnnotationsCore.js`, `qaE2eAnnotations.web.js` y `sharePointSync.js`; PR #1782 es Draft y no está integrada. No invocar esos WebMethods ni activar qaAnnotations hasta integrar la migración y validar Runtime/read-back. Ver [auditoría y checklist 2026-12-25](audits/2026-12-25-deep-audit-deployment-checklist.md).
- `SHAREPOINT_SYNC_CONFIG.ENABLED=false` y `QA_ANNOTATIONS_SYNC_ENABLED=false`; cron y writer manual permanecen cerrados hasta preflight Runtime/ACL y autorización.
- Dry-run Graph verifica fuentes/ruta/hash sin upload, lock ni avance de cursor.
- C3 fiscal y módulos AEAT permanecen separados.

## Evidencia

Usar etiquetas precisas: VERIFICADO EN CÓDIGO, EJECUTADO OFFLINE/CI, VERIFICADO EN TENANT, EJECUTADO EN WIX RUNTIME, E2E/READ-BACK, DESPLEGADO, NOT RUN y BLOCKED. Nunca inferir un nivel superior de uno inferior.

**No cargar por defecto:** snapshots, archivos archive, inventarios históricos, auditorías extensas ni handoffs antiguos. Consultarlos solo si la tarea necesita su evidencia.
