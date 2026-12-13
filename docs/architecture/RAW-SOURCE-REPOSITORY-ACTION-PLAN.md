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


## Revalidación de conectividad M365 — 2026-12-12

Se contrastó la arquitectura con el estado online read-only de SharePoint y Wix. Evidencia completa: [M365-READONLY-REVALIDATION-2026-12-12](../audits/2026-12-12-M365-READONLY-REVALIDATION.md).

### Hechos verificados
- La identidad delegada ADMIN y Primary puede leer el mismo sitio y la biblioteca canónica MarianMadrid_RegistroFiscal; se identificaron Site ID, Drive ID y ocho carpetas raíz.
- Wix Secrets Manager devuelve HTTP 200 y los nombres MM_GRAPH_TENANT_ID, MM_GRAPH_CLIENT_ID, MM_GRAPH_CLIENT_SECRET, MM_GRAPH_SITE_ID, MM_GRAPH_DRIVE_ID y MM_GRAPH_FOLDER_PATH. No se recuperó ningún valor secreto.
- La bandera MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY está ausente.

### No acreditado / bloqueos
- La presencia de secretos no acredita su validez ni autenticación OAuth app-only. El grant Sites.Selected a nivel de sitio no se revalidó; el consentimiento de tenant histórico no es prueba de ese grant.
- La ACL observada devolvió roles vacíos y no permite concluir permisos efectivos. No se verificaron columnas, versionado, retención, Records Management, DLP ni permisos por identidad.
- No se configuraron flujos Power Automate: las acciones administrativas necesarias no están disponibles en los conectores de esta sesión. No se debe confundir acceso delegado de SharePoint con la identidad de la aplicación Wix.
- No se implementó ni ejecutó el capturador raw. El exportador sharePointGraph.js continúa siendo trimestral/agregado y queda excluido del canal de fuentes atómicas.

### Restricciones y siguiente orden
1. Mantener EXTERNAL_INTEGRATION_READ_ONLY=true; no añadir la bandera sintética ni habilitar writers.
2. Obtener verificación administrativa de la app Entra, credencial vigente, consentimiento mínimo y grant site-specific; validar ACL aislada para QA.
3. Completar inventario de productores Wix y contratos JSON Schema raw versionados, con minimización y tests round-trip por dominio.
4. Implementar un transporte raw separado, append-only/idempotente, con SHA-256 pre/post y read-back; excluir transformaciones fiscales/contables.
5. Configurar flujos auxiliares solo cuando exista conexión administrativa, con prohibición de modificar Wix o fuentes SharePoint.
6. Ejecutar E2E sintético únicamente después de ACL, retención y aprobación específica. Sin AEAT, pagos ni notificaciones.

**Resultado:** inspección read-only completada; integración automatizada no configurada ni certificada. No se hicieron escrituras, cambios de permisos/secretos, cargas ni activaciones. Estado **NO-GO**.


## Reconciliación con estructura física SharePoint — 2026-12-13

La auditoría GET-only del sitio canónico confirmó la biblioteca `MarianMadrid_RegistroFiscal` y seis carpetas en su raíz: `01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `06_Inventario_y_Stock` y `08_Auditoria_y_Trazabilidad`. No se observaron `09_Eventos_Operativos_Raw`, `07_Laboral_RD8_2019` ni `06_Inventario_y_Stock/Movimientos_Fuente` en la raíz/rutas inspeccionadas. El alcance consultado no certifica el inventario recursivo completo.

**Corrección vinculante del plan:** el resolvedor mensual es únicamente un cálculo de ruta candidata. La tabla de rutas de `RAW-SOURCE-MONTHLY-ROUTING.md` no es una declaración de estructura física aprobada. Queda prohibido crear carpetas por llegada del primer evento. Primero se completa el inventario recursivo de carpetas, archivos y metadatos; después se aprueba mapa físico de raw/derivados, colisiones, ACL por identidad y aislamiento laboral/QA. Solo tras ese gate se podrá provisionar de forma controlada la estructura aprobada. No mover, renombrar ni reclasificar histórico.

**Permisos:** la lectura de permisos devolvió grupos owner/write/read sin membresía individual; la ACL efectiva de gestoría, cuentas nominadas y principal de aplicación sigue sin verificarse. No conceder permisos ni activar escritores con esta evidencia.

**Estado:** Fase 3 P1 (mapa físico/ACL) continúa abierta. Fase 4 P1 (writer raw/outbox y transporte) no debe empezar con escritura hasta cerrar Fase 3. Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true` y producción **NO-GO**.

 
## Estado de ejecución y bloqueos — 2026-12-13

### Código RAW propuesto
- PR #1233 (`feat/raw-source-writer`) permanece Draft. Incluye envelope v1 con núcleo obligatorio de seis campos, outbox CMS dedicado con reserva atómica, receipts append-only, recuperación paginada receipt-aware, transporte Graph create-only, read-back SHA-256, carga binaria por upload session y pruebas offline.
- El writer solo acepta el adaptador atómico `reserveEvent/markDelivered`; se retiró la vía heredada no atómica `findByEventId/appendPending`.
- El writer exige `environment=synthetic-qa` en la frontera de transporte, pero no convierte campos de procedencia opcionales en obligatorios ni los inventa.
- El writer no crea carpetas SharePoint: exige la ruta física QA preexistente.
- La recuperación es una función explícita, no un cron desplegado ni una integración conectada a productores Wix.

### Preparación SharePoint QA
- PR #1234 (`ops/sharepoint-raw-qa-tree-20261213`) se fusionó en `main` mediante squash commit `baf0c55dbde282a37e8ad075f9bb70d14228146d`. Añade un script local para provisionar diez destinos RAW bajo `_QA_SINTETICO` para un periodo año/mes, con cuenta/tenant/site/drive exactos, create-only y read-back por ID.
- CI de PR #1234 y parser PowerShell 7: SUCCESS. El script no se ha ejecutado y no se afirma que las carpetas existan físicamente.
- La ejecución debe realizarse localmente en PowerShell 7 por `marian@marianmadrid.onmicrosoft.com`; conservar la salida con IDs y webUrls como evidencia.

### Bloqueos externos que siguen abiertos
1. No existe un sitio Wix QA aislado identificado en la cuenta conectada; no crear ni reutilizar el sitio comercial o el sitio CV como QA.
2. La colección Wix `RawSourceOutbox` no está provisionada en un sitio QA aislado.
3. No se ha verificado el permiso app-only Graph desde Wix Runtime ni la ACL efectiva sobre los destinos QA.
4. No hay flujos PA-01..PA-05 creados o desplegados; las conexiones administrativas constan como conectadas según confirmación del propietario, pero las acciones administrativas no están expuestas en esta sesión.
5. No se ha ejecutado el E2E Wix Runtime → SharePoint → read-back → SHA-256.
6. No se han completado las pruebas de permisos de gestoría, retención, auditoría y protección contra eliminación.

### Controles que permanecen vigentes
- `EXTERNAL_INTEGRATION_READ_ONLY=true`; no habilitar escrituras reales.
- No tocar Wix Live, SharePoint histórico, pagos, reservas, AEAT, certificados ni datos personales de producción.
- CI offline completa del HEAD `7f2acb3e0dd884478b9a4c6e63e6adedd7c49abc`: SUCCESS (Layer 1, Layer 2, suite offline completa, Wix SDK checks y ESLint). PR #1233 sigue Draft y no se fusiona hasta revisión de código y evidencia QA aislada.
- PR #1234 ya está fusionada como código; la ejecución física de scripts de provisión sigue pendiente de autorización y ejecución local por Marian.
