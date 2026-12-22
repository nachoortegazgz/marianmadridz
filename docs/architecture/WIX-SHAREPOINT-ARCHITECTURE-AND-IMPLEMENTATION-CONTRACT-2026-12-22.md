# Arquitectura vinculante e implementación Wix → SharePoint — Marian Madrid

**Versión:** 1.0 · **Corte:** 22-12-2026 · **Estado:** diseño rector; implementación y aceptación pendientes.  
**Titular:** MARIAN MADRID · persona física · establecimiento en Zaragoza capital, Aragón, territorio común.  
**SSOT:** Wix (Wix Apps y CMS según dominio) · **destino:** sitio /sites/MarianMadridCumplimiento, biblioteca MarianMadrid_RegistroFiscal.  
**Plataforma:** Wix Editor clásico + Velo + JavaScript SDK V2 · Microsoft 365 Business Standard como baseline a verificar en tenant.

> Este contrato resuelve contradicciones entre diseños históricos. Prevalece sobre cualquier documento anterior que asigne a Power Automate la extracción/escritura de los registros originales, que proponga un segundo ledger RAW/outbox de negocio o que autorice un writer alternativo. No certifica cumplimiento ni declara configurado ningún flujo.

## 1. Decisión arquitectónica única

**Wix-first, persistencia primaria en Wix y exportación documental asíncrona mediante el writer Wix/Graph.**

| Componente | Responsabilidad exclusiva | No puede hacer |
|---|---|---|
| Wix Apps / Wix CMS | Registrar hechos de negocio en el dominio que los gobierna; conservar valores, IDs, estados, importes, fechas y referencias originales. | Delegar la confirmación de una venta/pago/reserva a SharePoint. |
| Backend Wix | Validar, autorizar, preparar snapshot de exportación y coordinar reintentos después de persistir el hecho fuente. | Duplicar el ledger económico en una colección paralela o cambiar la semántica del registro fuente. |
| Writer Wix/Graph | Único writer operativo de documentos y libros en la biblioteca canónica. Usa Microsoft Graph v1.0, identidad de aplicación de mínimo privilegio, rutas allowlisted, idempotencia, hash, read-back y trazabilidad. | Escribir en Wix por instrucción de SharePoint/Power Automate; operar con permisos globales innecesarios. |
| SharePoint | Custodia documental externa, control de acceso, versionado, metadatos, evidencias, copias estructuradas y libros derivados. | Ser autoridad transaccional, corregir importes o reconstruir eventos ausentes. |
| Power Automate | Alertas, observación de cambios, conciliación de metadatos/evidencias ya exportadas y resumen de salud. Conector SharePoint Standard cuando esté disponible. | Crear/actualizar/mover/eliminar documentos fuente, escribir transacciones, escribir de vuelta en Wix, recalcular impuestos/saldos/cierres o ejecutar reintentos del writer. |
| Excel | Libro de trabajo/consulta derivado y reconstruible desde fuentes Wix exportadas; tablas con claves de origen y mapping versionado. | Base transaccional, generador de facturas, sistema SIF, sustituto de Wix o fuente de correcciones. |
| Gestoría / titular | Confirmar régimen fiscal, criterios contables, laborales, formatos y aceptación de libros. | Convertir hipótesis del agente en hechos censales. |

**Por qué:** la operación Wix debe seguir siendo válida aunque Microsoft 365 esté caído. Separar el transporte evita dobles autoridades, carreras entre flujos y pérdida de integridad. El writer centralizado hace posible aplicar una sola política de permisos, idempotencia, versionado y read-back. Power Automate estándar aporta automatización de observación y avisos sin depender de conectores HTTP/Premium no confirmados.

## 2. Estado actual y límites de evidencia

- Biblioteca física identificada: ocho raíces canónicas: 01_Facturacion_Emitida, 02_Facturacion_Recibida_Proveedores, 03_Cierres_Z_Diarios, 04_Libros_Registro_AEAT, 05_Paquetes_Gestoria_Trimestral, 06_Inventario_y_Stock, 07_Laboral_RD8_2019, 08_Auditoria_y_Trazabilidad.
- El inventario Wix documentado recoge 45 colecciones y 1.230 campos (756 NATIVE y 474 WIX_APP). No equivale a aprobación de exportación campo a campo.
- La matriz existente informa 0 columnas legales Excel aprobadas y 0 campos WIX_APP aprobados para exportación. Ningún destino fiscal se debe inventar.
- El inventario histórico describe RawSourceOutbox con cero elementos en el corte inspeccionado. No es el registro original ni debe reinstaurarse como segundo ledger. Su eliminación funcional/física exige un lote de limpieza separado, grafo de consumidores, tests y autorización aplicable.
- El código de main conserva deuda RAW/outbox que debe retirarse antes de habilitar el writer nuevo: `rawSourceDispatch` sigue importado en `events.js`, `bookingSaga.js`, `tpvVentas.web.js`, `tpvCierres.web.js` y `horario.web.js`; `rawSourceWriter.js` fuerza `environment=synthetic-qa` y pasa adaptadores vacíos al core; el core exige reserva Outbox/recibo. `crons.js` contiene `recoverRawSourceOutboxJob` con adaptador Outbox y `jobs.config` declara su ejecución cada dos horas. La ruta por defecto de productores devuelve `NOT_QUEUED` sin adaptador; la existencia del job no demuestra ejecución ni entrega. La lectura de los archivos de código se hizo mediante ref `main`, cuyos blobs coinciden con la lectura directa del commit `767b736e43161a931ddb619535dbdb2c8bcd4080`. La API GitHub `refs/heads/main` y la base de PR #1512 también devuelven `767b736e...`; sin embargo, el contenido de `docs/STATE-NOW.md` afirma que main llegó a `e61125eb...` tras PR #1506. Existe una contradicción de SSOT entre ref y documento; resolverla antes de actualizar la cabecera STATE-NOW o retarget/merge. No afirmar e611 como HEAD actual.
- Antes del writer Wix/Graph objetivo debe existir una PR de retirada: eliminar call sites/imports RAW de productores, cron y job config, módulos Outbox/recovery/routing/writer específicos que queden sin consumidores, tests y referencias; preservar `sharePointGraph.js` y funciones C3 no relacionadas; comprobar tests y no dejar un writer doble. La eliminación física de la colección CMS requiere read-back y gate separado. No reactivar el cron heredado.
- STATE-NOW de main en el corte 2026-12-22 informa siete automatizaciones preinstaladas Wix en estado ACTIVE; sus efectos/acciones externas y contención no están demostrados en esta auditoría. Antes de cualquier QA write en Wix Apps o publicación de nuevos jobs, inventariar cada automatización, trigger, acción, destinatario y conexión; no activarlas ni modificarlas como parte de esta PR.
- No se ha demostrado una exportación completa Wix→Graph→SharePoint→lectura posterior→conciliación. Release sigue NO-GO. No hay permiso para activar escritores, jobs, notificaciones ni producción fiscal por el hecho de documentar este diseño.

## 3. Estructura física objetivo de la biblioteca

No crear otra biblioteca ni sitio QA. Usar la biblioteca existente y sus ocho raíces. Las pruebas controladas de transporte usan únicamente la subcarpeta QA reversible de 08, no los destinos productivos de cada dominio. Crear subcarpetas mediante el writer solo cuando la política de aprovisionamiento esté aprobada; de lo contrario, carpeta ausente = fallo explícito y alerta, nunca escritura en ruta alternativa.

~~~text
MarianMadrid_RegistroFiscal/
├── 01_Facturacion_Emitida/AAAA/MM/
│   ├── Facturas/AAAA-MM-DD_SERIE_NUMERO_IDFUENTE/
│   │   ├── factura-original.* (bytes exactos en sintaxis de plataforma: UBL/Facturae/EDIFACT/Peppol BIS según proceda)
│   │   ├── copia-fiel-ubl.xml (si plataforma privada y remisión pública B2B aplicable; conservar acuse aparte)
│   │   ├── factura-representacion.pdf (solo si el emisor la genera; no sustituye el original estructurado)
│   │   ├── source-record.json
│   │   └── manifest.json
│   └── Tickets_TPV_Individuales/AAAA-MM-DD_SERIE_NUMERO_IDVENTA/
│       ├── ticket-original.pdf (solo si Wix emite ese artefacto)
│       ├── transaction-source.json
│       ├── payments.json
│       ├── adjustments-refunds.json (si aplica)
│       └── manifest.json
├── 02_Facturacion_Recibida_Proveedores/AAAA/MM/ID_DOCUMENTO/
│   ├── documento-original.* (PDF/XML/UBL según original recibido)
│   ├── source-metadata.json
│   └── manifest.json
├── 03_Cierres_Z_Diarios/AAAA/MM/AAAA-MM-DD_CAJA_SESION/
│   ├── cierre-z-original.json
│   ├── cierre-z.pdf|csv (solo formato realmente emitido)
│   ├── arqueo-y-recuentos.json
│   ├── conciliacion.json
│   └── manifest.json
├── 04_Libros_Registro_AEAT/AAAA/
│   ├── libros-oficiales/IVA_AAAA.xlsx (EXPEDIDAS, RECIBIDAS, BIENES-INVERSIÓN si procede)
│   ├── libros-oficiales/IRPF_AAAA.xlsx (INGRESOS, GASTOS, BIENES-INVERSIÓN si procede)
│   ├── libros-oficiales/UNIFICADO_AAAA.xlsx (opcional, si asesoría valida formato conjunto)
│   ├── exportaciones-aeat/<nombre-normalizado-por-AEAT>.xlsx (acceso restringido; NIF solo cuando lo exija nombre oficial)
│   └── mapping/field-map-vN.json
├── 05_Paquetes_Gestoria_Trimestral/AAAA/Tn/
│   ├── manifest-paquete.json
│   └── resumen-conciliacion.pdf|csv
├── 06_Inventario_y_Stock/AAAA/MM/
│   ├── catalogo-snapshot.json
│   ├── movimientos-stock.jsonl|csv
│   └── manifest.json
├── 07_Laboral_RD8_2019/AAAA/MM/ID_INTERNO_STAFF/
│   ├── registro-jornada.csv|xlsx
│   ├── ajustes-auditados.json
│   └── manifest.json
└── 08_Auditoria_y_Trazabilidad/
    ├── 01_Contratos_y_Mappings/
    ├── 02_Manifiestos_y_Recibos/
    ├── 03_Conciliaciones/
    ├── 04_Incidencias_y_Alertas/
    └── 05_Evidencias_de_Pruebas_QA/
~~~

Es modelo objetivo, no afirmación de que todas esas subcarpetas/archivos existan hoy. Los nombres físicos finales se contrastarán con inventario Graph antes del primer write. No volver a usar árboles _QA_SINTETICO, bibliotecas Documents alternativas ni rutas RAW históricas como autoridad. La carpeta física heredada 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw, observada en el inventario 2026-12-21, se conserva como legado sin nuevas escrituras ni reclasificación hasta inventariar contenido y aprobar migración. No confundirla con la estructura objetivo nueva.

### 3.1 Convención de nombres e identidad

- Fecha de carpeta = fecha de ocurrencia del dominio en Europe/Madrid; almacenar también timestamp UTC. No usar fecha de creación de SharePoint para decidir ejercicio/mes.
- Identidad determinista: sourceSystem-sourceCollection-sourceRecordId-documentKind-schemaVersion. No incluir NIF, nombre, email ni teléfono en rutas.
- No reutilizar nombres para contenido distinto. Crear nueva versión/artefacto vinculado si cambia el registro fuente o la corrección.
- manifest.json como último artefacto del paquete, solo después de comprobar todos los objetos esperados. Contiene hashes SHA-256, tamaño, MIME, origen, versión de mapping, IDs Graph y resultado read-back.
- Si falta documento original, no fabricar PDF. Registrar SOURCE_ARTIFACT_NOT_AVAILABLE y conservar solo el registro JSON autorizado.

## 4. Contrato de datos y formatos

| Archivo | Formato | Finalidad |
|---|---|---|
| source-record.json | JSON UTF-8, schema versionado | Snapshot tipado del registro Wix; identidad fuente, timestamps y campos autorizados. No aplanar ni perder relaciones/arrays. |
| document-original.* | PDF/XML/UBL/imagen original | Copia binaria del artefacto realmente emitido/recibido. En factura B2B estructurada conservar el UBL/XML original y no sustituirlo por PDF visual. No reconstruirlo ni sustituirlo. |
| payments.json | JSON UTF-8 | Pagos secuenciales/mixtos, medio, importe, estado y referencias tokenizadas. Nunca PAN/CVV, secretos ni credenciales. |
| adjustments-refunds.json | JSON UTF-8 | Anulaciones/devoluciones y vínculo al origen; conservar el original sin sobrescritura. |
| manifest.json | JSON UTF-8 | Integridad, procedencia, versión de schema/map, hash, IDs y read-back. |
| Libros por dominio | XLSX oficial y/o CSV UTF-8 | Proyección de campos aprobados. Para importación AEAT usar XLSX, hojas/nombres y campos exactamente según diseño vigente; tamaño máximo 4 MB en Pre303/Renta WEB consultados; incluir asientos desde 1 de enero hasta fin del periodo, sin fraccionar el libro por trimestre. CSV/JSON son snapshots internos, no sustituyen XLSX oficial. |

JSON preserva tipos: string, number decimal según contrato, boolean, null, arrays y objetos. Fechas ISO 8601 con offset y UTC explícito; importes como decimal según contrato, no coma flotante binaria si la lógica de negocio exige precisión monetaria. Los campos opcionales ausentes se distinguen de null; no rellenar datos reales desconocidos con ceros o cadenas inventadas.

### 4.1 Columnas mínimas de trazabilidad

sourceSystem, sourceCollection, sourceRecordId, sourceRevision (si existe), businessKey, occurredAt, occurredAtZone, exportedAtUtc, schemaVersion, mappingVersion, documentKind, sourceStatus, sourceHash, sharePointItemId, exportStatus.

No son columnas fiscales por sí mismas. Las columnas legales se añaden solo cuando el régimen/actividad y el libro aplicable estén confirmados y el mapping haya sido aprobado.

### 4.2 Requisitos de XLSX AEAT (no confundir con Excel Online/Graph)

- La especificación AEAT consultada es “Formatos de los Libros Registro de IVA e IRPF”, versión 18.02.2026, especificaciones 2025–2026. Volver a descargar/contrastar el XLSX de diseños normalizados antes de cada release.
- Para IVA, un único fichero con hojas EXPEDIDAS, RECIBIDAS y BIENES-INVERSIÓN cuando proceda. Para IRPF, un único fichero con INGRESOS, GASTOS y BIENES-INVERSIÓN cuando proceda. Se admite libro unificado con hojas EXPEDIDAS_INGRESOS y RECIBIDAS_GASTOS, más BIENES-INVERSIÓN si aplica.
- La importación Pre303/Renta WEB consultada exige XLSX de hasta 4 MB y libros acumulados desde el primer día del ejercicio hasta fin del trimestre; no dividir los libros oficiales en paquetes trimestrales. El paquete trimestral de gestoría puede llevar resumen, pero no sustituye ni fragmenta el libro acumulado.
- El nombre de archivo de importación concatena ejercicio, NIF, tipo de libro (C/D/T) y nombre/razón social en el orden de AEAT. No inventar delimitadores: seguir la especificación vigente. NIF solo en carpeta restringida y artefacto de exportación; nunca en ruta pública, logs ni manifest no restringido.
- Los XLSX oficiales deben generarse desde plantilla/diseño AEAT vigente y validarse con servicio de validación AEAT cuando proceda. No asumir que una hoja interna o CSV cumple la importación.

### 4.2 Fixture JSON válido QA

~~~json
{
  "environment": "QA",
  "concept": "QA-VENTA-TPV-PLACEHOLDER",
  "reference": "QA-TPV-00000001",
  "sourceSystem": "WIX",
  "sourceCollection": "TransaccionesTPV",
  "sourceRecordId": "00000000-0000-4000-8000-000000000001",
  "occurredAt": "2026-01-15T10:00:00+01:00",
  "occurredAtUtc": "2026-01-15T09:00:00Z",
  "currency": "EUR",
  "total": 0.00,
  "lines": [],
  "payments": [],
  "qa": true,
  "exportEligible": false
}
~~~

El fixture es JSON válido y tipado. QA/concept/reference identifican su naturaleza; UUID es sintácticamente válido; importe cero es un valor de prueba, no una venta. Para campos requeridos de NIF/IBAN/tarjeta usar null si el schema lo permite; si el test exige string, usar QA-NOT-A-REAL-TAX-ID únicamente en fixture no fiscal y marcar qa=true. No usar NIF/IBAN de apariencia real ni números de tarjeta. El validador de producción debe rechazar environment=QA, qa=true, prefijo QA- y exportEligible=false. No insertar fixtures en CMS LIVE ni en libros fiscales reales. Cuando se autorice una prueba de transporte en SharePoint, los artefactos se guardan bajo 08_Auditoria_y_Trazabilidad/05_Evidencias_de_Pruebas_QA/AAAA/MM/QA-<runId>, con manifest, correlationId, exportEligible=false y cleanup/reset idempotente; no se crea otra biblioteca/sitio QA ni se mezcla con datos de negocio.

## 5. Matriz Wix → SharePoint por dominio

| Dominio | Fuente autoritativa Wix | Destino | Reglas |
|---|---|---|---|
| Reservas | Wix Bookings V2 + proyecciones propias solo para fase auxiliar | 08 Auditoría; expediente de reservas solo si existe finalidad/obligación | IDs, servicio/recurso, inicio/fin, estado, pagos mínimos. No crear/mover/cancelar reservas desde SharePoint. F2 auxiliar no comercializable. |
| Pedidos | Wix Stores/eCommerce API, una sola fuente canónica por pedido | 08 Auditoría; referencia a factura emitida en 01 | Pedido, líneas, cantidades, precios, moneda, estado y referencias; no duplicar dos APIs del mismo pedido. |
| TPV ventas | TransaccionesTPV y código TPV autoritativo | 01 Tickets TPV individuales; 04 libros derivados | Registro completo autorizado, documento emitido original, líneas, totales, impuestos y estado. No inferir factura desde pedido o movimiento de caja. |
| Pagos | API/colección nativa que confirme pago + movimientos TPV/caja autorizados | 01 expediente de venta / 08 trazabilidad | Medio, importe, estado, referencia tokenizada y conciliación; sin datos de tarjeta sensibles. |
| Caja | MovimientosCaja; CajaActual es snapshot, no ledger | 03 cierres Z; 08 auditoría | Movimientos inmutables, aperturas, entradas/salidas, arqueos y diferencias. No recalcular saldo en PA/Excel. |
| Cierre Z | tpvCierres.web.js y HistoricoCierresZ | 03 Cierres Z Diarios | Único responsable del cierre Z es tpvCierres.web.js. Segundo recuento prevalece. Sin recuento real/pending checks, no declarar Z cerrado. |
| Facturas emitidas | Emisor Wix/servicio de facturación realmente usado | 01 Facturación emitida + libro 04 | Original binario + snapshot; rectificativas enlazadas; no inventar PDF/serie/QR ni convertir ticket en factura. |
| Facturas recibidas | Carga/registro validado por persona autorizada | 02 Facturación recibida + libros 04 | Conservar fichero original; metadata y registro contable separados; proveedor/NIF solo si consta en documento y está permitido. |
| Contabilidad | LibroAsientosContablesDetalle si se confirma como fuente; validar productor | 04 libros y 05 paquete gestoría | No inferir PGC completo ni debe/haber de importes sin asiento aprobado. Diferenciar libros fiscales IRPF/IVA de contabilidad mercantil. |
| Laboral | RegistrosHorariosStaff y eventos/contratos de jornada | 07 Laboral | Inicio y fin concretos, pausas, ajustes, actor y auditoría; mínimo dato personal; control de acceso reforzado y retención legal. |
| Inventario | CMS catálogo + movimientos de stock realmente persistidos | 06 Inventario y stock | Snapshot de catálogo y movimientos, coste/valor solo según política contable aprobada. |
| SIF/AEAT | Módulos AEAT oficiales y proveedor SIF autorizado, si aplica | 04 SIF futuro + 08 evidencias | Fuera del MVP; no alterar algoritmos oficiales, QR, hashes, firma ni remisión. Producción fiscal bloqueada. |

### 5.1 Registro campo-a-campo obligatorio

Para cada campo del inventario JSON mantener: colección, tipo Wix, required/readOnly/systemField, sensibilidad, finalidad, base jurídica, destino raíz/carpeta, libro, hoja, columna, tipo destino, regla de conversión, tratamiento de null/ausencia, versión de mapping, estado de aprobación, test y evidencia.

Estados permitidos: INVENTORIED, CANDIDATE, NEEDS_TAX_REVIEW, NEEDS_PRIVACY_REVIEW, APPROVED, REJECTED, DEPRECATED. No asignar una columna por similitud de nombre. Los campos WIX_APP requieren API/evento oficial del dominio; no volcar colecciones gestionadas por Wix como si fueran CMS propios. Exportación allowlist, nunca dump masivo.

## 6. Flujo de extracción y entrega Wix/Graph

### 6.1 Disparadores y lectura

- Prioridad: evento backend Wix soportado por el dominio, que solo marca la operación como pendiente y ejecuta la entrega asíncrona después de la persistencia.
- Complemento obligatorio: barrido incremental programado con cursor/ventana solapada para recuperar eventos perdidos. Velo Job Scheduler usa UTC, requiere publicar para que cambios surtan efecto y no admite intervalos menores de una hora; diseñar recuperación sin asumir cron con zona Europe/Madrid.
- Si un evento Wix solo funciona en sitio publicado, no declararlo probado en Preview. La publicación y activación requieren autorización expresa y gate de release.
- Si no hay trigger oficial para una colección, usar consulta incremental desde backend Wix con cursor y checkpoint técnico. No añadir un webhook externo inseguro.
- La transacción comercial nunca espera al upload Graph. Error de SharePoint deja estado de exportación pendiente, no revierte la venta.
- Usar API oficial correspondiente al dominio y versión V2 instalada; validar permisos/identidad y schema.
- Para Wix CMS, filtrar por campos fecha/ID indexables, ordenar determinísticamente y paginar con cursor. No confiar en offset mutable para lotes grandes.
- Debido a consistencia eventual, después de write crítico realizar read-after-write consistente cuando esté disponible; manejar retrasos y reconsultas sin duplicar.
- Capturar snapshot inmutable de exportación, guardar provenance de campo y no volver a consultar campos mutables a mitad de paquete.
- No exportar PII no necesaria, tokens, secretos, PAN/CVV ni perfiles completos Members.

### 6.2 Writer Graph

- Microsoft Graph v1.0 únicamente en producción; evitar beta.
- Autenticación app-only con permiso mínimo limitado al sitio/biblioteca cuando el modelo lo permita (por ejemplo Sites.Selected con grant explícito y rol adecuado). No solicitar Sites.ReadWrite.All global si existe alternativa least-privilege. Verificar consentimiento admin, grant real y prueba 403 fuera del sitio.
- Secret/certificado solo en Wix Secrets Manager/almacén aprobado; no en código, repositorio, logs, PA inputs ni SharePoint.
- Resolver site/drive IDs una vez mediante lectura verificada; usar IDs Graph para operaciones posteriores, no depender de nombres ambiguos.
- Crear carpetas con Graph solo cuando el aprovisionamiento esté aprobado. Para artefactos inmutables (originales, snapshots y manifests) usar createUploadSession con `item.@microsoft.graph.conflictBehavior=fail`, incluso si el archivo es pequeño, para que la política create-only esté soportada por el endpoint. El simple `PUT .../content` es upload-or-replace y no documenta conflictBehavior en sus parámetros; no usarlo para crear originales inmutables ni inventar un query parameter. Si aparece 409/nameAlreadyExists, leer el archivo existente y comparar SHA-256: mismo contenido = idempotencia; distinto contenido = conflicto/dead-letter. Nunca renombrar automáticamente ni reemplazar original. El PUT por itemId queda reservado a una operación de reemplazo de artefacto mutable expresamente versionado/aprobado, no a fuentes originales.
- Respetar Retry-After en 429/503, backoff exponencial con jitter y límite de intentos; no repetir operación no idempotente a ciegas.
- Clave idempotente determinista = hash de sourceSystem|sourceCollection|sourceRecordId|documentKind|mappingVersion. Antes de crear, resolver destino y comprobar existencia/hash. Conflicto de mismo key y contenido distinto = incidencia, nunca overwrite silencioso.
- Subir contenido y leer de vuelta metadata/bytes cuando proceda; recalcular SHA-256 en el writer sobre el contenido preparado y comparar con read-back. El manifest se publica al final y solo declara COMPLETE cuando todos los artefactos requeridos existen y coinciden.
- Registrar en RegistroIntegracion solo metadatos técnicos de entrega (source ID, target ID, hash, estado, intentos, timestamps, versión de contrato). No copiar payload de negocio ni convertirlo en segundo ledger. Verificar schema/permisos actuales antes de usarlo.
- No usar RawSourceOutbox como copia de hechos de negocio ni reintroducirlo sin nueva ADR/decisión del propietario.

### 6.3 Excel y libros

- Primero aprobar el mapping legal por régimen y tipo de actividad. Una hoja por libro exigible y ejercicio; tabla estructurada con encabezados estables, tipos, clave fuente, fecha, base/cuota/total según proceda y vínculo al documento original.
- Cada workbook tiene un solo writer lógico, serialización por archivo y operación por lotes; no una escritura concurrente por transacción desde múltiples ejecuciones.
- El proceso Wix/Graph crea una versión derivada por lote/periodo, registra versión de mapping y reconcilia filas por sourceCollection+sourceRecordId. El libro puede reconstruirse desde snapshots originales; correcciones se registran como nuevas filas/versiones vinculadas, nunca borrar silenciosamente una operación.
- **No usar Excel Workbook REST API de Graph con autenticación app-only**: Microsoft documenta `Application: Not supported` para `workbook/createSession` y varias operaciones de libro/hoja. El writer Wix app-only no debe depender de sesiones ni CRUD de workbook. Generar el XLSX completo en backend con una librería npm compatible y auditada (instalada/validada en Wix Editor clásico), o producir CSV UTF-8 como artefacto intermedio; subir el binario terminado mediante `driveItem PUT .../content` o upload session. Verificar compatibilidad de runtime, licencia de paquete, memoria/tamaño, formato AEAT y round-trip antes de aprobar la librería. Alternativa delegada para Graph Excel API requeriría identidad/consentimiento delegado y cambia el modelo de seguridad; no introducirla sin ADR y autorización.
- No almacenar fórmulas fiscales opacas como autoridad; los cálculos legales deben estar definidos/validados por asesoría y pruebas. Excel es salida, no motor fiscal ni SIF.

## 7. Power Automate — flujos auxiliares permitidos

Los nombres siguientes son especificaciones, no prueba de que existan flows. Usar conectores Standard disponibles y verificar licencia, environment, DLP, owner y conexiones. No añadir HTTP/custom connector/Premium sin verificación explícita.

| ID | Nombre | Trigger | Acciones permitidas | Estado inicial |
|---|---|---|---|---|
| PA-01 | MM-SP-Export-Observer | SharePoint file created/modified properties | Validar ruta/metadata, detectar duplicados de observación, alertar; solo lista técnica de observación existente y aprobada | OFF |
| PA-02 | MM-Export-Reconciliation | Recurrence manual/diaria tras validar disponibilidad | Comparar manifest, source IDs, hashes y estado exportado; registrar discrepancias en lista técnica aprobada | OFF |
| PA-03 | MM-Export-Exception-Alert | Item de incidencia o error de PA-01/02 | Enviar alerta interna minimizada, con código y referencia, no payload | OFF |
| PA-04 | MM-External-Layer-Health | Recurrence diaria | Resumen de pendientes, edad, errores y última conciliación; alerta al propietario | OFF |

Reglas:
- No PA trigger para disparar escrituras en Wix ni para cargar documentos.
- No escribir en colecciones Wix, pagos, reservas, caja, facturas, jornada ni AEAT.
- No reintentar uploads: el writer Wix decide backoff, idempotencia y dead-letter.
- No habilitar flujos hasta confirmar definiciones reales, owner, connection references, permisos, DLP, trigger, concurrencia, retries, historial y prueba negativa de que no pueden modificar archivos fuente.
- El conector SharePoint está clasificado Standard en catálogo Microsoft; eso no demuestra que todos los conectores, triggers, licencias o características Copilot del tenant estén habilitados. HTTP/custom connectors pueden ser Premium; no asumir.
- Si el tenant no ofrece triggers/conexiones necesarias, conservar ejecución manual de alertas/conciliación o no desplegar PA. No cambiar la arquitectura SSOT para sortear licencia.

## 8. Normativa y control de cumplimiento

**No existe conformidad global acreditada.** La aplicabilidad exacta depende de alta censal, epígrafe, régimen IRPF/IVA, actividad empresarial/profesional, SII, tipo de documento y convenio laboral.

| Materia | Referencias a verificar | Control de diseño |
|---|---|---|
| Facturación | RD 1619/2012 y modificaciones vigentes | Numeración/series, fechas, datos obligatorios, rectificación vinculada, conservación del original. |
| IRPF | Ley 35/2006 art. 104; RD 439/2007 art. 68; Orden HAC/773/2019 | Libro correcto según estimación directa normal/simplificada, actividad empresarial/profesional o módulos; confirmar con modelo 036/037 y gestoría. |
| IVA | Ley 37/1992; RD 1624/1992; RDL 43/2026; reglas AEAT de libros | Facturas expedidas/recibidas, bases, tipos, cuotas, rectificativas, bienes inversión y plazos de anotación. El régimen anual es voluntario desde 01-01-2027, requiere opción y volumen de operaciones del año anterior ≤85.000 EUR (elevado a año si inicio reciente); excluye, entre otros, régimen simplificado, criterio de caja, grupo de entidades, determinados periodos mensuales y cuenta corriente tributaria. Si se opta, periodo anual y tres pagos a cuenta en abril/julio/octubre; verificar reglas reglamentarias, opción/renuncia y operaciones excluidas con gestoría. No inferir elegibilidad ni activarlo en plantillas. |
| Contabilidad mercantil | Código de Comercio art. 25 y PGC/Pymes cuando aplique | No asumir PGC completo para toda persona física; asesoría confirma alcance y libros obligatorios. |
| Factura electrónica B2B | Ley 18/2022; RD 238/2026; Orden HAC/1028/2026; RD 1619/2012 modificado | Obligación entre empresarios/profesionales doméstica dentro del ámbito del RD 238/2026; no confundir con tickets B2C ni con SIF. Facturas simplificadas del art. 4 RD 1619/2012 y demás operaciones del art. 4 RD 238/2026 quedan excluidas, salvo excepciones expresas. Para volumen anterior >8 M EUR: 12 meses desde entrada en vigor de la Orden (06-10-2027); resto: 24 meses (06-10-2028), sujeto a ámbito/exclusiones y volumen confirmado. Para personas físicas y entidades en atribución de rentas IRPF con volumen ≤8 M EUR, la DT tercera concede hasta 12 meses adicionales desde que el RD produzca efectos para cumplir las obligaciones de comunicación de estados y pagos de los arts. 10 y 12 (previsión 06-10-2029 si la aplicación efectiva individual empieza 06-10-2028; confirmar cómputo y condiciones). Modelar estados desde el inicio. Clave única B2B = concatenación NIF emisor + serie + número + fecha expedición (art. 6 Orden); conservar también ID fuente. Conservar original estructurado en sintaxis admitida (UBL, Facturae, EDIFACT o Peppol BIS según plataforma); la solución pública usa EN16931/UBL. Si se usa plataforma privada, copia electrónica fiel UBL simultánea a la emisión, marcada como copia, y acuse. El destinatario comunica rechazo y pago efectivo completo; registrar aceptación/rechazo, fecha de vencimiento y fecha efectiva de pago. La solución pública es gratuita y, si se utiliza para emisión/interconexión, no se envía copia duplicada. No incrustar anexos en el UBL. La solución pública AEAT es gratuita y puede ser opción para emitir/recibir. No usar SharePoint/PA como plataforma emisora ni transmitir sin autorización. |
| SIF/VERI*FACTU | RD 1007/2023, Orden HAC/1177/2024, RDL 43/2026 y especificaciones AEAT vigentes | Obligación separada de factura electrónica B2B. Mantener fuera del MVP remisión/activación; conservar código oficial, declaración responsable del productor, QR/hash/firma/eventos conforme a modalidad. AEAT informa 06-10-2028 para usuarios en el corte 22-12-2026. No confundir plazos ni obligaciones B2B y SIF. |
| Laboral | ET art. 34.9; convenio aplicable Aragón/Zaragoza; normativa laboral/SS | Hora concreta de inicio y fin, pausas/ajustes auditados, disponibilidad legal y conservación mínima de cuatro años; acceso restringido. |
| Protección de datos | RGPD arts. 5, 6, 25, 30, 32; LO 3/2018 | Finalidad/base jurídica, minimización, exactitud, retención, derechos, acceso, cifrado, registro de actividades y contratos de encargado cuando aplique. |
| Archivo electrónico | Ley 39/2015 solo si resulta aplicable al sujeto/relación; reglas mercantiles/tributarias específicas | No afirmar que SharePoint por sí solo confiere autenticidad, integridad legal o conservación cualificada. |

### 8.1 Retención y acceso

No fijar un único plazo para toda la biblioteca. Crear matriz por clase documental con norma, evento inicial, plazo, bloqueo por litigio/inspección, responsable y disposición final. Aplicar retención/records management solo tras comprobar licencia, configuración, etiquetas y permisos reales. Versionado y papelera no equivalen a archivo legal inalterable.

| Identidad/rol | Permiso objetivo | Alcance | Evidencia actual |
|---|---|---|---|
| Propietaria MARIAN MADRID | Owner/control total | Sitio/biblioteca y administración de negocio según tenant | No extrapolar permisos de una carpeta a todas las raíces; releer ACL por raíz. |
| Admin Marian Madrid | Admin operativo con escritura | Biblioteca y configuración autorizada | Usuario humano; no equivale al principal app-only Wix. |
| Staff | Solo lectura o acceso funcional estrictamente necesario | TPV/Wix; SharePoint laboral solo si la finalidad/rol lo exige | No conceder acceso general a libros fiscales ni a perfiles de otros empleados. |
| Gestoría | Lectura de fuentes fiscales aprobadas; escritura solo en área derivada separada | 01–06 según contrato; nunca modificar fuente | No se ha certificado aún ACL completa por raíz. |
| Wix Graph app | Crear/leer para read-back en rutas allowlist; sin borrar ni sobrescribir originales | Solo biblioteca/rutas requeridas | Identidad, appId, tenantId, grant y permisos por endpoint pendientes de read-back. |
| Power Automate observer | Lectura de biblioteca; escritura solo en lista técnica aprobada si existe | Sin permisos de modificar archivos/libros ni Wix | No se ha certificado la matriz del tenant. |

**Permisos Graph:** usar aplicación/service principal separado de cuentas humanas. Antes de consentimiento, comprobar la tabla de permisos del endpoint exacto (`driveItem PUT`, create folder y upload session). `Sites.Selected`/permisos seleccionados son candidatos de mínimo privilegio, pero no asumir que un permiso seleccionado está admitido por cada endpoint solo porque exista en el catálogo general. Si el endpoint exige `Files.ReadWrite.All` o `Sites.ReadWrite.All`, bloquear la activación hasta que la propietaria apruebe expresamente ese alcance o se adopte una identidad delegada/alternativa con menor alcance. No conceder permisos tenant-wide por conveniencia. La tabla vigente consultada lista `Files.ReadWrite.All` como application least-privileged para `driveItem PUT .../content`, y `Sites.ReadWrite.All` para `createUploadSession`; la matriz de permisos seleccionados no debe presumirse compatible con esos endpoints sin prueba. Esta diferencia puede obligar a detener el writer app-only hasta que se certifique una ruta de privilegio mínimo.

**Identidad y secreto:** token app-only mediante client credentials solo en backend Wix; client/tenant IDs y secreto/certificado en Wix Secrets Manager (Velo Secrets API actual), nunca en frontend, repo ni logs. Rotación, expiración y prueba negativa 403 fuera del sitio objetivo son requisitos. La app no debe ser `admin@` ni `marian@`.

## 9. Seguridad, integridad y continuidad

- Separación de identidades: usuario humano de administración no es automáticamente identidad de aplicación Wix. Documentar appId, tenantId, service principal, site grant, roles, owner y rotación.
- Mínimo privilegio y prueba negativa: lectura/escritura solo en biblioteca/rutas requeridas; 403 esperado en otros sitios. Verificar por endpoint si `Sites.Selected`/`Files.SelectedOperations.Selected` son admitidos; si no, no usar `Files.ReadWrite.All` o `Sites.ReadWrite.All` sin autorización explícita y análisis de riesgo.
- La lectura de permisos de una carpeta (p. ej., `08/01_Fuentes_Atomicas_Raw`) no demuestra la ACL de las ocho raíces. Capturar ACL efectiva por biblioteca/raíz y herencia antes de habilitar.
- TLS, secretos fuera de código, no log de tokens/payloads personales, sanitización de errores y correlación.
- Inmutabilidad lógica: no sobrescribir originales; corrección = nuevo documento vinculado y nueva versión de manifest.
- Concurrencia: lock por documento/workbook; un solo writer por recurso; idempotencia por clave estable; reanudación tras fallo.
- Integridad: SHA-256 del contenido, tamaño, MIME, ID fuente y read-back; no confundir eTag con hash criptográfico.
- Reconciliación: comparar inventario Wix elegible, entregas técnicas, archivos y filas de libros; cada discrepancia tiene estado, responsable y fecha de resolución.
- Backup/restore: definir RPO/RTO, prueba de restauración y exportación independiente; version history no sustituye backup.
- Disponibilidad: fallo Graph/SharePoint no bloquea Wix; recuperar desde Wix por cursor.

## 10. Contratos técnicos, estados y errores

Estados de exportación: NOT_ELIGIBLE, PENDING, PREPARING, UPLOADING, VERIFYING, COMPLETE, RETRY_WAIT, DEAD_LETTER, CONFLICT, BLOCKED_POLICY.

Códigos mínimos: SOURCE_NOT_FOUND, SOURCE_NOT_STABLE, MAPPING_NOT_APPROVED, QA_DATA_BLOCKED, MISSING_CANONICAL_FOLDER, GRAPH_AUTH_FAILED, GRAPH_FORBIDDEN, GRAPH_THROTTLED, UPLOAD_FAILED, READBACK_FAILED, HASH_MISMATCH, IDEMPOTENCY_CONFLICT, WORKBOOK_LOCKED, PRIVACY_POLICY_BLOCKED.

Cada resultado incluye correlationId, sourceCollection, sourceRecordId, targetPath/itemId si existe, schemaVersion, mappingVersion, stage, attempt, errorCode, timestamp UTC, actor/app identity y nextAction. No incluir payload completo ni PII en logs.

## 11. Plan por fases y gates PASS/FAIL

| Fase | Entregable | PASS | FAIL / bloqueo |
|---|---|---|---|
| F0 Gobierno | Inventario real repo, Wix, Graph, tenant, licencias, flujos y biblioteca | SHA y lecturas actuales; autoridad y permisos documentados | Estado solo histórico o permisos inferidos |
| F1 Fuentes | Matriz colección/API → productor → consumidor → registro persistido | Cada dominio demuestra origen, tipo, ID, campos y read-back Wix | Colección vacía o productor no localizado |
| F2 Privacidad/legal | régimen fiscal, libros exigibles, base jurídica, retención, roles | Aprobación gestoría/titular y privacy review | Hipótesis convertida en obligación |
| F3 Mapping | 1.230 campos clasificados; destinos/transformaciones aprobados | cada columna legal trazable a origen y test | columna inferida, PII innecesaria o WIX_APP sin API |
| F4 Biblioteca | estructura y metadatos físicos reconciliados | ocho raíces correctas, carpetas permitidas, retención/permisos comprobados | duplicidad, ruta inexistente, QA mezclado |
| F5 Writer | Graph auth, export, idempotencia, manifest, hash/read-back | round-trip en sitio autorizado, 403 fuera de ámbito, reintento sin duplicado | token/permisos no verificados, conflicto o pérdida |
| F6 Libros | CSV/XLSX por libro y ejercicio | mapping legal, serialización, reconciliación, read-back | fórmula no validada, escritura concurrente o fila duplicada |
| F7 Power Automate | PA-01..04 deshabilitados y probados | Standard connector/licencia, alertas y conciliación read-only | PA puede modificar fuente o licencia desconocida |
| F8 Backfill | planificador dry-run + lotes aprobados | conteos reconciliados, idempotencia y exclusiones justificadas | ausencia de timestamp/source ID o duplicidad |
| F9 E2E | transacción de prueba end-to-end con QA | Wix persistido → Graph → SharePoint → read-back → conciliación | efecto productivo, dato real mezclado o gap |
| F10 Operación | runbooks, métricas, alertas, restauración y formación | aceptación propietaria/gestoría y rollback probado | sin owner, retención o procedimiento de incidencia |

### 11.1 Criterios de aceptación mínimos

1. Cero pérdida: cada registro fuente elegible aparece exactamente una vez por tipo documental/versión de mapping o está en una incidencia explícita.
2. Cero contaminación: ningún registro QA se exporta a libros reales ni se confunde con operación.
3. Integridad: hash calculado en origen/exportación coincide con read-back; el manifest no se publica como completo antes.
4. Idempotencia: repetir el mismo lote no crea duplicados ni sobrescribe contenido distinto.
5. Privacidad: no se exportan datos no autorizados; acceso laboral y fiscal separado.
6. Recuperación: caída Graph/PA no bloquea Wix; reanudación desde cursor no pierde ni duplica.
7. Trazabilidad: toda columna de Excel se puede rastrear a colección, campo, ID y versión de mapping.
8. Legal: régimen, libros, conservación y SIF revisados por asesoría y normativa oficial vigente.
9. Operación: alertas útiles, sin datos personales; runbooks y responsables definidos.
10. No GO por CI solamente: requiere Runtime, tenant, E2E, read-back, aceptación y gates de producción separados.

### 11.2 Ejecución detallada del algoritmo F0–F11

Este algoritmo gobierna cómo se ejecuta cada lote; no debe confundirse con las fases funcionales L0–L11 del playbook ni con los bloques P0–P11 del plan rector.

| Paso | Acciones técnicas obligatorias | Evidencia/DoD | Bloqueo típico |
|---|---|---|---|
| F0 Sincronizar realidad | Leer branch/HEAD/SHA/PR/checks; inspeccionar docs canónicos; inventariar Wix schemas y versiones, Graph site/drive, tenant, biblioteca, flows, conexiones y licencias actuales. | Snapshot con timestamps, refs y permisos efectivos, distinguiendo histórico/live. | Fuente no accesible o snapshot desfasado. |
| F1 Resultado observable | Escribir alcance, exclusiones, entradas/salidas, criterios PASS/FAIL, dominios y efectos permitidos. | Contrato de aceptación revisable antes de código. | Requisito ambiguo o efecto no autorizado. |
| F2 Riesgo y dependencias | Priorizar seguridad, integridad, pérdida de datos, fiscalidad, privacidad y flujos críticos; ordenar prerequisitos. | Registro P0–P4 con dependencias y owner. | Riesgo P0 sin mitigación. |
| F3 Investigación completa | Seguir cada productor/consumidor, colección/API, campo, permisos, transacción, error, reintento, configuración, retención y prueba. | Grafo fuente→consumidor y schema versionado con evidencias. | Fuente/consumidor desconocido. |
| F4 Causa raíz | Comparar hipótesis y alternativas; probar causas con evidencia; elegir parche mínimo seguro. | ADR o decisión con certeza y riesgos. | Solo hay hipótesis no verificadas. |
| F5 Implementar | Rama aislada; primero retirar o aislar el dispatcher/outbox/cron RAW heredado; luego implementar writer Wix/Graph único con contratos y gates; sin activar producción. | Commit/PR reproducible, grafo de consumidores cero para legacy y diff revisado. | Writer doble, consumidor sin migrar, falta autorización o API no validada. |
| F6 Probar | Unitarias, contractuales, offline, integración y CI; Runtime/tenant/E2E solo con gates autorizados. | Resultado por capa y SHA exacto. | Test omitido/fallido o entorno no aislado. |
| F7 Revisar | Revisar diff, seguridad, secretos, permisos, PII, regresiones, SDK V2, documentación y compatibilidad. | Review checklist y lista de riesgos cerrada/aceptada. | Privilegio excesivo o regresión. |
| F8 Integrar | Abrir/actualizar PR; actualizar base vigente; esperar checks del HEAD final; no fusionar sin autorización. | PR y checks ligados al SHA exacto. | Base obsoleta, conflicto o checks pendientes. |
| F9 E2E | Seguir evento de prueba desde Wix persistido hasta SharePoint read-back y conciliación; verificar idempotencia, hash, permisos y recuperación. | Evidencia de cada salto y conciliación exacta. | Efecto externo no contenido o gap de datos. |
| F10 Documentar | Actualizar INDEX, STATE-NOW, contratos, registro de cambios y evidencias; marcar documentos obsoletos. | Documentación enlazada al commit/SHA y estado real. | Instrucciones contradictorias. |
| F11 Repriorizar | Revisar backlog, bloqueos y nuevas dependencias; continuar siguiente lote independiente autorizado. | Estado de cierre y siguiente lote concreto. | No queda trabajo autorizado o se requiere decisión propietaria. |

## 12. Placeholders QA para pruebas sin bloquear contratos

- string: QA-CONCEPTO-ID (usar un identificador de concepto y una referencia separados), p. ej. QA-TPV-000001;
- UUID: UUID válido reservado para test, p. ej. 00000000-0000-4000-8000-000000000001;
- fecha: ISO 8601 válida con zona, p. ej. 2026-01-15T10:00:00+01:00;
- número: valor de tipo correcto (0 o decimal de prueba), nunca usarlo como venta real;
- boolean: false/true conforme a contrato;
- enumeración: valor permitido por el schema con prefijo QA solo si el enum lo admite; de lo contrario añadir environment=QA y qa=true al envelope, sin alterar el enum;
- datos fiscales/PII: no inventar identificadores con checksum real. Usar null si permitido o QA-NOT-A-REAL-ID en fixtures aislados;
- referencias: prefijo QA- y correlación a fixture. No usar IDs de cliente/operación real.

Regla obligatoria: environment=QA, qa=true, exportEligible=false y concept o reference con QA-. El guard de producción debe fallar cerrado si aparece cualquiera de esas marcas. No insertar fixtures en colecciones CMS LIVE ni subirlos a biblioteca de cumplimiento real salvo prueba de escritura expresamente autorizada, segregada y reversible.

## 13. Documentación oficial y normativa

### Wix
- Backend events (Velo): https://dev.wix.com/docs/develop-websites-sdk/code-your-site/build-a-custom-backend/backend-events/about-backend-events
- Definir handlers Velo: https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/backend-code/events/define-backend-event-handlers
- Wix Data: https://dev.wix.com/docs/velo/apis/wix-data/introduction
- Consistencia eventual y consistentRead: https://dev.wix.com/docs/velo/apis/wix-data-v2/eventual-consistency
- Hooks de datos: https://dev.wix.com/docs/develop-websites/articles/databases/wix-data/hooks/about-data-hooks
- Paquetes npm en Wix Editor clásico: https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/packages/work-with-npm-packages-in-the-editor
- Secrets Manager Velo: https://dev.wix.com/docs/develop-websites/articles/workspace-tools/developer-tools/secrets-manager/about-the-secrets-manager
- Backend events solo se ejecutan en sitio publicado; Preview no acredita el trigger.
- Velo Job Scheduler / jobs.config: https://dev.wix.com/docs/develop-websites/articles/workspace-tools/developer-tools/recurring-jobs/schedule-recurring-jobs (UTC, mínimo una hora, cambios requieren publicar).
- Velo Secrets API v2 Get Secret Value: https://dev.wix.com/docs/velo/apis/wix-secrets-backend-v2/secrets/list-secret-info.

### Microsoft
- Graph upload content v1.0: https://learn.microsoft.com/en-us/graph/api/driveitem-put-content?view=graph-rest-1.0
- Graph createUploadSession v1.0 y conflictBehavior fail: https://learn.microsoft.com/en-us/graph/api/driveitem-createuploadsession?view=graph-rest-1.0
- Graph driveItem conflictBehavior (create/upload session; PUT content is upload-or-replace): https://learn.microsoft.com/en-us/graph/api/resources/driveitem?view=graph-rest-1.0
- Graph selected permissions OneDrive/SharePoint: https://learn.microsoft.com/en-us/graph/permissions-selected-overview
- Graph selected permissions / Sites.Selected: https://learn.microsoft.com/en-us/graph/permissions-selected-overview
- Graph create folder: https://learn.microsoft.com/en-us/graph/api/driveitem-post-children?view=graph-rest-1.0
- driveItem resource: https://learn.microsoft.com/en-us/graph/api/resources/driveitem?view=graph-rest-1.0
- Excel workbook sessions: https://learn.microsoft.com/en-us/graph/api/workbook-createsession?view=graph-rest-1.0 (Application: Not supported para createSession; consultar permisos por operación)
- Excel API permissions/session model: https://learn.microsoft.com/en-us/graph/api/resources/excel?view=graph-rest-1.0
- Excel Online (Business) connector limits: https://learn.microsoft.com/en-us/connectors/excelonlinebusiness/
- Excel API best practices: https://learn.microsoft.com/en-us/graph/workbook-best-practice
- SharePoint connector classification/limits: https://learn.microsoft.com/en-us/connectors/sharepoint/
- Power Automate limits/retries: https://learn.microsoft.com/en-us/power-automate/limits-and-config
- No usar Graph beta en producción. Revisar permisos least-privilege específicos del endpoint antes de conceder consentimiento.

### Normativa española/UE
- RD 1619/2012 (facturación): https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696
- Ley 35/2006 IRPF: https://www.boe.es/buscar/act.php?id=BOE-A-2006-20764
- RD 439/2007 (Reglamento IRPF): https://www.boe.es/buscar/act.php?id=BOE-A-2007-6820
- Orden HAC/773/2019: https://www.boe.es/eli/es/o/2019/06/28/hac773
- Ley 37/1992 IVA: https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740
- RD 1624/1992 (Reglamento IVA): https://www.boe.es/buscar/act.php?id=BOE-A-1992-28741
- Código de Comercio art. 25: https://www.boe.es/buscar/act.php?id=BOE-A-1885-00003
- ET art. 34.9: https://www.boe.es/buscar/act.php?id=BOE-A-2015-11430
- RGPD: https://eur-lex.europa.eu/eli/reg/2016/679/oj
- LO 3/2018: https://www.boe.es/buscar/act.php?id=BOE-A-2018-16673
- RD 1007/2023: https://www.boe.es/buscar/act.php?id=BOE-A-2023-24840
- Orden HAC/1177/2024: https://www.boe.es/eli/es/o/2024/10/17/hac1177
- RDL 43/2026: https://www.boe.es/eli/es/rdl/2026/11/24/43 (LIVA nuevo capítulo XII arts. 163 novovicies–163 duotricies; LIRPF pagos fraccionados y estimación directa).
- RD 238/2026, factura electrónica B2B: https://www.boe.es/eli/es/rd/2026/03/25/238/con
- Orden HAC/1028/2026, solución pública de factura electrónica (publicada 05-10-2026, entrada en vigor 06-10-2026): https://www.boe.es/eli/es/o/2026/10/02/hac1028/con
- LIVA consolidada, capítulo XII arts. 163 novovicies y siguientes: https://www.boe.es/eli/es/l/1992/12/28/37/con
- AEAT, formatos electrónicos libros IVA/IRPF V.18.02.2026: https://sede.agenciatributaria.gob.es/static_files/Sede/Tema/IVA/Fact_registro/Libros_registro/Formato_Electronico_Comun_Libros_Registro_IVA_IRPF.pdf
- AEAT, obligaciones formales IRPF y diseños XLSX actualizados 01-01-2026: https://sede.agenciatributaria.gob.es/Sede/irpf/Obligaciones.html
- AEAT, medidas del RDL 43/2026 (incluye nuevo régimen especial de declaración anual IVA para elegibles hasta 85.000 EUR): https://sede.agenciatributaria.gob.es/Sede/todas-noticias/2026/noviembre/25/medidas-tributarias-introducidas-real-decreto-432026.html
- AEAT obligaciones registrales IRPF: https://sede.agenciatributaria.gob.es/Sede/empresarios-individuales-profesionales/contribuyentes-modulos/obligaciones-contables-registrales-facturacion.html
- AEAT libros IVA: https://www3.agenciatributaria.gob.es/Sede/iva/libros-registro.html

La aplicabilidad exacta depende de alta censal, epígrafe, régimen IRPF/IVA, actividad empresarial/profesional, SII, tipo de documento y convenio laboral. Revisar BOE consolidado, AEAT y Microsoft/Wix docs antes de cada lote que modifique API, permisos, plazos, libros o SIF. Guardar fecha de consulta, versión normativa, URL y efecto sobre diseño. Si hay discrepancia, BOE/AEAT vigente prevalece sobre este documento.

## 14. Estado de implementación

- Diseño: documentado en este contrato.
- Código writer: debe auditarse contra este contrato antes de reutilizar; la existencia de sharePointGraph.js no acredita el flujo completo.
- CMS: no modificar esquemas/datos durante esta fase documental.
- SharePoint: no crear carpetas, listas, libros ni archivos por este diseño sin autorización de ejecución específica.
- Power Automate: no crear, editar, activar ni asumir estado live por este documento.
- QA/Runtime/E2E: no ejecutados por esta especificación.
- Release: NO-GO hasta completar fases y gates.

## 15. Documentos supersedidos y alineación requerida

Este contrato es la única referencia de diseño para la nueva capa externa. Deben alinearse:
- UNIFIED-IMPLEMENTATION-AND-COMPLIANCE-PLAN.md: plan rector; no asignar escritura de fuentes a PA.
- WIX-SHAREPOINT-IMPLEMENTATION-PLAYBOOK-2026-12-22.md: playbook subordinado; corregir toda frase que haga de PA el escritor de registros originales.
- WIX-CMS-SHAREPOINT-COMPLIANCE-MAP-2026-12-22.md: inventario/mapping; no cambiar 0 columnas aprobadas sin validación.
- WIX-CMS-FIELD-TO-DESTINATION-REGISTER-2026-12-22.json: inventario fuente; no convertir rutas legacy en mapping legal.
- POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md, RAW-SOURCE-*, WIX-SHAREPOINT-EXTERNAL-LINK-MATRIX.md: conservar como evidencia técnica histórica/contratos heredados solo donde no contradigan este diseño; retirar del índice operativo como especificaciones vigentes.
