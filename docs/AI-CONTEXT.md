# AI-CONTEXT — entrada compacta del agente

**Objetivo:** cargar solo el contexto necesario para desarrollar y mantener el sitio sin perder autoridad, trazabilidad ni control del alcance. Las reglas completas están en [AGENTE](../AGENTE.md) y [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md). [STATE-NOW](STATE-NOW.md) es la única fuente del estado observado.

## Secuencia obligatoria de lectura

1. [AGENTE](../AGENTE.md): misión, autoridad, límites y comportamiento.
2. [STATE-NOW](STATE-NOW.md): estado vivo; revalidar HEAD, PR, issues y checks en GitHub antes de actuar.
3. [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md): algoritmo obligatorio F0–F11, ficha de lote, protocolo de obstáculos y definición de cierre.
4. [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md): SSOT, fuentes consultivas, algoritmo, autonomía, evidencia y cierre.
5. [Contrato Wix→SharePoint](architecture/WIX-SHAREPOINT-ARCHITECTURE-AND-IMPLEMENTATION-CONTRACT-2026-12-22.md): contrato arquitectónico vigente, writer único, permisos, QA y normativa.
6. [Plan único de implementación](architecture/UNIFIED-IMPLEMENTATION-AND-COMPLIANCE-PLAN.md) y [playbook técnico](architecture/WIX-SHAREPOINT-IMPLEMENTATION-PLAYBOOK-2026-12-22.md): fases, runbooks, PA auxiliar, Graph, formatos, gates y secuencia técnica.
7. [Catálogo CMS](architecture/WIX-CMS-COLLECTION-DOMAIN-CATALOG-2026-12-22.md), [registro de campos](architecture/WIX-CMS-FIELD-TO-DESTINATION-REGISTER-2026-12-22.json) y [linaje productores/consumidores](architecture/WIX-CMS-PRODUCER-CONSUMER-FIELD-LINEAGE-2026-12-22.md): inventario de esquema (45 colecciones/1.230 campos), estado de linaje y placeholders QA; no mapping legal aprobado.
8. [AI-DOMAIN-ACCEPTANCE](AI-DOMAIN-ACCEPTANCE.md): criterios verificables por dominio.
9. [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md): trazabilidad real requisito → contrato → código → tests → Runtime.
10. [WIX-DEVELOPMENT-CONTRACT](WIX-DEVELOPMENT-CONTRACT.md): antes de modificar Velo, SDK, CMS, Wix Apps, permisos o Preview.
11. Para TPV, leer [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md), [TPV-DEVELOPMENT-GUIDE](TPV-DEVELOPMENT-GUIDE.md) y [README TPV v3](../src/backend/tpv/README.md); después inspeccionar código/tests de productores y consumidores.
12. Contrato/README del módulo y código/tests de productores y consumidores.
13. [AI-HISTORY](AI-HISTORY.md): solo para recuperar decisiones/evidencia histórica; nunca como estado actual.
14. [INDEX](INDEX.md): localizar runbooks, ADR y auditorías.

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
- M365/SharePoint no sustituye la autoridad transaccional Wix. La arquitectura externa vigente es Wix-first: backend Wix/Graph writer único, entrega asíncrona, manifest/hash/read-back; no segundo ledger RAW/outbox de negocio. Power Automate solo observación, alertas y conciliación. El código RAW/outbox heredado debe retirarse antes del writer nuevo.
- Errores estructurados y recuperables; nunca éxito silencioso.
- No activar efectos externos irreversibles sin gate/autorización.

## Reglas de evidencia

Separar [Verificado en código], [Ejecutado offline], [Ejecutado en CI], [Verificado en tenant], [Ejecutado en Wix Runtime], [E2E con read-back], [Desplegado], [No comprobado] y [Bloqueado]. Un nivel no acredita el siguiente. El estado de tareas y métricas se mantiene solo en STATE-NOW.

**No cargar por defecto:** snapshots, archivos archive, auditorías extensas o inventarios históricos. Consultarlos solo cuando la tarea requiera su evidencia.
