## Reconciliación de estado — 2026-12-25

La PR #1795 está fusionada en `main` mediante squash: `91a9e9174b49a912874b463c64f8e0edfa17a34a`. El workflow de escritura Bookings está deshabilitado fail-closed desde `1ad643d4ce454beec29d2b1b1efa18c78aa02fc2`; no accede a checkout, secretos, Playwright ni Wix. Esto no equivale a Runtime aceptado.

En el SHA de merge, Backend offline quality gates y Documentation quality finalizaron SUCCESS (runs 51713819442 y 51713819452). La inspección Wix publicada read-only (run 51713819500) seguía PENDING en la última lectura. Revalidar antes de declarar CI completo.

PR #1782 sigue OPEN/DRAFT y no debe fusionarse hasta rebase, revisión del diff completo, gates sobre el SHA final y aceptación Runtime/read-back autorizada. Reservas F1/F2 y TPV siguen NOT ACCEPTED; la conciliación de alertas financieras está pendiente. AEAT producción y SharePoint writers siguen bloqueados. **RELEASE NO-GO**.

Fuente única: [STATE-NOW](STATE-NOW.md). Checklist: [auditoría de despliegue](audits/2026-12-25-deep-audit-deployment-checklist.md).

---

## Corte consolidado 2026-12-25

El estado vigente, el SHA de referencia, los resultados CI y los bloqueos se mantienen exclusivamente en [STATE-NOW](STATE-NOW.md). La auditoría de doble pasada y su checklist están en [audits/2026-12-25-deep-audit-deployment-checklist.md](audits/2026-12-25-deep-audit-deployment-checklist.md).

No inferir que el runner read-only acredita una reserva: en `main@767feb1adfd8a1348aeccc2dd80643ad05f25079`, backend y platform guards pasan, pero la inspección Runtime de disponibilidad simple/dual falla. El Test Site comparte CMS LIVE. El workflow de escritura Bookings sigue presente; no despacharlo. PR #1782 sigue Draft y su migración de trazabilidad no tiene WebMethod/read-back Runtime aceptado. La auditoría y documentación pueden cerrarse con bloqueos; el producto continúa RELEASE NO-GO.

# AI-CONTEXT — entrada compacta

**Fuente única de estado:** [STATE-NOW](STATE-NOW.md).  
**Gobierno:** [AGENTE](../AGENTE.md), [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md), [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md).  
**Índice:** [INDEX](INDEX.md).

## Secuencia de lectura

1. [AGENTE](../AGENTE.md): misión, autoridad, límites y autonomía.
2. [STATE-NOW](STATE-NOW.md): estado, SHA, CI, bloqueos y plan vigente. Revalidar GitHub antes de actuar.
3. [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md): ciclo F0–F11.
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
