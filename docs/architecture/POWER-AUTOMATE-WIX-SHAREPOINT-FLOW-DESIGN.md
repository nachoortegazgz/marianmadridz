> **ARCHIVO HISTÓRICO — NO IMPLEMENTAR.** El catálogo PA-01…PA-05 corresponde al diseño RAW anterior. La arquitectura vigente permite PA-01…PA-04 solo para observación, alertas y conciliación; no extraer ni escribir registros originales/libros. Consultar el contrato arquitectónico 2026-12-22.

> **ARCHIVO HISTÓRICO — NO IMPLEMENTAR COMO ESTÁ.** Este diseño corresponde al transporte RAW/outbox anterior y sus flujos PA-01…PA-05 no son ejecutables bajo la arquitectura vigente. Prevalece el contrato [Wix–SharePoint 2026-12-22](WIX-SHAREPOINT-ARCHITECTURE-AND-IMPLEMENTATION-CONTRACT-2026-12-22.md): Wix/Graph es el writer único; Power Automate solo observación, alertas y conciliación; no consulta RawSourceOutbox ni escribe documentos/registros originales. La especificación PA vigente es el playbook [WIX-SHAREPOINT-IMPLEMENTATION-PLAYBOOK-2026-12-22](WIX-SHAREPOINT-IMPLEMENTATION-PLAYBOOK-2026-12-22.md).

# Diseño de flujos Power Automate — MarianMadrid (histórico supersedido)

> **Reconciliación vigente 2026-12-21:** las referencias históricas a los latches globales `RAW_SOURCE_CAPTURE_MODE` y `EXTERNAL_INTEGRATION_READ_ONLY` están retiradas de main; no son gates efectivos actuales. Hay call sites parciales de productores (events, bookingSaga, TPV), pero el writer predeterminado no inyecta el adaptador Outbox requerido por `rawSourceWriterCore.js` y devuelve `NOT_QUEUED / RAW_OUTBOX_ATOMIC_ADAPTER_REQUIRED`. El wrapper fuerza `synthetic-qa`; no habilitar Graph ni inferir captura persistida. Consultar [STATE-NOW](../STATE-NOW.md) y [REQUIREMENT-TRACEABILITY](../REQUIREMENT-TRACEABILITY.md#6-m365-raw-hallazgo-de-wiring-y-bloqueo-de-persistencia).

**Autoridad:** [Plan de implementación de la capa externa](POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md).  
**Versión:** 1.2 — 17-12-2026. **Estado:** diseño; no desplegado ni certificado en tenant.

## Contrato de destino

- SSOT: Wix.
- Único writer de archivos RAW: Wix backend → Microsoft Graph.
- Destino: sitio `MarianMadridCumplimiento`, biblioteca `MarianMadrid_RegistroFiscal`.
- El árbol `_QA_SINTETICO` fue eliminado. No recrearlo.
- No usar `Documents`, biblioteca alternativa, sitio QA ni raíz 09.
- PA solo observa/valida metadatos, concilia evidencias, registra estados técnicos auxiliares y alerta. Nunca escribe/actualiza/mueve/elimina archivos fuente ni hace writeback Wix.

## Rutas que debe reconocer PA-01

| Dominio | Patrón relativo canónico |
|---|---|
| bookings | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas/AAAA/MM` |
| orders | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos/AAAA/MM` |
| payments | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/03_Pagos_Transacciones/AAAA/MM` |
| tpv | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/04_TPV/AAAA/MM` |
| cash | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/05_Caja_Movimientos/AAAA/MM` |
| refunds | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/06_Devoluciones_Reembolsos/AAAA/MM` |
| invoices | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/07_Facturas/AAAA/MM` |
| documents | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/AAAA/MM` |
| inventory | `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/AAAA/MM` |
| labor | `07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM` |

La ruta laboral no contiene `01_Fuentes_Atomicas_Raw`. El año/mes procede de `occurredAt`, no de la fecha de creación del archivo. La existencia física de cada partición mensual no está garantizada: PA no crea carpetas y debe clasificar una ruta ausente como incidencia.

## Catálogo único

| ID | Nombre | Trigger | Acciones / destino |
|---|---|---|---|
| PA-01 | MM-Raw-Ingest-Monitor | SharePoint — When a file is created (properties only), biblioteca canónica | Filtrar allowlist exacta, leer propiedades y escribir observación mínima en MM_IntegrationEvents (propuesta) |
| PA-02 | MM-Raw-Reconcile | Manual durante certificación; recurrence apagada | Comparar observaciones, metadatos SharePoint y endpoint Wix GET-only si existe; resultado en MM_IntegrationReconciliation (propuesta) |
| PA-03 | MM-Raw-Document-Verify | Child flow desde PA-01 solo para documents | Comprobar metadatos/evidencia de read-back; resultado técnico minimizado |
| PA-04 | MM-Raw-DeadLetter | Child flow desde scopes de error PA-01/02/03 | Registrar errores mínimos en MM_IntegrationDeadLetter (propuesta) |
| PA-05 | MM-Raw-Health | Manual durante certificación; recurrence apagada | Métricas agregadas en MM_IntegrationHealth (propuesta), alerta minimizada |

## Conciliación: qué puede demostrar cada capa

**SharePoint Trigger / PA-01:** driveId, itemId, nombre, ruta, tamaño, eTag y timestamps del elemento. No asumir que el trigger expone `eventKey`, `contentChecksum` o `occurredAt` del Outbox Wix.

**Wix Outbox:** conserva `eventKey`, `eventId`, `sourceDomain`, `occurredAt`, `relativePath`, `fileName`, `contentChecksum`, estado y recibos con `transportItemId`. La conexión/endpoint GET-only para que PA consulte estos datos no está desplegado ni verificado.

**Sin endpoint Wix GET-only:** PA-02 solo puede comprobar consistencia de sus observaciones contra el estado actual de SharePoint y debe etiquetar el resultado `SHAREPOINT_OBSERVATION_ONLY`. No declarar conciliación Wix↔SharePoint completa.

**Con endpoint aprobado:** comparar eventKey, dominio, ruta, nombre, checksum declarado, estado Outbox y transportItemId con el elemento SharePoint. Sin hash confiable del writer, `CHECKSUM_UNVERIFIED`; no afirmar que PA recalcula SHA-256.

## Reglas comunes

- Rechazar rutas con `_QA_SINTETICO`, fuera de los diez patrones, con partición inválida o en biblioteca distinta.
- No usar la fecha SharePoint como sustituto de occurredAt.
- No crear/provisionar carpetas mensuales.
- No descargar ni persistir payload RAW, PII, tokens o secretos.
- No crear ni modificar archivos, metadatos fuente, listas Wix ni registros fiscales/comerciales.
- Reintentos de entrega pertenecen al writer Wix/Outbox, nunca a PA.
- Las listas técnicas son propuestas; inventariar antes de crear y comprobar permisos, unicidad y retención.

## Versiones anteriores retiradas

Quedan retiradas las propuestas de recepción HTTP, escritura de archivos por PA, reintento de entrega, aprovisionamiento QA, correo de proveedores, Cierre Z/PA-02B y evidencia laboral bajo PA-01..PA-05. Los objetos existentes del tenant (Wix Fiscal España, Gestor Wix Microsoft, FLUJO CIERRE Z DIARIO y FLUJO REGISTRO CONTA) no se han inspeccionado ni eliminado; no asumir que coinciden con este catálogo.

Los latches globales `RAW_SOURCE_CAPTURE_MODE` y `EXTERNAL_INTEGRATION_READ_ONLY` fueron retirados; no tratarlos como gates efectivos. El writer predeterminado no inyecta adaptador Outbox y no persiste eventos; no activar Graph ni PA. `RELEASE: NO-GO`. El inventario real de Power Automate y sus definiciones/run history siguen pendientes.


## Read-back físico y bloqueos confirmados — 2026-12-17

Ver [auditoría de tenant y biblioteca](../audits/2026-12-17-POWER-AUTOMATE-TENANT-AND-PHYSICAL-READBACK.md).

- Ocho raíces funcionales y ocho carpetas terminales 01–08 existen, pero todas las terminales operativas carecen de particiones AAAA/MM.
- Inventario: Movimientos_Fuente existe sin carpetas año/mes.
- Laboral: 07/2026/Registros_Horarios_Mensuales existe sin carpeta MM; 07/01_Fuentes_Atomicas_Raw es legacy, está vacía y no es una ruta válida.
- No existen las cuatro listas técnicas propuestas.
- RawSourceOutbox tenía 0 elementos en la lectura histórica de 2026-12-17; no se ha revalidado en este corte. El adaptador filtra `synthetic-qa`, pero no está conectado al writer por defecto. No hay endpoint GET-only de servicio para PA-02.
- La sesión no dispone de acciones Power Automate Management / Power Platform Admin. Ningún PA-01..PA-05 ni flow histórico se ha leído, creado o editado.

Estado: diseño alineado; despliegue tenant pendiente. No activar ni crear carpetas/listas como workaround. PA-02 debe permanecer SHAREPOINT_OBSERVATION_ONLY hasta disponer de canal Wix GET-only compatible con licencias y DLP.
