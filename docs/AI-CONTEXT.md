# AI-CONTEXT — entrada compacta del agente

**Objetivo:** cargar solo el contexto necesario para desarrollar y mantener el sitio sin perder autoridad, trazabilidad ni control del alcance. Las reglas completas están en [AGENTE](../AGENTE.md) y [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md). [STATE-NOW](STATE-NOW.md) es la única fuente del estado observado.

## Secuencia obligatoria de lectura

1. [AGENTE](../AGENTE.md): misión, autoridad, límites y comportamiento.
2. [STATE-NOW](STATE-NOW.md): estado vivo; revalidar HEAD, PR, issues y checks en GitHub antes de actuar.
3. [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md): algoritmo obligatorio F0–F11, ficha de lote, protocolo de obstáculos y definición de cierre.
4. [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md): SSOT, fuentes consultivas, algoritmo, autonomía, evidencia y cierre.
5. [AI-DOMAIN-ACCEPTANCE](AI-DOMAIN-ACCEPTANCE.md): criterios verificables por dominio.
6. [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md): trazabilidad real requisito → contrato → código → tests → Runtime.
7. [WIX-DEVELOPMENT-CONTRACT](WIX-DEVELOPMENT-CONTRACT.md): antes de modificar Velo, SDK, CMS, Wix Apps, permisos o Preview.
8. Para TPV, leer [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md), [TPV-DEVELOPMENT-GUIDE](TPV-DEVELOPMENT-GUIDE.md) y [README TPV v3](../src/backend/tpv/README.md); después inspeccionar código/tests de productores y consumidores.
9. Contrato/README del módulo y código/tests de productores y consumidores.
10. [AI-HISTORY](AI-HISTORY.md): solo para recuperar decisiones/evidencia histórica; nunca como estado actual.
11. [INDEX](INDEX.md): localizar runbooks, ADR y auditorías.

## Mapa de autoridad SSOT

- Propietario: objetivos, prioridades, alcance y autorizaciones.
- Documentación oficial vigente del proveedor: contrato técnico consultivo de su plataforma.
- BOE/AEAT: obligaciones y especificaciones legales/fiscales de su competencia.
- Wix Apps: entidades y procesos nativos que cada app gobierna.
- Wix CMS: entidades y proyecciones propias, mediante writers canónicos.
- GitHub rama + SHA: código versionado; no acredita publicación Wix.
- Lecturas actuales de tenant/proveedor: configuración efectiva observada.
- CI, Wix Runtime y E2E: ejecución limitada a la capa realmente comprobada.
- SharePoint: custodia documental/evidencial, no autoridad transaccional.
- Blogs, foros, tutoriales de terceros y respuestas IA: referencias no SSOT; nunca fijan contratos o normativa.

Si hay contradicción, aplicar [AI-OPERATING-CONTRACT §2](AI-OPERATING-CONTRACT.md#2-jerarquía-de-autoridad-y-ssot). Las instrucciones explícitas más recientes del propietario prevalecen en alcance y decisiones de negocio, sujetas a ley y seguridad.

## Invariantes esenciales

- Una sola lógica de dominio para pruebas y actividad real; los adaptadores solo aíslan dependencias/efectos externos.
- No inventar APIs, rutas, campos, colecciones, permisos, métricas ni resultados.
- Backend decide autorización y valida datos; HTML no es frontera de seguridad.
- Reservas nativas en Bookings V2; duales como saga con GAP, compensación y reconciliación, sin asumir atomicidad entre sistemas.
- Venta, pedido, cobro, movimiento, devolución, factura, asiento y cierre son hechos distintos.
- Importes en unidades menores enteras; idempotencia, correlación y locks recuperables.
- Ledgers, auditoría y cierres finalizados append-only.
- No asumir atomicidad multi-documento Wix Data.
- M365/SharePoint no sustituye la autoridad transaccional Wix. El writer de artefactos Graph C3 y el motor incremental/preflight F1-T5 están integrados en código; `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; el cron `syncSharePointRegistryJob` está declarado, pero el worker retorna `SKIPPED` mientras el flag siga cerrado. El dry-run lee fuentes Wix y verifica rutas/hash mediante Graph GET; el commit `3e54bcb7` elimina cualquier escritura CMS/lock en ese camino y su test exige cero filas creadas en `ControlOperativo`. No sube archivos ni avanza cursores. Sigue sin validación Runtime ni mapping legal aprobado. `RawSourceOutbox` y su circuito fueron retirados (PR #1584); no recrearlos. `rawSharePointRouting.js` se conserva como resolver puro.
- Errores estructurados y recuperables; nunca éxito silencioso.
- No activar efectos externos irreversibles sin gate/autorización.

## Arquitectura externa vigente

- Wix Apps/CMS son SSOT por dominio; backend Wix + Microsoft Graph v1.0 es el único writer externo previsto.
- SharePoint MarianMadrid_RegistroFiscal custodia documentos/derivados; Excel no es ledger ni fuente de verdad.
- Power Automate se limita a observar metadatos/manifests exportados, alertar internamente y conciliar; no lee Wix ni escribe archivos/libros.
- No ejecutar diseños PA-01..PA-05 RAW archivados. Ver [arquitectura técnica](architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md) y [backlog atómico](architecture/EXTERNAL-REGISTRY-PENDING-TASKS-2026-12-22.md).

## Reglas de evidencia

Separar [Verificado en código], [Ejecutado offline], [Ejecutado en CI], [Verificado en tenant], [Ejecutado en Wix Runtime], [E2E con read-back], [Desplegado], [No comprobado] y [Bloqueado]. Un nivel no acredita el siguiente. El estado de tareas y métricas se mantiene solo en STATE-NOW.

**No cargar por defecto:** snapshots, archivos archive, auditorías extensas o inventarios históricos. Consultarlos solo cuando la tarea requiera su evidencia.


## Reconciliación vigente — 2026-12-23

- TPV MEMBER: autorización server-side mediante `wix-members-backend.currentMember.getRoles()` (API backend Velo oficial aún documentada por Wix; no existe equivalente backend en `@wix/members`). MEMBER STAFF/PROPIETARIO se validan por título exacto; USER conserva Bookings Staff.
- F1/F2: unidad lógica indivisible; reprogramación individual de una fase dual rechazada y reschedule dual requiere exactamente dos fases y recurso común. Wix Runtime y bloqueo de acciones nativas individuales pendientes.
- SharePoint: `rawPayload` eliminado de `sharePointSync.js`. Los dominios de negocio exportan solo metadatos opacos; `qaAnnotations` proyecta únicamente campos sintéticos allowlisted desde `QAE2ESimulaciones`. Su writer Graph manual está deshabilitado por defecto (`QA_ANNOTATIONS_SYNC_ENABLED=false`) hasta preflight Runtime/ACL y autorización expresa. Worker general y cron siguen cerrados.
- PR #1637: MERGED en main mediante squash (`2a90e642b62fb6ff51247cd896934d6d24792b7e`). CI sobre el head exacto de PR: Layer 1 758 PASS, Layer 2 397 PASS, suite offline 1.525 PASS, P0/SDKs/ESLint y platform/documentation guards SUCCESS. Runtime E2E pendiente.
- C3 fiscal, AEAT y comunicaciones exteriores permanecen aislados y sin cambios.


- F1/F2: política Wix dedicada `bac104b4-3723-4217-a2ef-e6a9d3fe500e` asignada 48/48; native reschedule disabled, cancellation 24h preserved. F2 24/24 hidden + onlineBooking disabled; F1 24/24 online enabled. Runtime custom create F2/reschedule/cancel pending.
