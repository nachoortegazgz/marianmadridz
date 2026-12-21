# AI-CONTEXT — entrada compacta del agente

**Objetivo:** cargar el mínimo contexto suficiente para ejecutar correctamente una tarea. No duplicar contratos extensos ni estados históricos.

## Secuencia de lectura
1. [AGENTE](../AGENTE.md): misión, autoridad, límites y método.
2. [STATE-NOW](STATE-NOW.md): estado vigente; revalidar HEAD, PR, checks e issues en GitHub antes de actuar.
3. [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md): ficha de aceptación, autonomía, evidencia y cierre.
4. [AI-DOMAIN-ACCEPTANCE](AI-DOMAIN-ACCEPTANCE.md): criterios mínimos por dominio y evidencias de cierre.
5. [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md): trazabilidad real entre requisitos, código, suites y Runtime; consultar para evitar asumir que un componente aislado está operativo.
6. [WIX-DEVELOPMENT-CONTRACT](WIX-DEVELOPMENT-CONTRACT.md): consultar antes de tocar Wix SDK, Velo, CMS, Wix Apps, permisos o Preview.
7. [AI-HISTORY](AI-HISTORY.md): solo decisiones y evidencia histórica relevante.
8. [INDEX](INDEX.md): localizar contrato de dominio, runbook o auditoría exacta.

## Autoridad
Propietario = objetivo, prioridad y autorización. Documentación oficial del proveedor = contrato de API/plataforma. BOE/AEAT = normativa. Código y tests del SHA = implementación. Lectura del tenant = configuración externa observada. CI/Runtime/E2E = ejecución en su capa. La documentación interna es derivada y se corrige si contradice evidencia superior.

## Invariantes de dominio
- Wix Apps gobierna sus entidades nativas; CMS propio gobierna solo entidades y proyecciones propias.
- Reservas duales: Bookings V2 en ambas fases; GAP coordinado por saga, compensación y reconciliación. No asumir atomicidad entre sistemas.
- TPV: frontend presenta; backend valida, autoriza y persiste según contrato de dominio vigente. No derivar permisos de HTML, campos CMS o roles visuales.
- Caja: separar venta, cobro, movimiento, devolución, cierre y asiento. Cierre Z manual; arqueo por medio de pago; rectificaciones trazables.
- CMS Draft: aplicar exclusivamente la política vigente y allowlist comprobada; Wix Apps excluidas. No extrapolar excepciones a PRODUCTION_LOCKED.
- M365/SharePoint: custodia/entrega asíncrona, no ledger transaccional. Outbox, idempotencia, read-back y conciliación.
- No asumir transacciones multi-documento Wix Data. Usar locks recuperables, outbox, compensación y reconciliación según contrato.
- Dinero en unidades menores enteras. Ledgers, movimientos contabilizados y cierres finalizados append-only.
- Errores y early returns: explícitos, estructurados, correlacionables y recuperables; nunca éxito silencioso.

## Seguridad y pruebas
Autorización en servidor. En puentes HTML validar origen, source, nonce, correlación y esquema. No exponer secretos, tarjetas ni PII. No activar pagos, notificaciones, writers, AEAT, automatizaciones ni operaciones destructivas sin gate y autorización específicos.
Separar análisis estático, tests offline, CI, smoke público, Preview, Runtime, tenant y E2E con read-back. Un nivel no acredita el siguiente.

## Regla documental
Una fuente por dato: STATE-NOW = estado; AI-HISTORY = cronología; contratos/canon = arquitectura; runbooks = procedimiento; auditorías = evidencia fechada; archive = histórico. No copiar estados ni métricas. Si hay contradicción, comprobar autoridad y evidencia, corregir la fuente viva y dejar rastro.

**No cargar por defecto:** snapshots, archivos archive, auditorías extensas o inventarios históricos. Abrirlos solo cuando la tarea requiera su evidencia.
