> **RECTIFICACIÓN VINCULANTE 2026-12-22 — precedencia arquitectónica:** el contrato [WIX-SHAREPOINT-ARCHITECTURE-AND-IMPLEMENTATION-CONTRACT-2026-12-22](WIX-SHAREPOINT-ARCHITECTURE-AND-IMPLEMENTATION-CONTRACT-2026-12-22.md) es la fuente de diseño vigente. Wix persiste los hechos y el backend Wix/Graph es el único writer operativo de documentos/libros. Power Automate se limita a observación, alertas y conciliación; no extrae ni escribe registros originales, no actualiza libros y no escribe en Wix. No crear un segundo ledger RAW/outbox de negocio. Las descripciones PA como writer del cuerpo de este documento quedan supersedidas y no son instrucciones ejecutables. Mantener RELEASE NO-GO y gates de activación.

# Playbook detallado de implementación — Marian Madrid

**Versión:** 1.0 · **Corte:** 22-12-2026 · **Estado:** diseño ejecutable; implementación por lotes pendiente.  
**Plan rector:** [UNIFIED-IMPLEMENTATION-AND-COMPLIANCE-PLAN.md](UNIFIED-IMPLEMENTATION-AND-COMPLIANCE-PLAN.md)  
**Registro campo a campo:** [WIX-CMS-FIELD-TO-DESTINATION-REGISTER-2026-12-22.json](WIX-CMS-FIELD-TO-DESTINATION-REGISTER-2026-12-22.json) (schema 1.4.0) · **Linaje por campo:** [WIX-CMS-PRODUCER-CONSUMER-FIELD-LINEAGE-2026-12-22](WIX-CMS-PRODUCER-CONSUMER-FIELD-LINEAGE-2026-12-22.md)  
**Biblioteca:** `MarianMadrid_RegistroFiscal` · **Titular:** MARIAN MADRID · **Centro:** Zaragoza capital, Aragón, territorio común.

> Este playbook no certifica cumplimiento ni declara configurados los flujos. Convierte el plan rector en una secuencia de ingeniería con dependencias, decisiones, contratos, controles, pruebas, entregables y gates. Todo dato no confirmado se mantiene como pendiente, no como default productivo.

## 1. Decisión ejecutiva

### Gate de linaje que bloquea el mapping

El inventario tiene 1.230 campos; el registro v1.4.0 incorpora referencias literales para 481 campos de TPV, caja, Z, contabilidad, reservas y laboral. 357 tienen coincidencias en los módulos inspeccionados y 124 no. La búsqueda literal no es análisis AST ni demuestra persistencia, lectura funcional o valor no nulo. La aprobación requiere seguir cada campo desde su origen hasta el insert/update y desde el read/query hasta el consumidor, inspeccionar subesquemas anidados, validar reglas fiscales/laborales y ejecutar read-back autorizado. Mientras tanto, todas las columnas destino permanecen `NOT_APPROVED`.

### 1.1 Arquitectura elegida

**Wix-first, exportación asíncrona y materialización controlada en SharePoint/Excel.**

1. El hecho de negocio se valida y persiste en el dominio Wix que lo gobierna.
2. El documento original emitido por Wix/TPV/proveedor se conserva como artefacto fuente, sin reconstruirlo ni sustituirlo.
3. La extracción externa lee datos ya persistidos mediante API/contrato autorizado; no crea una segunda colección de eventos de negocio.
4. El backend Wix coordina extracción y proyección; el writer Wix/Graph entrega los documentos y libros. Power Automate solo observa, alerta y concilia evidencias ya exportadas.
5. SharePoint conserva documentos, JSON fuente, manifiestos y libros Excel de trabajo. Excel es una vista de cumplimiento/gestoría, no una base transaccional.
6. La entrega solo pasa a COMPLETE tras verificar en destino la existencia, clave de origen, contenido/hash y lectura posterior.
7. Si SharePoint o Power Automate fallan, la transacción Wix ya confirmada permanece válida y pendiente de exportación; no se pierde ni se revierte por caída documental.

### 1.2 Alternativas comparadas

| Alternativa | Descripción | Ventajas | Riesgos/defectos | Dictamen |
|---|---|---|---|---|
| A. Power Automate como escritor directo de Wix y SharePoint | Wix/PA se reparten la escritura de negocio; PA crea/actualiza transacciones o colecciones. | Menos código Wix inicial. | Dos autoridades, reglas duplicadas, escrituras parciales, permisos amplios, riesgo de reescribir importes/estados, mala recuperación. | **Descartada.** |
| B. Wix backend empuja directamente cada transacción a SharePoint/Excel | Cada venta/operación llama Graph y escribe archivos/filas en línea. | Latencia baja y control desde Wix. | Acopla el éxito comercial a Microsoft; gestión de tokens/Graph en el camino crítico; bloqueo/contención de Excel; reintentos y throttling complican la operación. | **Descartada como camino principal.** Solo considerar para artefactos puntuales y no críticos tras diseño. |
| C. Wix persiste primero; extracción asíncrona Wix/Graph; SharePoint/Excel con writer único y Power Automate auxiliar | Evento backend y barrido incremental recuperan registros; Wix/Graph prepara y entrega artefactos; PA observa resultados, concilia metadatos y alerta. | Mantiene SSOT; desacopla fallos; controla identidad, idempotencia, hash y read-back en un solo writer. | Requiere Graph app identity, permisos mínimos, código Wix y validación de tenant; Excel exige serialización. | **Elegida.** Respeta autoridad Wix y mantiene integridad/recuperabilidad. |

La alternativa C es híbrida solo en transporte, no en autoridad: no introduce una segunda colección Wix ni un segundo ledger de negocio. El estado técnico de entrega puede registrarse como metadato mínimo en RegistroIntegracion, sujeto a validar su schema, o derivarse de los manifests Graph; nunca contiene una copia paralela de la transacción como autoridad.

### 1.3 Restricción de latencia y licencia

No se declara “casi tiempo real” hasta probar un mecanismo soportado en el tenant:
- Opción preferida: evento backend Wix soportado por el dominio para iniciar la entrega asíncrona Wix/Graph tras persistir el hecho.
- Complemento obligatorio: job/barrido incremental ejecutado en backend Wix para recuperar eventos perdidos y reconciliar cursores.
- Power Automate no recibe ni valida webhooks de negocio para escribir registros; solo observa SharePoint y genera alertas/conciliaciones.
- No asumir que HTTP, custom connector, conector Wix de terceros o Graph están incluidos en Power Automate Free/Standard. Verificar clasificación Premium, plan, DLP, environment, connection reference, owner y límites antes de elegir.
- Wix documenta que los backend event handlers Velo se ejecutan en el sitio publicado y no funcionan en Preview. Por ello, no se declara probado el trigger mientras el sitio esté Draft; requiere gate de release.
- Los webhooks REST externos de Wix llevan JWT firmado. Si se introduce un receptor fuera de Wix, verificar firma, emisor, audiencia, antigüedad y replay en el backend antes de aceptar; no delegar esa validación a un flow PA genérico.
- La notificación es una señal; el backend vuelve a leer el registro fuente por ID/cursor y valida el estado antes de exportar.

## 2. Contratos y sistemas de autoridad

| Dato/hecho | Fuente que manda | Lectura externa permitida | Prohibición |
|---|---|---|---|
| Reserva, disponibilidad, servicio, fase F1/F2 | Wix Bookings V2 + saga/código propio para la fase auxiliar | Estado, IDs, recurso, intervalos y pagos mínimos para conciliación | SharePoint/PA no crea, mueve ni cancela reservas. F2 no se expone a reserva del cliente. |
| Pedido ecommerce | Wix Stores/eCommerce API, una sola fuente canónica por pedido | Pedido, líneas, moneda, estado y referencias necesarias | No sumar duplicados de Stores y eCommerce. |
| Venta TPV | `TransaccionesTPV` y writer TPV canónico | Venta confirmada, líneas, totales, impuestos y referencias | No inferir factura emitida desde pedido o movimiento de caja. |
| Pago | Wix Payments/PSP y movimientos TPV/caja autorizados | Estado, medio, importe, referencia tokenizada y conciliación | No guardar PAN/CVV, credenciales ni datos de tarjeta. No reintentar capturas. |
| Movimiento de caja | `MovimientosCaja` | Evento inmutable y referencias | No derivar movimiento de saldo snapshot. |
| Cierre Z | `tpvCierres.web.js` y `HistoricoCierresZ` | Cierre final, snapshot, recuentos, conciliación y hash | PA no calcula, firma, genera ni corrige Z. |
| Libro fiscal/contable | Registros fuente validados y libros configurados por régimen | Proyección de campos aprobados | No inferir cuenta, cuota, fecha fiscal ni deducibilidad. |
| Jornada | `RegistrosHorariosStaff` y política aprobada | Fichajes y ajustes autorizados | No exportar datos de clientes ni perfiles completos del empleado. |
| Inventario | Fuente de movimientos que se identifique; Wix Stores actual solo ofrece snapshots/catálogo | Snapshot identificado como snapshot | No tratar stock actual como historial de entradas/salidas o coste. |
| Documento recibido | Factura original del proveedor / canal de recepción aprobado | Documento y metadatos verificados | No fabricar factura recibida desde OCR o un apunte manual sin revisión. |
| Entrega técnica | `RegistroIntegracion` / estado técnico autorizado o checkpoint SharePoint | Correlación, intento, estado y hash | Nunca convertir metadatos de entrega en hecho de venta. |

### 2.1 Envelope de exportación común

Campos obligatorios del manifiesto de entrega (no sustituyen al payload original):
- `sourceSystem`, `sourceCollection`, `sourceRecordId`, `sourceRevision` si la fuente la proporciona.
- `businessKey`, `eventType`, `occurredAtUtc`, `createdAtUtc`, `timezone`.
- `mappingId`, `mappingVersion`, `schemaVersion`.
- `destinationSite`, `destinationLibrary`, `destinationPath`, `destinationWorkbook`, `destinationSheet`, `destinationRowKey`.
- `sourcePayloadHash`, `artifactHash`, `exportedAtUtc`, `flowRunId`.
- `deliveryStatus`, `readBackStatus`, `reconciledAtUtc`, `errorCode` cuando proceda.

Reglas:
- Hash sobre bytes/canonicalización versionada; no cambiar orden/serialización sin subir versión de algoritmo.
- Separar hash del payload fuente, hash del documento original y hash del artefacto exportado.
- Guardar instantes UTC y zona IANA `Europe/Madrid`; no reemplazar fecha/hora local de negocio por UTC sin columna explícita.
- Mantener valores originales tipados. Las conversiones para XLSX se documentan como proyección, nunca como sustitución de la fuente.
- Dinero: unidad menor entera en Wix; al Excel decimal solo con regla de escala/moneda y control de redondeo explícitos. No usar float como autoridad de cálculo.

### 2.2 Protocolo Graph de escritura create-only

1. Obtener token app-only en backend Wix desde Wix Secrets Manager; nunca desde frontend, PA ni archivo versionado.
2. Resolver siteId/driveId/folderId desde allowlist y configuración aprobada; no construir rutas desde datos no confiables.
3. Preparar bytes completos del artefacto y calcular SHA-256, tamaño y MIME antes de iniciar la carga.
4. Crear carpeta solo si el aprovisionamiento está autorizado; si falta ruta, devolver MISSING_CANONICAL_FOLDER, no improvisar destino.
5. Para originales/manifests/snapshots inmutables, usar createUploadSession y fijar `item.@microsoft.graph.conflictBehavior=fail`, incluso para archivos pequeños. El endpoint simple PUT /content es upload-or-replace y no documenta conflictBehavior como query parameter; no inventarlo ni usar PUT para crear originales. Nunca usar replace ni rename automático.
6. Ante 409/nameAlreadyExists, leer el archivo existente y comparar SHA-256: mismo hash = repetición idempotente; distinto hash = CONFLICT/DEAD_LETTER con incidencia. No sobrescribir.
7. Tras 201/200, volver a leer bytes y calcular SHA-256 de read-back. Solo después crear manifest completo con itemId/eTag/size/hash y marcar COMPLETE.
8. Respetar Retry-After y backoff exponencial para 429/5xx; no reintentar 400/401/403 sin corregir causa. El retry pertenece al writer, nunca a PA.
9. Para archivos >10 MiB, preferir upload session reanudable; rangos múltiplos de 320 KiB y tamaño recomendado 5–10 MiB. No registrar URL preautenticada de upload session en logs.

**Permisos:** los endpoints Graph upload content y createUploadSession tienen tablas de permisos distintas. La referencia de createUploadSession lista Sites.ReadWrite.All como permiso de aplicación menos privilegiado; la de upload content lista Files.ReadWrite.All. Los permisos seleccionados Files.SelectedOperations.Selected/Lists.SelectedOperations.Selected/Sites.Selected permiten limitar recursos en SharePoint, pero su aceptación debe probarse con los endpoints exactos y el tenant. Si el endpoint exige alcance global, no concederlo automáticamente: detener y obtener decisión de riesgo/alternativa de la propietaria.

Fuentes: [Graph upload content](https://learn.microsoft.com/en-us/graph/api/driveitem-put-content?view=graph-rest-1.0), [Graph createUploadSession](https://learn.microsoft.com/en-us/graph/api/driveitem-createuploadsession?view=graph-rest-1.0), [selected permissions](https://learn.microsoft.com/en-us/graph/permissions-selected-overview).

### 2.3 Estructura objetivo del código Velo (propuesta; NO EXISTE hasta implementarse)

La lista siguiente define responsabilidades y límites para la PR técnica futura. Los nombres son rutas propuestas, no afirmación de archivos ya creados. Antes de crearlos, inspeccionar los módulos existentes y reutilizar el mínimo posible.

| Ruta propuesta | Responsabilidad única | Contrato/guardas |
|---|---|---|
| `src/backend/exports/externalExportOrchestrator.js` | Orquestar lectura fuente, selección de mapping aprobado, serialización, escritura Graph y manifest. | Solo después de persistencia Wix; no ejecuta dentro del flujo crítico TPV/Bookings; no modifica registros fuente. |
| `src/backend/exports/externalExportFieldMap.js` | Cargar mapping versionado por dominio/campo desde configuración aprobada. | Rechaza NOT_APPROVED, QA_PENDING y campos WIX_APP no autorizados; no infiere columnas. |
| `src/backend/exports/externalExportSerializer.js` | Serializar snapshot JSON completo y generar CSV/XLSX conforme a diseño AEAT aprobado. | Sin cálculos fiscales/contables; conservar tipos/valores y original; paquete npm auditado y compatible con Wix Editor clásico. |
| `src/backend/exports/externalExportManifest.js` | Construir manifest, hash, IDs fuente/destino, versión mapping, timestamp UTC y resultado read-back. | No incluir NIF/email/teléfono innecesarios, token ni URL de upload session; estados técnicos solamente. |
| `src/backend/exports/externalExportCursor.js` | Cursor/checkpoint por dominio y ventana solapada para barrido incremental. | Usar metadatos mínimos en colección técnica existente solo tras revisar schema; nunca guardar payload de negocio ni crear Outbox paralelo. Si no hay almacenamiento seguro, usar scan solapado + dedupe por source ID/manifest. |
| `src/backend/exports/sharePointGraph.js` | Autenticación app-only, resolución allowlist, carpetas, create-only upload, retry, read-back y hash. | Ya existe y contiene funciones C3; auditar y preservar C3, añadir solo funciones requeridas, no sobrescribir ni borrar el módulo completo. |
| `src/backend/events.js` o hooks/event handlers específicos | Señal ligera tras persistencia para activar exportación asíncrona. | Payload no autoritativo; re-leer Wix por ID/cursor; handler solo en Runtime publicado; validar cobertura por cada API Wix. |
| `src/backend/crons.js` + `src/backend/jobs.config` | Barrido incremental de recuperación y conciliación. | Sustituir/eliminar recoverRawSourceOutboxJob heredado en la PR de retirada; job nuevo no se activa hasta gate; mínimo de scheduler y UTC documentados. |
| `tests/wixSharePointExport.*` (ubicación final según convención existente) | Tests de contrato, idempotencia, conflicto, retries, hash/read-back, mapping y QA cleanup. | Datos QA tipados y marcados; sin CMS LIVE, sin automatizaciones externas, sin Graph real hasta autorización. |

**Secuencia de implementación obligatoria:** (1) inventariar call sites/consumidores RAW; (2) retirar dispatcher/outbox/cron heredado; (3) aprobar mapping y contratos; (4) verificar app identity/permisos Graph endpoint-specific; (5) implementar serializers/manifests/writer; (6) probar offline; (7) abrir PR y CI; (8) tenant QA reversible solo con autorización; (9) Runtime publicado/E2E tras gates. No introducir módulos paralelos si una función existente ya cubre la responsabilidad sin mezclar C3.

### 2.4 Inventario de scripts M365 existentes (inspeccionados en ref main)

| Script/workflow | Comportamiento leído | Estado para la arquitectura vigente |
|---|---|---|
| scripts/m365/Provision-MarianaMadridFiscalFolders.ps1 | Conecta Graph delegado con scope Sites.ReadWrite.All, valida tenant/cuenta marian@, siteId/driveId y biblioteca; crea cualquiera de las ocho raíces que falte y hace read-back. No expone WhatIf/VerifyOnly. | **No ejecutar como preflight**. Las ocho raíces deben inventariarse primero; solo usar una nueva versión con dry-run/verify-only y autorización si falta alguna. |
| scripts/m365/Define-SharePointRoles.ps1 | Conecta PnP Interactive; inspecciona ACL del grupo Integrantes; por defecto solo lee; el switch -Apply quita/agrega permisos Read y puede modificar ACL. No concede escritura a app. | **Read-only sin -Apply**; nunca pasar -Apply sin autorización ACL específica, plan por raíz y read-back. No usarlo para permisos del writer Wix. |
| scripts/m365/Export-PowerAutomateInventory.ps1 | Inventario read-only de flows/owners/connections; instala/importa módulo PowerApps Administration y solicita login interactivo; no exporta definiciones ni secretos ni cambia estado. | Puede usarse para inventario tras autorización de lectura; revisar entorno/identidad y ruta de salida antes. No configura flows. |
| scripts/m365/Provision-SharePointMonthlyPartitions.ps1 | Crea particiones mensuales RAW bajo 08/01_Fuentes_Atomicas_Raw, 06/03_Fuentes_Atomicas_Raw y 07/Registros_Horarios_Mensuales; solicita Sites.ReadWrite.All. | **Legacy RAW — NO EJECUTAR**. No crear particiones antiguas ni nuevas rutas fuera del contrato. |
| scripts/m365/Provision-MarianaMadridRawQaTree.ps1 | Retirado explícitamente: termina con SCRIPT_RETIRED antes de conexiones/escrituras. | No reutilizar ni reactivar. |
| scripts/m365/Remove-ObsoleteDocumentsLibrary.ps1 | Ejecuta Remove-PnPList -Recycle sobre la biblioteca indicada. | **Destructivo — NO EJECUTAR** en esta fase. Requiere autorización explícita y revisión de contenido/retención. |
| .github/workflows/m365-sharepoint-readonly-preflight.yml | Workflow manual no-op; no conecta Graph; explica que el árbol QA antiguo fue retirado. | Retirado; no usar como evidencia de preflight ni como automatización. |

**Regla de scripts:** ningún script PowerShell provisiona permisos, carpetas, elimina bibliotecas o ejecuta Graph write durante QA sin autorización concreta. -Apply, scope Sites.ReadWrite.All, Remove-PnPList o POST/DELETE son efectos mutables y requieren aprobación y plan de reversión. Un inventario read-only no acredita permisos efectivos ni estado de flujos Runtime.

## 3. Registro campo a campo y cómo completarlo

El registro JSON contiene **1.230 entradas de campo** de las 45 colecciones inventariadas (16 NATIVE y 29 WIX_APP). Para cada una incluye colección/revisión, campo, tipo, requerido, ruta candidata, política de exportación, estado del mapa previo y columna destino todavía vacía cuando no existe evidencia.

Estados interpretados:
- `SOURCE_FIELD_IN_LEGACY_ENVELOPE_MAP__LEGAL_COLUMN_NOT_MAPPED`: el campo aparece en el mapa antiguo hacia envelope/ruta; **no** significa que esté mapeado a una columna fiscal/Excel.
- `NOT_MAPPED__API_AND_PURPOSE_REVIEW_REQUIRED`: campo WIX_APP sin destino aprobado; resolver con API propietaria y finalidad.
- `SYSTEM_METADATA_REVIEW`: campo de sistema; normalmente no exportar salvo metadato mínimo de trazabilidad.
- `NOT_APPROVED`: ninguna salida puede activarse por el mero hecho de existir una ruta candidata.

### 3.0 Uso de placeholders QA tipados

El registro JSON v1.2.0 incluye `qaFixtureTemplates` por `wixType`, `qaFixtureTemplateKey` y `qaFixtureReference` por campo:
- Para TEXT/NUMBER/BOOLEAN/DATE/DATETIME/URL/EMAIL/ARRAY_STRING usa el valor de plantilla correspondiente y sustituye `<QA_REFERENCE>` por la referencia única de la fila.
- OBJECT/ARRAY/ANY son solo placeholders de tipo; validar el schema de dominio antes de usarlos.
- REFERENCE/MULTI_REFERENCE necesitan un grafo de registros QA referenciados; no basta con un string si se prueba integridad referencial.
- IMAGE/RICH_CONTENT/PAGE_LINK/ADDRESS/MEDIA_GALLERY requieren fixtures de dominio válidos y aislados; no inventar IDs/medios de producción. Si el campo es opcional, null/[] solo cuando el schema lo permita.
- Cada payload de test debe respetar el objeto qaFixtureEnvelope del JSON: qa=true, environment=QA, sourceSystem=WIX_QA_FIXTURE, purpose=CONTRACT_TEST_ONLY, concept QA-<dominio>-<tipo>, reference QA-<runId>-<colección>-<id>, correlationId QA-<runId> y exportEligible=false. El marcador QA viaja en el envelope/reference, no se fuerza dentro de valores NUMBER/DATE/BOOLEAN nativos. Los placeholders de mapping no son datos fuente y nunca se insertan en CMS LIVE ni se exportan a libros fiscales.

### 3.1 Regla para cerrar cada fila

No cambiar una fila a APPROVED hasta completar todas estas columnas:
1. `destinationWorkbook` (nombre lógico y versión de plantilla).
2. `destinationSheet` (nombre exacto de hoja).
3. `destinationColumn` (nombre técnico exacto del encabezado).
4. `legalBasisRef` (norma/artículo/modelo/guía AEAT y vigencia).
5. `businessMeaning` (definición y unidad).
6. `transformRule` (identidad, conversión, derivación aprobada o exclusión).
7. `privacyClass`, `retentionClass`, `accessGroup`.
8. `nullPolicy`, `requiredWhen`, `validationRule`.
9. `sourceOwner`, `consumer`, `testId`, `approvalStatus`, `approvedBy`, `approvedAt`.

Si no hay origen Wix real, marcar `SOURCE_GAP`; si no aplica legalmente, `NOT_APPLICABLE` con norma/razón; si falta confirmación de régimen, `BLOCKED_TAX_PROFILE`. Nunca asignar por similitud de nombre.

### 3.2 Resolución específica de colecciones NATIVE

| Colección | Destino lógico | Papel correcto | Campos/decisión pendiente |
|---|---|---|---|
| `TransaccionesTPV` | 01 Facturación emitida / tickets | Fuente de la venta TPV | Verificar líneas, estado final, pago mixto, desglose IVA, serie/número y referencia al documento original. |
| `MovimientosCaja` | 03 Cierres Z / movimientos caja | Ledger de movimiento | Clasificar venta, cobro, retirada, ingreso, devolución, ajuste; no deducirlo de `amount` sin tipo y signo contractual. |
| `CajaActual` | 03 / snapshots | Estado derivado | Exportar como snapshot con instante y fuente; nunca sumar como movimiento. |
| `HistoricoCierresZ` | 03 Cierres Z | Evidencia del cierre Wix | Solo finalizado y con segundo recuento/motivo si corresponde; no mutar histórico. |
| `LibroAsientosContablesDetalle` | 04 libros / contabilidad pendiente | Proyección contable/fiscal | Faltan cuenta PGC y debe/haber explícitos; validar que no sea duplicado de MovimientosCaja. |
| `AeatFiscalLedger` | 04 / SIF futuro | Ledger fiscal técnico | Fuera del MVP; no escribir ni reenviar en esta fase. |
| `AeatFiscalOutbox` | 08 auditoría técnica | Estado de transporte fiscal | No ejecutar remisión AEAT desde Power Automate. |
| `RegistrosHorariosStaff` | 07 laboral | Fuente de jornada | Revisar pares entrada/salida, pausas, correcciones, identidad, zona y auditoría. |
| `ConfigRegistroJornada` | 07 laboral restringido | Política/configuración | No publicar configuración de seguridad; revisar vigencia y responsable. |
| `MapaStaff` | 07 laboral restringido | Referencias de identidad | Los datos placeholder no son identidades reales. Minimizar NIF/contactos. |
| `CitasF2` | 08 auditoría/reservas auxiliares | Proyección auxiliar | No usar para ventas ni como fuente de Bookings V2. |
| `ServiciosCatalogo`, `ComplementosCatalogo` | 08 referencias / 06 inventario | Maestro catálogo | No contabilizar como venta, gasto o stock movido. |
| `ControlOperativo`, `RegistroIntegracion` | 08 auditoría | Estado técnico | Exportar solo metadatos mínimos, sin payload libre/PII. |
| `RawSourceOutbox` | Sin destino operativo | Legacy a retirar tras análisis | No transportar; no borrar colección hasta demostrar consumidores cero y conservar evidencias necesarias. |

### 3.3 Resolución de colecciones WIX_APP

- `Bookings/*`: usar API/eventos de Bookings; extraer reserva final, ID, servicio/recurso/intervalo y pago/reembolso si la finalidad lo requiere. No extraer agenda completa ni datos de contacto superfluos.
- `eCommerce/Orders` y `Stores/Orders`: resolver cuál es el registro canónico para cada canal. Si representan el mismo pedido, una única clave de negocio y una sola exportación. No agregar ambos conjuntos.
- `Stores/Products`, `StoreCatalog/Products`, variantes e inventario: catálogo/snapshot. Para un libro de movimientos de inventario se necesita fuente de eventos de entrada/salida, compra, venta, ajuste y devolución; no se ha demostrado una colección así.
- `Members/*`, `Forms/*`: excluir por defecto. No exportar correo, teléfono, dirección, fotos, alergias, cumpleaños, género, preferencias o suscripciones a libros fiscales/laborales.
- `Locations/Locations`, `Bookings/Staff`: referencia mínima de local/recurso cuando se necesite para identificar una operación; no exportar perfiles personales indiscriminados.
- `Blog/*`, `CampaignManager/*`, `Marketing/Coupons`: no son ledgers. El descuento/cupón aplicado se toma de la transacción/pedido fuente, no se exporta la campaña completa.

## 4. Estructura canónica SharePoint

Mantener solo la biblioteca existente `MarianMadrid_RegistroFiscal` y sus ocho raíces:
- `01_Facturacion_Emitida`
- `02_Facturacion_Recibida_Proveedores`
- `03_Cierres_Z_Diarios`
- `04_Libros_Registro_AEAT`
- `05_Paquetes_Gestoria_Trimestral`
- `06_Inventario_y_Stock`
- `07_Laboral_RD8_2019`
- `08_Auditoria_y_Trazabilidad`

No recrear bibliotecas QA, raíces RAW ni árboles alternativos. No renombrar rutas existentes sin inventario y aprobación.

### 4.1 Estructura de expediente por ticket

`01_Facturacion_Emitida/AAAA/MM/Tickets_TPV_Individuales/AAAA-MM-DD_SERIE_NUMERO_IDVENTA/`

- `ticket-original.ext`: bytes del documento que emitió realmente el TPV/SIF; extensión real, no PDF fabricado.
- `ticket-source.json`: snapshot fiel y completo del registro fuente Wix de venta, con schema/version.
- `payments.json`: pagos secuenciales/mixtos y referencias no sensibles.
- `adjustments-refunds.json`: anulaciones, rectificativas, devoluciones, motivo, actor, vínculo al original.
- `manifest.json`: IDs, hashes, mapping, exportación, flow run y read-back.

El nombre de carpeta no debe ser la clave única; usar ID Wix + tipo de documento + versión de mapping como clave idempotente. Si no hay ticket original, no crear un archivo que aparente ser original: marcar `SOURCE_DOCUMENT_MISSING` y alertar.

### 4.2 Libros Excel

- Un workbook por obligación/libro y ejercicio fiscal, según plantilla oficial AEAT vigente; las hojas y columnas se copian desde los diseños de registro oficiales vigentes, no se inventan.
- AEAT especificación 2025–2026 V.18.02.2026: IVA en un único XLSX con hojas EXPEDIDAS, RECIBIDAS y BIENES-INVERSIÓN si aplica; IRPF en un único XLSX con INGRESOS, GASTOS y BIENES-INVERSIÓN si aplica; opción unificada con EXPEDIDAS_INGRESOS y RECIBIDAS_GASTOS. Los nombres deben coincidir exactamente.
- Pre303/Renta WEB: XLSX de importación ≤4 MB y libros acumulados desde 1 de enero hasta fin del periodo, sin fraccionar el libro por trimestre. Los paquetes trimestrales para gestoría pueden llevar resúmenes, pero el libro oficial sigue acumulado. El nombre de exportación concatena ejercicio, NIF, tipo C/D/T y nombre/razón social en el orden de AEAT; el NIF solo en exportación restringida y sin logs.
- Contrastar cada ejercicio el diseño XLSX vigente y usar el validador de libros de AEAT cuando proceda.
- Separar libros de ventas/ingresos, compras/gastos y bienes de inversión cuando el régimen IRPF confirmado los exija; separar IVA expedidas/recibidas/bienes inversión según régimen y obligación.
- Paquete trimestral para gestoría es una exportación/versionado del libro anual, no una segunda fuente.
- Libro laboral separado y ACL restringida; no compartir con gestoría fiscal salvo necesidad contractual.
- No usar un workbook como cola transaccional. Mantener JSON/documento fuente inmutable y workbook como vista reconstruible.
- **No usar Excel Workbook REST API de Graph con autenticación app-only**: Microsoft documenta Application: Not supported para workbook/createSession y otras operaciones workbook/worksheet. El writer Wix app-only no debe depender de sesiones ni CRUD del libro. Generar el XLSX completo en backend con librería npm compatible y auditada (instalada/validada en Wix Editor clásico) o producir CSV UTF-8 como artefacto intermedio; subir el binario terminado mediante createUploadSession con conflictBehavior=fail; simple PUT .../content solo para reemplazos mutables expresamente versionados y aprobados. Verificar runtime, licencia del paquete, memoria/tamaño, formato AEAT y round-trip antes de aprobar la librería. Una identidad delegada para Graph Excel API cambiaría el modelo de seguridad y requeriría ADR y autorización.
- El conector Excel Online (Business) documenta límite de archivo 25 MB, bloqueo de actualización/borrado hasta seis minutos y falta de soporte para modificaciones simultáneas desde múltiples clientes. Por eso cada workbook tendrá **un solo escritor**; concurrencia del flujo = 1 para la fase de escritura, reintentos y bloqueo detectado, partición por ejercicio/libro y rotación antes del límite. Estos límites del conector Excel Online no deben confundirse con Graph driveItem upload ni con límites de las APIs workbook.
- Si el volumen o la latencia exceden esa capacidad, conservar documentos JSON en SharePoint y generar Excel por lotes; no paralelizar escrituras sobre la misma tabla.

## 5. Diseño Power Automate — flujos auxiliares PA-01…PA-04

Estos flujos no transportan ni escriben registros originales. Los cuatro parten OFF y solo se configuran tras comprobar licencia, entorno, DLP, owner, connection references, permisos y trigger reales.

### PA-01 — MM-SP-Export-Observer
**Trigger:** SharePoint file created/modified properties en MarianMadrid_RegistroFiscal.  
**Lectura:** ruta, nombre, tamaño, MIME, eTag, itemId y manifest asociado.  
**Acciones:** validar allowlist y presencia de manifest; detectar rutas no autorizadas, documentos incompletos o duplicados; generar alerta interna minimizada.  
**Escritura:** solo observación técnica en lista existente y aprobada, si es necesaria. No crear/actualizar/mover/eliminar documentos ni libros.  
**PASS:** observa archivo real del writer, clasifica la ruta y alerta ante manifiesto ausente; no tiene permiso de mutación sobre documentos.

### PA-02 — MM-Export-Reconciliation
**Trigger:** manual durante certificación; después recurrence aprobada.  
**Lectura:** manifests, metadatos Graph y lista técnica de recibos/RegistroIntegracion si existe un endpoint/lectura permitida.  
**Acciones:** comparar source ID, documentKind, mappingVersion, hash, target itemId y resultado read-back; emitir MATCHED, MISSING, HASH_MISMATCH o INCOMPLETE_EVIDENCE.  
**Escritura:** solo resultado técnico de conciliación en lista aprobada; no reparar, reenviar ni reescribir.  
**PASS:** diferencias detectadas y trazables; no declara Wix↔SharePoint conciliado si falta evidencia autenticada del writer.

### PA-03 — MM-Export-Exception-Alert
**Trigger:** incidencia de PA-01/PA-02 o elemento de dead-letter técnico.  
**Acciones:** enviar alerta interna con correlationId, código, etapa y enlace interno; no incluir payload, NIF, email, teléfono ni tokens.  
**Escritura:** ninguna en registros fuente.  
**PASS:** alerta deduplicada y minimizada; fallo de notificación no altera el estado de Wix.

### PA-04 — MM-External-Layer-Health
**Trigger:** recurrence diaria o ejecución manual en certificación.  
**Lectura:** contadores agregados de manifests/conciliación/incidencias y última ejecución.  
**Acciones:** calcular antigüedad de pendientes, errores abiertos y última conciliación; alertar al responsable.  
**Escritura:** solo lista técnica de salud existente y aprobada.  
**PASS:** informe reproducible, datos agregados y fuente/ventana temporal identificadas.

### 5.1 Límites de licencia y seguridad

- El conector SharePoint aparece clasificado Standard en el catálogo de Microsoft; esto no acredita que el tenant tenga cada trigger, plan, DLP, capacidad Copilot o conexión configurados.
- No asumir HTTP, custom connector, conector Wix de terceros ni Power Platform Management como Standard. No introducirlos sin verificar licencia y autorización.
- No usar PA para ejecutar Graph upload ni como writer Excel; no reintentar uploads. El writer Wix/Graph controla auth, retry, idempotencia y dead-letter.
- No activar PA-01…PA-04 durante documentación/QA. Primero exportar las definiciones reales del tenant y comparar Flow ID, owner, connections, permisos, trigger, concurrency, retries y run history.
- Si no existe licencia/capacidad para la conciliación automatizada, usar lectura manual/alerta manual; no modificar la autoridad de datos para sortear el bloqueo.

## 6. Diseño de libros y obligaciones: matriz de aplicabilidad

| Área | Base normativa/administrativa | Aplicabilidad | Destino | Gate |
|---|---|---|---|---|
| Facturación | RD 1619/2012 arts. 6–7, 14–15; Ley 37/1992 art. 164 | Obligación de facturar y conservar según tipo de operación | 01 y libros IVA | Identificar quién emite factura y el SIF real. |
| IRPF estimación directa simplificada | Ley 35/2006 art. 104; RD 439/2007 art. 68; Orden HAC/773/2019 | Si el alta censal confirma esa modalidad; libros ventas/ingresos, compras/gastos, bienes inversión para actividad empresarial | 04 | Confirmación censal/gestoría y formato AEAT vigente. |
| IRPF módulos | LIRPF/RIRPF y obligaciones AEAT de estimación objetiva | Solo si alta/actividad/magnitudes lo permiten; no asumir que es directa simplificada | 04 | Confirmar epígrafe, módulos y exclusiones. |
| IVA general | Ley 37/1992 arts. 164 y siguientes; RD 1624/1992 y RD 1619/2012 | Según régimen real; libros expedidas, recibidas, bienes inversión y otros cuando proceda | 04 | Confirmar régimen, SII y periodicidad. |
| IVA simplificado/recargo/criterio de caja | LIVA y RIVA, normas específicas | Solo si censalmente aplica | 04 | Diseñar columnas/obligaciones específicas. |
| PGC/contabilidad mercantil | Código de Comercio art. 25; RD 1514/2007 y RD 1515/2007 | No convertirlo automáticamente en un PGC completo. Verificar calificación de la actividad, modalidad IRPF y obligación aplicable con asesoría | 04/05 | Aprobación del plan contable y cuentas. |
| Jornada | ET art. 34.9 | Registro diario inicio/fin, conservación 4 años y disponibilidad | 07 | Política, convenio aplicable y controles de acceso. |
| Protección datos | RGPD arts. 5, 6, 28, 30, 32; LOPDGDD | Tratamiento de clientes/staff y encargados | 07/08 y controles | Registro de actividades, base jurídica, contratos, retención y seguridad. |
| SIF/VERI*FACTU | RD 1007/2023, Orden HAC/1177/2024 y modificaciones vigentes | Aplicabilidad/exclusiones dependen de actividad, SII, productor y régimen | Futuro | No activar; validar software emisor, modalidad, declaración responsable y calendario. |

**Precisión fiscal:** AEAT distingue empresario mercantil en estimación directa normal, actividad no mercantil y estimación directa simplificada, profesionales y módulos. No inferir la modalidad por ser peluquería. Los libros de IVA son distintos de los de IRPF. Los formatos XLSX publicados por AEAT se actualizan por ejercicio; usar la versión vigente al momento de implementación, registrar fecha y hash.

**Precisión PGC:** `LibroAsientosContablesDetalle` no acredita por sí solo un Libro Diario PGC completo: el esquema auditado carece de código de cuenta y campos explícitos debe/haber. No deducir cuentas de signo, naturaleza o texto. Si gestoría requiere PGC, diseñar una capa contable formal con catálogo de cuentas aprobado, asientos balanceados, diario/mayor, periodificación y cierres, y pruebas de cuadre.

**Precisión laboral:** el mínimo de cuatro años citado es para registro de jornada ET 34.9. No usarlo como plazo único para nóminas, cotizaciones, PRL, contratos o expedientes. Revisar convenio colectivo estatal/autonómico/provincial aplicable a peluquerías y estética en Zaragoza, y el calendario/descansos.

## 7. Factura electrónica B2B, SIF/VERI*FACTU y QR — líneas separadas

### 7.1 Factura electrónica B2B (RD 238/2026 + Orden HAC/1028/2026)
- La Orden HAC/1028/2026 se publicó el 05-10-2026 y entró en vigor el 06-10-2026; desde esa fecha corren plazos: 12 meses para sujetos con volumen anterior superior a 8 M EUR (06-10-2027) y 24 meses para el resto (06-10-2028). Confirmar volumen y ámbito de aplicación.
- Se aplica a relaciones domésticas entre empresarios/profesionales dentro del ámbito del art. 3 RD 238/2026; no convertir tickets B2C en factura electrónica B2B. Facturas simplificadas del art. 4 RD 1619/2012 y operaciones del art. 4 RD 238/2026 están excluidas, salvo excepciones expresas.
- Los plazos de emisión/recepción son 12 meses desde 06-10-2026 para volumen anterior >8 M EUR (06-10-2027) y 24 meses para el resto (06-10-2028). Para personas físicas y entidades en atribución de rentas IRPF con volumen ≤8 M EUR, la DT tercera concede hasta 12 meses adicionales desde que el RD produzca efectos para las obligaciones de comunicación de estados y pagos de los arts. 10 y 12 (previsión 06-10-2029 si la aplicación efectiva individual empieza 06-10-2028); verificar el cómputo y condiciones del caso.
- Conservar el original estructurado en la sintaxis realmente usada por la plataforma (UBL, Facturae, EDIFACT o Peppol BIS). La solución pública usa EN16931/UBL; si se utiliza plataforma privada, remitir simultáneamente copia electrónica fiel en UBL a la solución pública, con indicador de copia y acuse. La solución pública AEAT es gratuita y puede elegirse como vía de emisión/recepción.
- Clave única B2B conforme art. 6 Orden HAC/1028/2026 = concatenación NIF emisor + serie + número + fecha de expedición; mantenerla como correlación, sin sustituir el ID fuente Wix/plataforma.
- Modelar y conservar estado/fecha de aceptación o rechazo comercial, fecha de vencimiento, fecha de recepción si resulta relevante y pago efectivo completo/fecha. El destinatario comunica obligatoriamente rechazo y pago efectivo completo a la solución pública; el emisor puede comunicar otros estados voluntariamente si la plataforma lo soporta. No inferirlos desde el asiento o la transacción TPV.
- Si se remite copia fiel UBL, marcarla como copia mediante el indicador de copia del anexo I; no adjuntar ficheros embebidos. La solución pública es gratuita y, si se utiliza para emisión/interconexión, no se remite copia duplicada.
- La biblioteca conserva el original estructurado (UBL/Facturae/EDIFACT/Peppol BIS) y, cuando aplique, copia fiel UBL y acuse; PDF solo como representación adicional. No incrustar anexos en la factura/copia UBL; adjuntos en archivos separados. SharePoint/Excel/Power Automate no son plataforma B2B ni realizan remisiones.
- No habilitar servicios AEAT, certificados ni remisiones en este proyecto sin autorización y gate separado.

### 7.2 SIF, QR y VERI*FACTU — línea separada y futuro gate

- Mantener fuera del MVP la remisión AEAT y la activación de VERI*FACTU.
- La reforma RDL 43/2026 modifica el calendario del RD 1007/2023; la AEAT publica que los usuarios deben adaptar sus SIF antes del 06-10-2028. Registrar la norma, fecha de consulta y revisar cambios posteriores. No reutilizar el calendario anterior 2027 como vigente.
- No confundir QR con remisión a AEAT; QR, modalidad VERI*FACTU y NO VERI*FACTU tienen obligaciones distintas.
- Antes de elegir software emisor: solicitar declaración responsable del productor, versión, modalidad, ámbito, exclusiones y pruebas; identificar quién genera factura/registro/QR. Wix/TPV no se presume SIF conforme solo por emitir tickets.
- No codificar algoritmo hash, firma, XML, QR ni encadenamiento a partir de ejemplos antiguos. Usar especificación técnica AEAT vigente y suites oficiales.
- No cambiar `src/backend/aeat*.js`, servicios de validación o colecciones fiscales sin gate y revisión separada.

## 8. Plan de ejecución por lotes y criterios PASS

| Lote | Prioridad | Trabajo | PASS verificable | Dependencia/bloqueo |
|---|---|---|---|---|
| L0 Gobierno | P0 | Obtener 036/037, domicilio fiscal, IAE, IRPF/IVA/SII, facturación y convenio | Perfil legal firmado por gestoría | Documentos del titular/gestoría. |
| L1 Baseline | P0 | Releer schemas, versiones, datos y productores Wix; validar 45/1.230 contra tenant actual | Inventario con timestamp, revisión y hashes | Acceso Wix read-only. |
| L2 Contratos CMS | P0 | Asegurar cada transacción completa en colección fuente y documento original | Tests contrato y read-back Wix con datos PRUEBA | No usar Wix App LIVE hasta gates de Preview. |
| L3 Mapping fiscal | P0/P1 | Completar registro 1.230 campos; aprobar solo columnas aplicables | Cero campos legales sin estado; 100% de columnas obligatorias mapeadas y testadas | Régimen confirmado, plantillas AEAT oficiales. |
| L4 SharePoint | P1 | Verificar biblioteca/rutas/ACL/retención y metadatos; QA de transporte solo en 08/05 de la biblioteca canónica, reversible | read-back de archivos y permisos; reset de QA probado | No crear sitios/bibliotecas QA paralelos ni escribir en raíces fiscales durante pruebas. |
| L5 Transporte | P1 | Primero retirar dispatcher/outbox/cron RAW heredado (call sites, jobs.config, crons.js, módulos/tests sin consumidores); después implementar writer Wix/Graph único y barrido incremental; PA-01…04 solo observación/alertas/conciliación | Grafo legacy sin consumidores; test de latencia, paginación, idempotencia, read-back y conciliación | Graph app identity/permisos por endpoint confirmados; PR separada y CI del SHA exacto. |
| L6 TPV | P0 | Venta PRUEBA, pagos mixtos, ticket original, devolución; validar payload compuesto y documento realmente emitido | Expediente y libros cuadran con Wix/PSP/caja; no duplica pedidos | Entorno aislado; siete automatizaciones Wix preinstaladas ACTIVE según STATE-NOW, contención y efectos verificados antes de cualquier write de QA. |
| L7 Caja/Z | P0 | Ventana [D-1 23:30,D 23:30) Europe/Madrid; job guardado UTC 21:30/22:30; recuento físico; cierre único Wix; read-back | Periodos sin huecos; DST probado; discrepancias bloquean; Z coincide | Job solo prepara/alerta; cierre requiere recuento autorizado, segundo recuento y motivo si difiere. |
| L8 Fiscal/contable | P0 | Libros IRPF/IVA y PGC solo aplicable | Gestoría revisa y aprueba conciliación | Régimen y origen factura recibida. |
| L9 Laboral | P1 | Inicio/fin, pausas, correcciones, exportación y ACL | Registros completos y acceso legal | Convenio, política y base jurídica. |
| L10 Inventario | P2 | Encontrar fuente de movimientos; mapear catálogo y costes | Kardex conciliado con entradas/salidas y valoración | Fuente de movimientos no identificada. |
| L11 SIF futuro | P0 antes de deadline | Verificar productor/SIF, modo, QR y conformidad | Declaración responsable y suite oficial | No activar antes de aprobación. |
| L12 Release | P0 | Offline→CI→Preview→Runtime→tenant→E2E→publicación | Evidencia por capa, SHA exacto y aceptación | RELEASE NO-GO hasta completar gates. |

### 8.1 Criterios transversales de aceptación

1. **Completitud:** cada evento Wix aplicable se clasifica como exportado, no aplicable con motivo, rechazado con causa o pendiente con owner/ETA.
2. **Integridad:** source ID y payload hash coinciden; documento original se lee byte a byte.
3. **Idempotencia:** 2+ ejecuciones del mismo evento producen un solo expediente/fila.
4. **Recuperación:** timeout tras escritura no duplica; caída SharePoint no pierde evento Wix; checkpoint reanuda sin huecos.
5. **Concurrencia:** un solo writer por workbook; colisiones y locks visibles.
6. **Exactitud económica:** importes, moneda, base, cuota, total y pagos concilian sin tolerancias implícitas.
7. **Privacidad:** no hay campos PII no justificados ni mezcla de laboral/fiscal.
8. **Auditoría:** versión de mapping/plantilla, Flow Run ID, actor, fecha y hashes disponibles.
9. **No regresión:** Wix sigue siendo la autoridad; PA/SharePoint no modifican transacciones.
10. **Aceptación legal:** gestoría confirma régimen y uso de libros; propietaria aprueba release.

## 9. Pruebas que deben construirse antes de activar

### 9.1 Contrato de datos
- Cada colección/fila del registro campo a campo debe tener test de campo presente/ausente/null/cero/cadena vacía.
- Tipos Wix TEXT/NUMBER/BOOLEAN/DATETIME/DATE/OBJECT/ARRAY y referencias; preservar estructura y tipos.
- Cambios de schema/revision bloquean mapping desconocido y generan alerta.
- Campos desconocidos nunca se descartan silenciosamente; detener exportación de esa versión o preservar JSON íntegro conforme al contrato.

### 9.2 Transporte
- Paginación completa y cursores.
- Evento duplicado, evento retrasado y evento fuera de orden.
- Timeout antes y después de escribir SharePoint.
- 429/5xx, retry-after, backoff y throttling.
- Permiso 403, token expirado y conexión deshabilitada.
- Archivo bloqueado, Excel >25 MB, límite de conector y colisión de nombre.
- Reinicio de flujo y recuperación de checkpoint.
- Reconciliación de origen/destino y detección de borrado/modificación manual.

### 9.3 TPV/caja

**Cierre diario 23:30 Europe/Madrid:** el periodo de negocio es [D-1 23:30:00, D 23:30:00), inicio inclusivo y fin exclusivo. Persistir timestamps UTC y zone IANA; calcular el día local con Europe/Madrid para DST, nunca sumar 24h fijas. El job de Wix Scheduler usa UTC, requiere publicar y no admite frecuencia inferior a una hora. Si se implementa en Wix, definir dos ejecuciones diarias a 21:30 UTC y 22:30 UTC; ambas invocan el mismo guard que comprueba la hora local y solo la que coincide con 23:30 local prepara el cierre. La segunda ejecución que no coincide no hace nada. Esta propuesta requiere validar jobs.config en runtime y test de DST; no se ha implementado ni programado.

A las 23:30 se congela la ventana y se calculan pendientes/conciliación; se alerta al operador para recuento físico. **No se ejecuta Z sin recuento real autorizado.** El usuario autorizado aporta `sessionId`, `idempotencyKey`, `countAttempt`, importes contados por medio y `cashWithdrawn` al único método Wix `tpvCierres.web.js`. Si el primer recuento difiere, exigir segundo recuento; si también difiere, motivo obligatorio. Si faltan ventas/pagos/devoluciones conciliados o recuento, estado `CIERRE_PENDIENTE`, sin fingir cierre. `HistoricoCierresZ` queda de solo lectura y solo se exporta tras read-back del Z persistido.

- Venta en efectivo, tarjeta externa, Bizum y pagos mixtos secuenciales.
- Rechazo/pendiente/captura externa sin repetir cargos.
- Devolución parcial/total y documento rectificativo cuando corresponda.
- Caja inicial de referencia 300 EUR, movimientos y segundo recuento.
- X no cierra; Z solo mediante `tpvCierres.web.js`.
- Venta en los límites exactos 23:30; DST primavera/otoño; operación tardía y reapertura controlada. Validar las dos ejecuciones UTC propuestas (21:30/22:30), el guard local y la idempotencia; el job nunca sustituye el recuento físico.
- Conciliación de ventas/pagos/movimientos/caja/documentos.

### 9.4 Laboral y privacidad
- Fichaje inicio/fin, pausa, jornada cruzando medianoche, corrección con motivo y actor.
- Acceso de staff a su información, propietario y gestoría según necesidad.
- Prueba de que perfiles Members/Forms y datos sensibles no llegan a Excel fiscal.
- Retención por categoría y borrado/bloqueo cuando corresponda, preservando obligaciones legales.

## 10. Runbook de operación y recuperación

### 10.1 Estados normalizados
`DISCOVERED → VALIDATED → EXPORTED → READ_BACK_VERIFIED → RECONCILED`

Estados alternativos: `REJECTED_SOURCE`, `BLOCKED_MAPPING`, `RETRY_WAIT`, `QUARANTINED`, `READ_BACK_MISMATCH`, `RECONCILIATION_MISMATCH`. No usar COMPLETE si falta read-back.

### 10.2 Procedimiento ante fallo
1. No modificar la transacción Wix.
2. Guardar traceId, source ID, Flow Run ID, código de error y timestamp, minimizando PII.
3. Buscar por clave idempotente en destino.
4. Si existe y hash coincide, marcar entregado tras read-back; si existe y difiere, cuarentena.
5. Si no existe y el error es transitorio, reintentar con backoff.
6. Si es 400/403/esquema/mapping, no reintentar automáticamente; corregir permisos/contrato mediante cambio aprobado.
7. Ejecutar reconciliación antes de cerrar periodo.
8. Mantener alerta hasta que la diferencia quede resuelta y documentada.

### 10.3 Recuperación histórica
- Definir fecha de corte y dominios; paginar desde Wix por fecha/ID.
- Exportar documentos originales disponibles; registrar explícitamente los que no existen.
- No inventar facturas, pagos, cierres o fichajes retrospectivos.
- Conciliar por fuente, no solo por recuento de filas.
- No reabrir ni sobrescribir periodos cerrados; correcciones mediante artefactos nuevos enlazados.

## 11. Riesgos y controles

| Riesgo | Nivel | Control preventivo/detectivo |
|---|---|---|
| Doble autoridad Wix/SharePoint | Crítico | Wix-first, SharePoint read-only respecto al negocio, no PA→Wix. |
| Campo fiscal inventado | Crítico | Registro campo a campo, legalBasisRef y aprobación. |
| Factura/ticket no original | Crítico | Documento fuente del emisor, hash y bloqueo si falta. |
| Duplicado Stores/eCommerce | Alto | Canonical order source y clave de negocio común. |
| Excel corrupto/lock | Alto | Single writer, partición, JSON original, backup/versionado y read-back. |
| Caída/timeout PA | Alto | Idempotencia, checkpoint, reintento seguro y conciliación. |
| Exposición de datos laborales/PII | Crítico | Biblioteca/ACL segregada, minimización y pruebas negativas. |
| Z incorrecto por corte horario | Crítico | TZ Europe/Madrid, límites [start,end), DST, recuento y única lógica Wix. |
| PGC inferido | Alto | No crear debe/haber ni cuentas hasta aprobación de gestoría. |
| SIF/VERI*FACTU obsoleto | Crítico | Registro de norma vigente, productor/declaración responsable y revisión pre-release. |
| CMS schema drift | Alto | Revisión/versionado de schema, tests de contrato y fail-closed. |

## 12. Decisiones y bloqueos que requieren evidencia, no intuición

1. Certificado/datos censales 036/037, epígrafe IAE, modalidad IRPF, IVA, SII y domicilio fiscal.
2. Productor real del ticket/factura y software que debe asumir SIF.
3. Fuente de facturas recibidas y almacenamiento del documento original.
4. Fuente autoritativa de inventario por movimientos.
5. Si procede contabilidad mercantil/PGC y catálogo de cuentas aprobado.
6. Convenio colectivo aplicable y política laboral.
7. Licencia y conectores Standard para observación/alertas PA; permisos y app identity Graph para el writer Wix.
8. Identidad escritora de SharePoint y permisos efectivos en cada raíz.
9. Aprobación de gestoría de plantillas AEAT del ejercicio y mapping.
10. Gate de Preview: Wix Apps pueden persistir en LIVE aun cuando CMS propio use Sandbox; las pruebas que escriban Wix Apps no se ejecutan hasta contención y aceptación de riesgo.

## 13. Normativa y documentación oficial consultada

Corte normativo 22-12-2026. Revalidar antes de cada release; la guía no reemplaza asesoramiento fiscal/laboral.

### Fiscal y facturación
- [AEAT — obligaciones contables/registrales IRPF estimación directa](https://sede.agenciatributaria.gob.es/Sede/irpf/empresarios-individuales-profesionales/obligaciones-contables-registrales/actividades-empresariales-no-mercantiles-estimacion-normal.html): libros ventas/ingresos, compras/gastos y bienes inversión para actividades empresariales en estimación directa simplificada y no mercantiles en normal.
- [AEAT — actividades en estimación objetiva (módulos)](https://sede.agenciatributaria.gob.es/Sede/irpf/empresarios-individuales-profesionales/obligaciones-contables-registrales/actividades-empresariales-estimacion-objetiva.html): obligaciones específicas y conservación de facturas/justificantes.
- [AEAT — actividades profesionales en estimación directa](https://sede.agenciatributaria.gob.es/Sede/irpf/empresarios-individuales-profesionales/obligaciones-contables-registrales/actividades-profesionales-estimacion-directa.html): libros y provisiones/suplidos cuando aplique.
- [AEAT — libro IVA facturas expedidas](https://sede.agenciatributaria.gob.es/Sede/iva/facturacion-registro/libros-registro-iva/libro-registro-facturas-expedidas.html).
- [AEAT — libro IVA facturas recibidas](https://sede.agenciatributaria.gob.es/Sede/iva/facturacion-registro/libros-registro-iva/libro-registro-facturas-recibidas.html).
- [AEAT — libro IVA bienes de inversión](https://sede.agenciatributaria.gob.es/Sede/iva/facturacion-registro/libros-registro-iva/libro-registro-bienes-inversion.html).
- [BOE — RD 1619/2012 obligaciones de facturación](https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696): arts. 6–7 contenido, 14 duplicados y 15 rectificativas.
- [BOE — Ley 37/1992 IVA, art. 164](https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740): obligaciones de facturación, registros y declaraciones.
- [AEAT — formato electrónico de libros IVA/IRPF V.18.02.2026](https://sede.agenciatributaria.gob.es/static_files/Sede/Tema/IVA/Fact_registro/Libros_registro/Formato_Electronico_Comun_Libros_Registro_IVA_IRPF.pdf)
- [AEAT — obligaciones formales IRPF y diseños XLSX actualizados 01-01-2026](https://sede.agenciatributaria.gob.es/Sede/irpf/Obligaciones.html)
- [AEAT — ampliación de plazo de adaptación SIF](https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/nota-informativa-ampliacion-plazo-adaptacion-facturacion.html) y [BOE — RDL 43/2026](https://www.boe.es/eli/es/rdl/2026/11/24/43): plazo usuario informado por AEAT antes del 06-10-2028; revalidar el calendario y ámbito aplicable.
- [BOE — RD 1007/2023](https://www.boe.es/buscar/act.php?id=BOE-A-2023-24840) y [Orden HAC/1177/2024](https://www.boe.es/buscar/doc.php?id=BOE-A-2024-22138): requisitos SIF y especificaciones técnicas.

### Laboral y protección de datos
- [BOE — Estatuto de los Trabajadores, art. 34.9](https://www.boe.es/buscar/act.php?id=BOE-A-2015-11430): inicio/fin diario, conservación cuatro años y disponibilidad.
- [EUR-Lex — Reglamento (UE) 2016/679](https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX:32016R0679): principios, bases, encargados y seguridad.
- [BOE — Ley 31/1995 PRL](https://www.boe.es/buscar/act.php?id=BOE-A-1995-24292): documentación preventiva separada.

### Wix y Microsoft
- [Wix — Data API](https://dev.wix.com/docs/develop-websites-sdk/code-your-site/work-with-data/data-api/about-the-data-api): lectura/escritura, permisos y consistencia eventual.
- [Wix — cursor paging](https://dev.wix.com/docs/api-reference/business-solutions/cms/data-items/query-data-items): usar cursor para continuar una consulta estable.
- [Wix — consistentRead](https://dev.wix.com/docs/api-reference/business-solutions/cms/eventual-consistency): leer desde la base primaria para read-after-write cuando el contrato lo exige.
- [Wix — backend events](https://dev.wix.com/docs/develop-websites-sdk/code-your-site/build-a-custom-backend/backend-events/about-backend-events): eventos del sitio se ejecutan en backend; los Velo handlers solo se activan en sitio publicado, no en Preview.
- [Wix — eventos y webhooks](https://dev.wix.com/docs/overview/backend-services/events): eventos nativos y webhooks externos firmados.
- [Wix — Web Modules](https://dev.wix.com/docs/develop-websites-sdk/code-your-site/build-a-custom-backend/web-modules/about-web-modules): funciones backend expuestas mediante web methods y permisos restrictivos.
- [Wix — backend](https://dev.wix.com/docs/develop-websites-sdk/code-your-site/build-a-custom-backend/about-the-site-backend): backend para operaciones seguras, eventos y tareas.
- [Microsoft — Excel Online (Business)](https://learn.microsoft.com/en-us/connectors/excelonlinebusiness/): límite 25 MB, locks y no soporte de escritura concurrente multi-cliente.
- [Microsoft — Graph workbook createSession](https://learn.microsoft.com/en-us/graph/api/workbook-createsession?view=graph-rest-1.0): aplicación no soportada; solo delegated work/school Files.ReadWrite en la tabla de permisos.
- [Microsoft — límites de Power Automate](https://learn.microsoft.com/en-us/power-automate/limits-and-config): concurrencia, bucles y límites de ejecución.
- [Microsoft — SharePoint connector](https://learn.microsoft.com/en-us/connectors/sharepointonline/): triggers/acciones y limitaciones de conector.

### Nota de precisión
La documentación Wix del SDK señala consistencia eventual y que las operaciones de datos y permisos deben diseñarse con esa semántica; no asumir read-after-write desde una réplica eventual. Wix Editor clásico + Velo sigue siendo la plataforma objetivo: usar SDK V2 donde esté soportado y conservar Velo solo para las capacidades no migradas (p. ej., hooks/eventos indicados por Wix). No introducir Studio ni APIs legacy por comodidad.

## 14. Definition of Done

El proyecto solo podrá declarar el frente Wix→SharePoint listo cuando:
- perfil fiscal y laboral aplicable esté confirmado por fuente documental/asesoría;
- cada campo exigible tenga mapping exacto o exclusión justificada;
- cada fuente tenga productor y owner definidos;
- persistencia Wix y documento original estén demostrados;
- PA tenga identidad/licencia/conectores verificados;
- entrega idempotente, paginación, retry, read-back y conciliación pasen;
- Excel respete single writer y plantillas oficiales vigentes;
- TPV, caja, Z y jornada superen pruebas de dominio;
- permisos y privacidad se verifiquen en tenant;
- Runtime/E2E se ejecuten en entorno autorizado;
- CI pase en SHA exacto;
- propietaria y gestoría acepten el resultado;
- autorización de release se otorgue expresamente.

Hasta entonces: **DISEÑO APROBABLE / IMPLEMENTACIÓN NO ACREDITADA / RELEASE NO-GO**.
