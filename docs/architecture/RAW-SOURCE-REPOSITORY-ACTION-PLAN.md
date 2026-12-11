# Plan de acción — Registro fuente atómico y acceso de gestoría

**Decisión rectora:** [ADR-2026-12-11-RAW-SOURCE-REPOSITORY](ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md).  
**Estado:** decisión aprobada; integración y controles aún no acreditados.

## Objetivo

Entregar al gestor/contable acceso directo a los hechos y documentos originales, completos en su granularidad y trazables. La aplicación no produce el asiento, la deducibilidad, el libro ni el criterio fiscal dentro de la biblioteca fuente. El gestor produce esos resultados en zona derivada separada.

## Fases y puertas de aceptación

### Fase 0 — Congelar el significado del repositorio (P0)
- Adoptar el ADR raw-source como autoridad.
- Marcar como supersedidas las descripciones anteriores que presenten el paquete agregado como registro fuente.
- Mantener la biblioteca existente y el histórico; no migrar, renombrar ni borrar.

**Gate:** documentos rectores enlazan el ADR y no hay contradicciones de responsabilidad.

### Fase 1 — Cobertura de procesos (P0)
Inventariar, al menos: Bookings/reservas; Stores, pedidos y líneas; Payments/intentos/capturas/liquidaciones; TPV; caja y cierres Z; facturas emitidas/recibidas y rectificativas; devoluciones; inventario/stock; jornada y eventos laborales; documentos adjuntos y auditoría.

Para cada proceso documentar: fuente autoritativa, writer/webhook/job, ID original, cada transición relevante, payload disponible, documento original, datos personales, evento que se exporta y excepciones conocidas.

**Gate:** ningún proceso se considera cubierto por una proyección o resumen si la fuente nativa tiene hechos adicionales no exportados.

### Fase 2 — Contratos raw por dominio (P0)
- Definir JSON Schema versionado por dominio, sobre técnico común y payload fiel al origen.
- Distinguir occurredAt, recordedAt y exportedAt.
- Preservar tipos, precisión monetaria, moneda, valores nulos/ausentes y estados originales.
- Enlazar hechos con IDs; no derivar hechos ausentes.
- Probar round-trip y comparar contenido antes/después.
- Política de minimización versionada por categoría de dato.

**Gate:** tests demuestran que la exportación no calcula, clasifica, redondea ni sustituye valores fuente.

### Fase 3 — Biblioteca, metadatos y permisos (P1)
- Mantener la biblioteca existente MarianMadrid_RegistroFiscal y el árbol histórico.
- Inventariar contenido real y metadatos antes de definir rutas fuente/derivados definitivas.
- Gestor: lectura de fuentes y escritura solo en derivados.
- Aplicación: crear nuevas fuentes, leer de vuelta y no editar/borrar fuentes previas si se pueden separar permisos.
- Separar permisos laborales.
- Comprobar columnas reales, índices, vistas, versionado, auditoría, retención, Records Management, DLP y licencias Purview.
- No declarar SharePoint inmutable hasta probar protección contra modificación/eliminación.

**Gate:** matriz ACL y pruebas con identidades reales; evidencia tenant de los controles.

### Fase 4 — Transporte seguro (P1)
- Outbox técnico separado de ledgers económicos/fiscales/laborales.
- Idempotencia por evento y versión; reintento tras consulta previa del destino.
- Subida no destructiva, checksum SHA-256, lectura posterior y verificación de metadatos.
- Timeout incierto como estado explícito; no duplicar ni sobrescribir a ciegas.
- Power Automate solo recepción/validación técnica, alertas, tareas y estado auxiliar. Prohibido editar fuente o devolver cambios a Wix.
- QA sintético aislado; sin AEAT, cobros ni notificaciones externas.

**Gate:** E2E Wix Runtime → Graph app-only → SharePoint → read-back con hash coincidente y ACL correcta.

### Fase 5 — Trabajo de gestoría (P2)
- Confirmar usuarios y permisos directos.
- Acordar estructura de derivados, formatos, nomenclatura, acuses y ciclo de revisión.
- Cada derivado identifica fuentes, versiones, periodo, autor, fecha, reglas y estado.
- Rectificaciones como nuevos derivados/eventos enlazados; fuente original permanece intacta.

**Gate:** aceptación escrita del gestor/contable y prueba con un conjunto sintético representativo.

### Fase 6 — Revisión normativa y operación (P2)
- Asesoría confirma forma jurídica, actividad, régimen IVA/IRPF/IS, SII/SIF/VERI*FACTU, obligaciones laborales y plazos de conservación.
- Privacidad confirma bases, finalidades, minimización, accesos y retención.
- El repositorio fuente no se presenta como sustituto de libros, SIF, AEAT o registro horario legal.

**Gate:** revisión profesional y autorización explícita del propietario antes de producción.

## No hacer
- No convertir eventos en asientos o libros automáticamente en la zona fuente.
- No inferir factura desde reserva, cobro desde pedido, ingreso desde cobro o fichaje desde agenda.
- No sobrescribir o borrar fuentes; las correcciones son nuevos eventos relacionados.
- No mezclar QA y productivo.
- No activar crons, flujos, Graph app-only o entrega real antes de gates y autorización.
- No fusionar la plantilla contable derivada anterior con la biblioteca de fuentes.

## Estado de partida verificado
- Sitio y biblioteca MarianMadrid_RegistroFiscal existen.
- El ADR de metadatos condicionales existe en SharePoint y declara columnas opcionales con validación por tipo; no acredita por sí solo configuración actual ni validadores activos.
- La lectura delegada de SharePoint no acredita permisos app-only de Wix.
- No se ha demostrado el E2E Wix Runtime → SharePoint, la retención/Records Management ni la aceptación de gestoría.
- El PR de QA de SharePoint debe permanecer Draft hasta superar CI, revisión, permisos y E2E sintético.


## Ejecución de correcciones de seguridad de código — 2026-12-11

Se añade una corrección limitada para impedir entregas productivas del exportador C3 heredado mientras se diseña el canal raw independiente:

- `src/backend/exports/sharePointGraph.js`: acepta exclusivamente `SYNTHETIC_TEST`; rechaza cualquier otra clasificación con `C3_GRAPH_PRODUCTION_DELIVERY_DISABLED`; exige secreto-bandera `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY=true`; la ruta queda limitada a `_QA_SINTETICO`.
- `src/backend/mmSecrets.js`: declara el nombre de la bandera sin valor secreto.
- `src/backend/jobs.config`: elimina los crons `prepareC3QuarterlyPackage` y `deliverPendingC3Packages`; no se ejecutan automáticamente.
- `src/backend/tests/sharePointGraph.contract.test.mjs`: exige contractualmente el bloqueo de producción, opt-in y retirada de crons.
- `src/backend/tests/sharePointGraph.offline.integration.test.mjs`: añade la bandera solo al fixture sintético in-memory.
- `docs/integraciones/CAPA3-SAFE-QA-READINESS-2026-12-11.md`: procedimiento y gates de QA.

**Importante:** esta corrección no convierte el exportador trimestral en un exportador raw. Los WebMethods manuales de preparación/entrega siguen disponibles y protegidos por autorización de gestor; el transporte solo los deja funcionar con artefactos sintéticos y bandera explícita. El generador de paquete continúa dependiendo del agregador fiscal heredado y no debe usarse como biblioteca fuente ni como flujo de trabajo de gestoría.

### Código adicional que requiere revisión antes de construir el capturador raw

| Área | Archivos / funciones a revisar | Qué demostrar |
|---|---|---|
| Webhooks Bookings y Orders | `src/backend/events.js`, handlers Bookings V2 y Orders | Cobertura completa de tipos/eventos, payload íntegro, revisiones, duplicados y no confundir proyecciones con fuente |
| Reconciliación | `src/backend/crons.js` | Identificar consultas/snapshots; no etiquetar snapshots como eventos ocurridos; no crear hechos financieros |
| Pagos y refunds | `src/backend/refundTransactions.js`, handlers de pago en `events.js`, `tpvNativeCommerce.js` | Separar intent, autorización, captura, transacción, liquidación, refund y reversión |
| TPV / pedidos | `src/backend/tpv/tpvVentas.web.js`, `src/backend/tpv/tpvNativeCommerce.js` | Relacionar IDs originales, líneas, parciales y transacción; no asumir que intención TPV es cobro |
| Caja y cierres | `src/backend/cajas.web.js`, TPV v3, `MovimientosCaja`, `HistoricoCierresZ` | Preservar cada movimiento, secuencia, cierre y documento sin proyectar desde `CajaActual` |
| Facturas | `src/backend/eventLog.js::registrarEventoEconomico`, `cajas.web.js::registerManualTransaction`, posibles writers Wix Invoices | Verificar factura/documento original emitido; no asumir que movimiento de caja es factura |
| Inventario | integración Wix Stores Catalog V3 y referencias a `MovimientosInventario` | Determinar eventos nativos disponibles; no usar ledger legacy como autoridad de stock |
| Jornada laboral | `RegistrosHorariosStaff`, `ConfigRegistroJornada`, `securityEngine.js` | Identificar writer habilitado, firma, correcciones y permisos de datos laborales |
| Contrato y serialización C3 | `src/backend/exports/exportCore.js`, `exportContract.js`, `fiscalAggregator.web.js` | Aislar el agregador/normalizador heredado; probar tipos, ausentes/null, precisión y documentos |
| Transporte/outbox | `src/backend/exports/sharePointGraph.js`, `exportService.web.js`, `integrationOutbox.js` | Crear canal raw separado, idempotencia por evento fuente, hash de bytes y read-back sin overwrite |
| Automatización/secretos | `src/backend/jobs.config`, `crons.js`, `mmSecrets.js` | Ninguna activación programada o bandera productiva sin aprobación explícita |

**Gate P0 de implementación:** fixtures por dominio, JSON Schema versionado, pruebas round-trip y pruebas negativas que demuestren que el capturador raw no llama a `fiscalAggregator`, `normalizeRecord`, `normalizeSummary` ni genera totales/clasificaciones. Revisión del código desplegado en Wix Runtime y comparación del SHA del bundle antes de pruebas E2E.

### Límites de esta corrección

- No se ha desplegado ni sincronizado código a Wix.
- No se ha creado ni activado el secreto-bandera en Wix Secrets Manager.
- No se ha verificado app-only Graph desde Wix Runtime.
- No se han ejecutado WebMethods, crons, webhooks ni escrituras.
- No se ha escrito en SharePoint ni se ha alterado el histórico.
- No se ha habilitado producción ni AEAT.
