# Matriz de enlace externa Wix → SharePoint

**Tipo:** referencia técnica de arquitectura y mapeo por capas.  
**Estado:** diseño documental; no habilita escritores ni acredita ejecución Runtime.  
**Revisión del repositorio:** rama base `main`, HEAD de `main` consultado `8e20469d3fe6ba0b4b1eea2a535aa9a276e15646`; archivos de código y documentación citados inspeccionados en esa revisión.  
**Autoridad:** [ADR raw-source](ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md), [mapa de ocho raíces](RAW-SOURCE-EIGHT-ROOT-MAP.md), [contratos de eventos](RAW-SOURCE-EVENT-CONTRACTS.md), [enrutamiento mensual](RAW-SOURCE-MONTHLY-ROUTING.md), [esquema CMS](../ESQUEMA_CMS.md) y [estado vigente](../STATE-NOW.md).

## 1. Propósito y límites

Esta matriz conecta los sistemas de origen Wix con el repositorio externo de custodia SharePoint, distinguiendo cuatro elementos que no deben confundirse:

1. **Origen autoritativo:** Wix Apps o colección CMS que registra el hecho.
2. **Contrato de captura:** sobre raw y payload que conserva el dato original sin interpretación.
3. **Transporte/custodia:** outbox técnico, Microsoft Graph y ruta SharePoint.
4. **Derivados profesionales:** libros, conciliaciones, paquetes y documentos elaborados por gestoría, fuera de la zona raw.

SharePoint recibe copias de fuentes y documentos; no sustituye la SSOT Wix, no corrige sus registros ni escribe de vuelta en Wix. La captura raw no calcula IVA, bases, totales, cuentas PGC, deducibilidad, devengo ni clasificación fiscal. Cada hecho se conserva de forma independiente y se enlaza mediante IDs de origen explícitos.

**Esta matriz no afirma que la integración esté operativa.** La presencia de código de contrato o de rutas no demuestra que exista un writer, que la colección esté provisionada, que Graph app-only tenga permisos o que el read-back haya funcionado.

## 2. Convenciones de evidencia

| Etiqueta | Significado |
|---|---|
| **[Verificado en código]** | Símbolo/archivo inspeccionado en la revisión indicada. |
| **[Verificado en documentación]** | Contrato o inventario registrado en documentación versionada. |
| **[Verificado en tenant]** | Lectura directa de configuración del proveedor, con fecha y alcance. |
| **[Runtime pendiente]** | No existe prueba E2E de ejecución con identidad y datos del entorno. |
| **[No provisionado / no localizado]** | No consta en el esquema o lectura consultada; no equivale a demostrar inexistencia absoluta. |
| **[Sin productor]** | No se ha identificado un productor en el código/esquema inspeccionado. |
| **[Derivado]** | Documento calculado o elaborado por aplicación/gestoría; no es fuente raw. |

Cuando el esquema CMS contiene un campo, eso acredita su definición documentada, no que todos los registros lo tengan poblado. Cuando el código lee una colección, eso no acredita que esté provisionada en el CMS live.

## 3. Topología física SharePoint

### 3.1 Destino de custodia

| Elemento | Identidad / estado | Evidencia |
|---|---|---|
| Sitio | **Marian Madrid - Archivo de Cumplimiento** | [Verificado en documentación] y lectura Graph registrada el 2026-12-13. |
| URL | `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento` | [Verificado en documentación]. |
| Site ID | `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba` | [Verificado en documentación]. |
| Biblioteca | `MarianMadrid_RegistroFiscal` | [Verificado en tenant/documentación]. |
| Drive ID | `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B` | [Verificado en documentación]. |
| List ID | `e5041520-5d71-46fa-9553-cb2c74faaf01` | [Verificado en documentación]. |
| Writer Wix → SharePoint | No activado; `EXTERNAL_INTEGRATION_READ_ONLY=true` | [Verificado en documentación]. |
| Graph app-only / ACL efectiva / retención | No acreditados como operativos | [Runtime/tenant pendiente]. |

No se replica aquí un Tenant ID porque no quedó contrastado en los archivos consultados para esta matriz. No utilizar identificadores facilitados en conversaciones como evidencia de tenant si no constan en una fuente versionada o lectura directa.

### 3.2 Ocho raíces lógicas aprobadas

La biblioteca debe conservar exactamente estas ocho raíces. La raíz `09_Eventos_Operativos_Raw` está prohibida.

```text
MarianMadrid_RegistroFiscal/
├── 01_Facturacion_Emitida/
├── 02_Facturacion_Recibida_Proveedores/
├── 03_Cierres_Z_Diarios/
├── 04_Libros_Registro_AEAT/
├── 05_Paquetes_Gestoria_Trimestral/       [solo derivados profesionales]
├── 06_Inventario_y_Stock/
│   └── 03_Fuentes_Atomicas_Raw/
│       └── Movimientos_Fuente/{AAAA}/{MM}/
├── 07_Laboral_RD8_2019/                   [ACL laboral separada]
│   └── 01_Fuentes_Atomicas_Raw/{AAAA}/
│       └── Registros_Horarios_Mensuales/{MM}/
└── 08_Auditoria_y_Trazabilidad/
    └── 01_Fuentes_Atomicas_Raw/
        ├── 01_Reservas/{AAAA}/{MM}/
        ├── 02_Pedidos/{AAAA}/{MM}/
        ├── 03_Pagos_Transacciones/{AAAA}/{MM}/
        ├── 04_TPV/{AAAA}/{MM}/
        ├── 05_Caja_Movimientos/{AAAA}/{MM}/
        ├── 06_Devoluciones_Reembolsos/{AAAA}/{MM}/
        ├── 07_Facturas/{AAAA}/{MM}/
        └── 08_Documentos/{AAAA}/{MM}/
```

**Estado físico:** la lectura recursiva GET-only del 2026-12-13 encontró seis raíces físicas: `01`, `02`, `03`, `04`, `06` y `08`. Las raíces `05` y `07` siguen pendientes de provisión. No se crearon carpetas en esa intervención. El árbol de ocho raíces es el mapa lógico aprobado; no debe presentarse como árbol físico completo.

La biblioteca existente y su histórico se preservan. No mover, renombrar, reemplazar ni reclasificar documentos existentes como parte de esta integración.

### 3.3 Entorno QA aislado y estado físico

El repositorio distingue el sitio histórico de cumplimiento del destino RAW sintético. No son el mismo recurso ni comparten biblioteca:

| Elemento | Destino histórico / cumplimiento | Destino RAW sintético QA |
|---|---|---|
| Sitio | `MarianMadridCumplimiento` | `marianmadrid-QA-Sintetico-Integraciones` |
| Site ID | `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba` | `marianmadrid.sharepoint.com,88e0cd3b-cb87-4d13-bc20-18255b5b1378,65ce9319-d152-4a7a-a7ab-a02807e5f2cd` |
| Biblioteca | `MarianMadrid_RegistroFiscal` | `Documents` |
| Drive ID | `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B` | `b!O83giIfLE028IBglW1sTeBmTzmVS0XpKp6ugKAfl8s3JFRsIu5KES6utdGeLriaC` |
| Prefijo de datos RAW | No habilitado | `_QA_SINTETICO/` |

**[Verificado en código]** `src/backend/exports/sharePointGraph.js` fija los IDs del sitio y drive QA y el nombre de biblioteca `Documents` en constantes `RAW_QA_SITE_ID`, `RAW_QA_DRIVE_ID` y `RAW_QA_LIBRARY_NAME`. No obtiene los IDs del sitio/drive de secretos llamados `RAW_QA_SITE_ID` o `RAW_QA_DRIVE_ID`. La autenticación sí utiliza secretos de tenant/client y la bandera `GRAPH_QA_DELIVERY_ENABLED`.

**[Verificado en documentación de aprovisionamiento]** el árbol QA se creó mediante la identidad delegada Primary/Admin Marian Madrid. Se registraron 37 respuestas de creación y una lectura GET independiente verificó las tres ramas principales, los ocho subdirectorios de auditoría, la rama de inventario, la rama laboral y las diez rutas terminales `2026/12`. No se cargaron archivos RAW ni datos de negocio. El grant de aplicación `Sites.Selected: write` para el sitio QA tiene read-back documentado; esto no acredita que Wix Runtime obtenga un token ni que pueda ejecutar el transporte.

**Precedencia documental:** la auditoría histórica `audits/2026-12-13-SHAREPOINT-QA-GRANT-AND-WRITER-SINGLE-SOURCE.md` conserva un estado anterior del transporte (biblioteca esperada distinta y árbol QA todavía no creado). Para la configuración actual del writer prevalecen las constantes del código `sharePointGraph.js` y la evidencia posterior de `SHAREPOINT-RAW-QA-PROVISIONING.md`. La auditoría antigua sigue siendo evidencia del grant/decisión de escritor único, pero no debe usarse como descripción de la configuración de transporte actual.

**[Verificado en código]** el transporte raw antepone `_QA_SINTETICO`, restringe las rutas a los subárboles de auditoría, inventario y laboral y exige que las carpetas destino ya existan. No crea carpetas al llegar un evento.

**[Bloqueo vigente]** `EXTERNAL_INTEGRATION_READ_ONLY=true` detiene el transporte antes de autenticarse y escribir. La existencia física del árbol y el grant del sitio no equivalen a E2E Runtime. La biblioteca histórica `MarianMadrid_RegistroFiscal` no es el destino del writer RAW QA y no debe recibir datos sintéticos.


## 4. Contrato transversal de sobre raw

### 4.1 Contrato implementado en código

**[Verificado en código]** `src/backend/rawSource/rawEnvelope.js` exporta `buildRawSourceEnvelope(input)` y `buildRawSourceEventKey(...)`. El contrato observado es `schemaVersion: "1.0.0"`, no `"raw-source-envelope-v1"`.

| Campo | Tipo / regla observada | Función |
|---|---|---|
| `schemaVersion` | string fijo `"1.0.0"` | Versión del sobre. |
| `eventId` | string no vacío, obligatorio | Identidad del evento. |
| `sourceSystem` | string no vacío, obligatorio | Sistema productor. |
| `sourceDomain` | enum obligatorio: `bookings`, `orders`, `payments`, `tpv`, `cash`, `invoices`, `refunds`, `inventory`, `labor`, `documents` | Dominio de enrutamiento. |
| `occurredAt` | ISO-8601 con offset o Z; obligatorio | Momento del hecho origen; determina la partición mensual. |
| `rawPayload` | objeto JSON plano; obligatorio | Payload original, sin proyección semántica. |
| `eventType` | texto opcional; si aparece, no vacío | Tipo de evento fuente. |
| `sourceRecordId` | texto opcional; si aparece, no vacío | ID del registro fuente. |
| `sourceCollection` | texto opcional | Colección o entidad de origen. |
| `sourceRevision` | texto opcional | Revisión de origen, si existe. |
| `recordedAt`, `exportedAt` | ISO-8601 opcionales; admiten null | Persistencia y captura, separadas de `occurredAt`. |
| `timeZone` | texto opcional | Zona declarada por la fuente. |
| `payloadContentType` | opcional; solo `application/json` | Tipo del payload. |
| `sourceDocument` | objeto plano o null | Referencia descriptiva al documento, cuando exista. |
| `relatedEventIds` | array de strings opcional | Relaciones expresas con otros eventos. |
| `environment` | enum opcional: `development`, `synthetic-qa`, `production` | Aislamiento del entorno. |
| `correlationId`, `integrationId`, `deliveryEventId` | texto opcional | Correlación y procedencia técnica. |

El constructor rechaza propiedades no permitidas, dominios no reconocidos, payloads no planos/no JSON y timestamps inválidos. Devuelve un objeto congelado. La función de clave de evento genera una clave técnica length-prefixed con `sourceSystem`, `sourceDomain`, `eventId` y `sourceRevision`; no es un ID nativo de Wix.

**No añadir al sobre campos de hash o entrega sin modificar y versionar primero el contrato.** En el código inspeccionado, el hash de payload/envelope no forma parte del objeto devuelto por `buildRawSourceEnvelope`. El ADR exige SHA-256 de los bytes/documentos antes del envío y verificación tras read-back; su cálculo y persistencia deben quedar en el futuro transporte/manifiesto independiente.

### 4.2 JSON canónico ilustrativo

El ejemplo representa la forma del contrato, no una captura Runtime ni un payload real:

```json
{
  "schemaVersion": "1.0.0",
  "eventId": "ID_EVENTO_ORIGEN",
  "eventType": "TIPO_ORIGINAL",
  "sourceSystem": "SISTEMA_PRODUCTOR",
  "sourceDomain": "orders",
  "sourceCollection": "Orders",
  "sourceRecordId": "ID_REGISTRO_ORIGEN",
  "sourceRevision": "REVISION_ORIGEN",
  "occurredAt": "2026-12-13T10:15:00+01:00",
  "recordedAt": "2026-12-13T10:15:02+01:00",
  "exportedAt": "2026-12-13T10:16:00+01:00",
  "timeZone": "Europe/Madrid",
  "payloadContentType": "application/json",
  "rawPayload": {
    "sourceField": "sourceValue"
  },
  "relatedEventIds": [],
  "environment": "synthetic-qa"
}
```

No rellenar IDs, revisiones, timestamps, zona horaria o relaciones que la fuente no proporcione. Distinguir campo ausente de null y preservar tipos, precisión, arrays y valores originales. Aplicar una política de minimización versionada; no exportar indiscriminadamente toda la colección.

## 5. Outbox y custodia Graph

### 5.1 Colección CMS

**[Verificado en código]** `src/backend/internalConfig.js` declara `BUSINESS_COLLECTIONS.RAW_SOURCE_OUTBOX = "RawSourceOutbox"`. `dataAccessPolicy.js` incluye la colección en el conjunto append-only de la capa de aplicación y valida sus inserciones. El contrato de colección está documentado en [RAW-SOURCE-OUTBOX-CMS-CONTRACT](RAW-SOURCE-OUTBOX-CMS-CONTRACT.md).

| Campo | Tipo/uso contractual | Regla observada |
|---|---|---|
| `_id` | TEXT | `raw_<sha256(eventKey)>` para reserva; `raw_<sha256(eventKey)>_delivered_1` para recibo. |
| `recordType` | TEXT | `RAW_SOURCE_EVENT` o `RAW_SOURCE_DELIVERY_RECEIPT`. |
| `eventKey` | TEXT | Identidad técnica length-prefixed a partir de `sourceSystem`, `sourceDomain`, `eventId` y `sourceRevision`. |
| `eventId`, `sourceDomain`, `environment` | TEXT | Identidad y dominio; el adaptador y la policy de inserción exigen `synthetic-qa`. |
| `occurredAt` | DATETIME | Instante original convertido a Date para Wix CMS. |
| `relativePath`, `fileName` | TEXT | Ruta lógica sin prefijo QA y nombre determinista del artefacto. |
| `contentChecksum` | TEXT | SHA-256 hexadecimal minúsculo de la serialización JSON exacta del envelope. |
| `serialized` | TEXT | Sobre JSON serializado; obligatorio en la reserva `RAW_SOURCE_EVENT`. |
| `status` | TEXT | Reserva `PENDING`; recibo `DELIVERED`. |
| `transportItemId`, `webUrl` | TEXT | Identidad/URL de Graph persistidas en el recibo de entrega. |
| `attempt` | NUMBER | El adaptador actual registra `1` en el recibo; no implementa una secuencia general de reintentos por recibo. |
| `createdAt` | DATETIME | Inserción técnica de cada fila. |

La policy de inserción comprueba los campos obligatorios, el patrón del ID, checksum, estados, entorno, tipo de registro y fecha. El adaptador actual solo crea la reserva determinista y el recibo `_delivered_1`; aunque la expresión de policy tolera un sufijo `_failed_N`, no se debe documentar como una clase de recibo que el adaptador produzca actualmente.

**Estado físico CMS:** `RawSourceOutbox` no aparece en las 44 colecciones devueltas por la lectura Wix documentada en [SHAREPOINT-RAW-QA-PROVISIONING](../operations/SHAREPOINT-RAW-QA-PROVISIONING.md). No está provisionada en el sitio Marian Madrid inspeccionado y no se ha identificado un sitio Wix QA independiente en la cuenta conectada. Por tanto, el adaptador está implementado en código, pero no puede darse por conectado a una colección física disponible.

**Permisos e inmutabilidad:** el contrato define permisos CMS ADMIN para read/insert/update/remove, mientras la capa de aplicación prohíbe update/remove y trata la colección como append-only. Esto es append-only frente a las rutas de aplicación protegidas, no WORM ni inmutabilidad frente a un administrador CMS/tenant. Deben auditarse las operaciones administrativas y la retención/versionado por separado. No afirmar protección legal o inmutabilidad absoluta.


### 5.2 Custodia y recibo de entrega

El adaptador actual separa dos filas append-only a nivel de aplicación:

- **Reserva:** guarda el evento, `eventKey`, `eventId`, `sourceDomain`, `environment`, `occurredAt`, `relativePath`, `fileName`, `contentChecksum`, `serialized`, `status=PENDING` y `createdAt`.
- **Recibo:** inserta una fila distinta con el mismo `eventKey` y checksum, `status=DELIVERED`, `transportItemId`, `webUrl`, `attempt=1` y `createdAt`. La reserva original no se actualiza.

El recibo no guarda actualmente todos los campos de un manifiesto de custodia. En concreto, `driveId`, `eTag/versionId`, un campo independiente `readBackStatus`, hash remoto y `traceId` no forman parte del objeto de recibo construido por `rawSourceOutbox.js`. El transporte devuelve `itemId`, `webUrl`, `contentChecksum`, `readBackVerified` y `alreadyExisted`; el writer solo registra la entrega tras recibir `readBackVerified === true`.

El ADR propone un manifiesto de IDs y versiones Graph más completo. Debe mantenerse como requisito de diseño pendiente, no describirse como un esquema CMS ya implementado.


### 5.3 Reglas de entrega

- Crear sin sobrescribir; un timeout incierto exige consultar el destino antes de reintentar.
- Resolver carpetas mediante allowlist y manifiesto de IDs Graph; no derivar IDs desde nombres.
- Copiar documentos byte a byte; SHA-256 se calcula sobre bytes originales y se verifica tras read-back.
- Registrar entrega verificada solo después de leer de vuelta y comparar el hash.
- Una corrección crea un nuevo evento/documento relacionado; nunca reemplaza la fuente anterior.
- No activar writer ni creación automática de carpetas por el mero hecho de que exista un router puro.
- SharePoint append-only lógico no equivale a WORM ni a retención inmutable; versionado, auditoría, ACL, retención y protección contra eliminación requieren pruebas independientes.

### 5.4 Implementación RAW presente en código y límites de integración

| Archivo | Función comprobada en código | Estado operativo |
|---|---|---|
| `src/backend/rawSource/rawEnvelope.js` | Construye el sobre v1 y la clave técnica de evento. | Helper puro; no captura por sí solo eventos Wix. |
| `src/backend/exports/rawSharePointRouting.js` | Resuelve diez dominios allowlisted y partición mensual desde `occurredAt`/`timeZone`. | Resolver puro; no crea carpetas ni escribe. |
| `src/backend/exports/rawSourceWriter.js` | Reserva evento en outbox, calcula checksum de JSON serializado, llama al transporte y agrega recibo solo tras read-back verificado. | Función implementada; requiere adaptador inyectado. No prueba productores conectados. |
| `src/backend/exports/rawSourceOutbox.js` | Inserta reserva determinista y recibo independiente; pagina pendientes y excluye eventos con recibo válido. | Adaptador implementado; colección CMS física ausente en el sitio consultado. |
| `src/backend/exports/rawSourceRecovery.js` | Recupera reservas pendientes mediante llamadas explícitas e inyecta outbox/transporte. | No está registrado como cron ni worker automático. |
| `src/backend/exports/sharePointGraph.js` | Incluye transporte raw separado del transporte C3; fija sitio/drive QA, valida allowlist, checksum, carpeta existente, create-only y read-back. | El gate `EXTERNAL_INTEGRATION_READ_ONLY=true` bloquea antes del token Graph; Runtime no ejecutado. |
| `src/backend/exports/sharePointGraph.js` (binarios) | Incluye funciones para upload session y transporte binario RAW. | La existencia de helpers no acredita captura de documentos originales ni E2E binario. |

**Conclusión:** el repositorio ya contiene un esqueleto funcional de envelope, routing, writer, outbox, recovery y transporte RAW sintético. No es correcto afirmar que “no existe writer raw” en el HEAD revisado. Sí es correcto afirmar que no hay integración Runtime operativa acreditada: falta provisionar `RawSourceOutbox` en un sitio Wix QA aislado, conectar productores fuente, comprobar token app-only desde Wix, y ejecutar E2E con read-back/hash. La auditoría [RAW-WRITER-DEPLOYMENT-REVIEW](../audits/2026-12-13-RAW-WRITER-DEPLOYMENT-REVIEW.md) contiene hallazgos de despliegue y límites de permisos que deben reconciliarse con la configuración más reciente; no sustituye la lectura del código actual.

**Hallazgo P0 histórico — barrera previa a reserva, CORREGIDO en código:** la revisión inicial observó que el core reservaba en CMS antes del transporte Graph. PR [#1252](https://github.com/nachoortegazgz/marianmadridz/pull/1252) introdujo el límite público `writeRawSourceEvent()` en `src/backend/exports/rawSourceWriter.js`: consulta `EXTERNAL_INTEGRATION_READ_ONLY` antes de llamar a `writeRawSourceEventCore()`. Con el latch activo devuelve `NOT_QUEUED / RAW_WRITER_EXTERNAL_READ_ONLY` antes de procesar el envelope, reservar en CMS o invocar transporte. El core mantiene reserva-before-transport como comportamiento de outbox atómico, pero no es la entrada pública de producción prevista.

**Evidencia de regresión:** `src/backend/tests/rawSourceWriter.test.mjs` prueba cero llamadas a `reserveEvent` y cero llamadas a transporte con el latch activo, y que flags/adapters del caller (`readOnly: false`, `allowWrites: true`) no pueden anularlo. `rawSourceEnvelope.contract.test.mjs` verifica que `rawPayload` conserva la misma referencia, tipos, nulls y propiedades ausentes; el envelope no calcula, proyecta, clona ni normaliza el payload.

**Estado actual:** el bloqueo del writer público está verificado en código y contrato offline. Sigue pendiente ejecutar el writer en Wix Runtime QA, provisionar `RawSourceOutbox` en el destino aprobado y verificar app-only, transporte, read-back y SHA-256. No hay evidencia de productor de dominio conectado.


## 6. Matriz de enlace por dominio

Las tablas describen la correspondencia prevista y las brechas conocidas; los campos citados son selectores orientativos, no una lista exhaustiva. El contrato RAW debe conservar los datos atómicos originales necesarios para acreditar cada hecho, sin cálculos, clasificaciones ni transformaciones silenciosas en la capa de integración. La minimización de datos personales se resuelve en el diseño/autorización del origen y la finalidad documentada, no descartando campos de un evento RAW ya admitido.

### A. Facturación emitida y eventos fiscales

**Rutas:** documentos fiscales históricos/derivados en `01_Facturacion_Emitida` y libros/derivados profesionales en `04_Libros_Registro_AEAT`. La fuente atómica de factura, si existe, se conserva en `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/07_Facturas/{AAAA}/{MM}`.

| Origen | Campos/enlaces relevantes | Tratamiento y destino |
|---|---|---|
| `MapaStaff` | Configuración fiscal singleton `_id=CONFIG_SISTEMA_FISCAL`; campos declarados en CMS para identidad fiscal y sistema informático, entre ellos `taxId`, `legalName`, `fiscalIdType`, `fiscalCountry`, `sistemaInformaticoNombre`, `idSistemaInformatico`, `verifactuVersion`, `numeroInstalacion` y flags/configuración aplicable. | Configuración de emisor/SIF. No es un evento de factura. La presencia y población del singleton deben verificarse en CMS live antes de generar documentos fiscales. |
| `AeatFiscalLedger` | `sequenceNumber`, `transactionId`, `numSerie`, `ledgerRecordId`, `environment`, `recordType`, `previousRecordHash`, `recordHash`, `snapshotHash`, `payloadHash`, `snapshot`, `aeatHashFields`, `payloadXml`, `generatedAt`, `traceId`. | Ledger fiscal separado; puede ser fuente para capturar evidencia de registro, pero no sustituye la copia de la factura original ni acredita envío/aceptación AEAT por sí solo. La policy actual exige `environment=TEST_EXTERNAL` para su validación. |
| `AeatFiscalOutbox` | `transactionId`, `numSerie`, `ledgerRecordId`, `payloadHash`, estados de entrega/consulta, intentos, respuesta y CSV según código. | Evidencia técnica de la interacción AEAT. El CSV/respuesta debe conservarse inmutable cuando se persista. Estado live y esquema físico pendientes de lectura CMS. |
| Wix eCommerce `Orders` / `OrderTransactions` | ID/numero/fechas/moneda/estado del pedido; líneas y referencias de catálogo; pagos y reembolsos de transacciones. | Pedido, pago y refund son hechos distintos. No convertir automáticamente un pedido o pago en factura. Conservar IDs nativos y relaciones explícitas. |
| `TransaccionesTPV` | `sessionId`, `orderId`, `lineas`, importes minor-unit, `paymentSelection`, operador, `createdAt`, `status`, `sourceType`, `requestFingerprint`, `currency`, `traceId`, `fiscalRecipient` si existe. | Evento TPV; si el proceso emite factura, enlazarla por ID/serie real. No inferir factura emitida desde una venta sin documento fiscal fuente. |
| `MovimientosCaja` | Referencias a transacción, número/serie fiscal si realmente existe, tipo, fechas, importes, impuestos y hashes según registro. | Captura raw del movimiento original. Los campos fiscales calculados o proyectados no deben confundirse con un documento AEAT válido. |

**Brechas:** confirmar provisión live de ledgers AEAT; población de configuración fiscal; productor exacto de factura/documento original; correspondencia entre ticket, factura, ledger y transacción; read-back y aceptación externa. No utilizar este mapeo como autorización para enviar a AEAT.

### B. Facturación recibida de proveedores

**Destino:** `02_Facturacion_Recibida_Proveedores`.

| Origen | Campos disponibles | Brecha |
|---|---|---|
| Colección/proceso Wix de compras y gastos | No se ha identificado una colección CMS ni productor propio en el esquema/código inspeccionados. | **[Sin productor identificado]**. La factura recibida y su PDF original deben entrar por canal documental externo controlado (p. ej. gestoría/recepción) o por un desarrollo separado aprobado. No inventar NIF, proveedor, número, base, IVA soportado ni retención. |

### C. Cierres Z y caja

**Destinos:** `03_Cierres_Z_Diarios`; fuentes atómicas en `08/.../04_TPV` y `08/.../05_Caja_Movimientos`.

| Origen | Campos/relaciones relevantes | Destino |
|---|---|---|
| `HistoricoCierresZ` | Fecha/periodo, usuario y staff, tipo/estado/schema del cierre, totales por medio, impuestos, devoluciones, operaciones, rangos de ticket/secuencia, hashes, snapshot y `traceId`. | Acta Z como documento derivado/operativo en `03`; copia raw del registro de cierre bajo `04_TPV`. No regenerar ni completar campos ausentes del registro histórico. |
| `CajaActual` | Estado de caja, apertura/cierre, saldos por medio, efectivo esperado/contado/diferencia, contadores, última operación y referencias. | Snapshot de sesión/proyección operativa. No es ledger ni fuente única de movimientos. |
| `MovimientosCaja` | `transactionId`, tipo de operación/movimiento, `openingId`, balances anterior/siguiente, denominaciones, recibido/cambio, importe, medio, canal, descripción, staff, timestamp, `workDate`, hashes y `traceId`. | Un evento por movimiento en `05_Caja_Movimientos`; no agregar en el sobre raw. |

El detalle del arqueo y la semántica de cierre se rigen por el contrato TPV/Cierre Z. La matriz externa no convierte un snapshot en ledger ni autoriza modificaciones de cierres históricos.

### D. Libros contables y registro AEAT

**Destino:** `04_Libros_Registro_AEAT` únicamente para libros/derivados profesionales; las fuentes atómicas permanecen en `08/.../07_Facturas` y las rutas del dominio que corresponda.

| Origen | Campos/relaciones relevantes | Tratamiento |
|---|---|---|
| `LibroAsientosContablesDetalle` | IDs de asiento/documento/transacción/pedido/reserva/refund/anticipo; fechas; tipo de movimiento; método de pago; importes; bases/cuotas; líneas contables; referencias fiscales; hashes y `traceId`. | Es una proyección contable propia. No tratarla como payload raw ni exportar asientos como si fueran eventos originales. El gestor produce/valida los derivados profesionales. |
| `EventosEconomicos` | El código fiscal puede consumir eventos económicos con IDs, tipos, fechas, importes y referencias fiscales. | La colección debe añadirse al diccionario CMS solo tras refrescar lectura física; el hecho de que un módulo la consuma no acredita su esquema live. Los agregados fiscales son derivados, no raw. |

### E. Paquetes trimestrales de gestoría

**Destino:** `05_Paquetes_Gestoria_Trimestral` exclusivamente para entregables derivados profesionales.

| Artefacto | Origen | Regla |
|---|---|---|
| Paquete/manifest trimestral C3 | Contrato del exportador C3 y eventos/proyecciones que consume. | No es sobre raw ni sustituye fuentes atómicas. Etiquetar como derivado, periodo, versión, autor/productor, checksum, estado de revisión y fuentes referenciadas. |
| Resumen fiscal, libro, mayor, conciliación | Elaboración de gestoría o módulo profesional expresamente aprobado. | La interpretación contable/fiscal pertenece al profesional responsable. No colocar estos resultados bajo subcarpetas raw. |

El contrato C3 heredado y el nuevo canal raw son carriles diferentes. No reutilizar el paquete agregado como sustituto del repositorio de eventos fuente. La clasificación y legal-use status deben corresponder al contenido real; un paquete sintético no puede presentarse como documentación productiva.

### F. Inventario y stock

**Destino raw:** `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/{AAAA}/{MM}`.

| Origen | Datos disponibles | Brecha / regla |
|---|---|---|
| Wix Stores Catalog V3: Products, Variants, InventoryItems y Orders | IDs de producto/variante/inventory item, SKU, disponibilidad/cantidad y líneas de pedido según APIs nativas. | Wix Stores gobierna catálogo e inventario nativo. Capturar eventos/snapshots disponibles sin duplicar catálogo en CMS propio. |
| `ComplementosCatalogo` | Campos de catálogo propio como `sku`, `addonId`, nombre, precio y atributos fiscales/comerciales. | Es catálogo, no ledger de movimientos de stock. |
| Movimientos de stock propios | No se ha identificado ledger propio de entradas, ajustes, mermas o recuentos en el código/esquema inspeccionados. | **[Sin productor identificado]** para movimientos propios. No inventar eventos de stock ni inferir movimientos desde cambios de catálogo. |

### G. Registro horario laboral

**Destino raw:** `07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw/{AAAA}/Registros_Horarios_Mensuales/{MM}`. ACL laboral separada obligatoria.

| Origen | Campos relevantes | Estado |
|---|---|---|
| `RegistrosHorariosStaff` | Identidad staff/member y workplace; ID del registro; tipo de evento; fuente; timestamp; fecha laboral/mes/zona; entrada/salida/pausas; minutos; ajustes y aprobaciones; dispositivo; firma/hash; hash anterior; versión y `traceId`. | Esquema documentado; `WRITES_ENABLED=false` en configuración actual. El writer permanece cerrado. El bug/ausencia de `previousRecordHash` debe resolverse antes de habilitar encadenamiento. |
| `ConfigRegistroJornada` | Configuración referenciada por inventario/documentación previa. | Esquema campo-a-campo no refrescado en el diccionario consultado; no inventar campos. |

No derivar fichajes desde la agenda ni desde reservas. La exportación laboral requiere comprobar finalidad, minimización, identidad, ACL efectiva, conservación y acceso restringido antes de activar escrituras.

### H. Fuentes operativas RAW en la raíz 08

| `sourceDomain` | Ruta relativa mensual | Origen candidato / enlaces explícitos |
|---|---|---|
| `bookings` | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas/{AAAA}/{MM}` | Bookings V2 y registros propios `CitasF2`; enlazar bookingId, serviceId/resourceId y revisión cuando existan. `ServiciosCatalogo` aporta catálogo, no evento de reserva. |
| `orders` | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos/{AAAA}/{MM}` | Wix eCommerce Orders / Wix Stores Orders y referencias `TransaccionesTPV.orderId`. Mantener cada pedido y revisión por separado. |
| `payments` | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/03_Pagos_Transacciones/{AAAA}/{MM}` | Order Transactions y eventos de pago propios si están persistidos; enlazar payment/transaction/order IDs disponibles. |
| `tpv` | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/04_TPV/{AAAA}/{MM}` | `TransaccionesTPV` y eventos TPV lógicos; conservar venta, líneas, pagos, Ticket X/Z y auditoría como hechos distintos cuando haya registro fuente. |
| `cash` | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/05_Caja_Movimientos/{AAAA}/{MM}` | `MovimientosCaja`; `CajaActual` es snapshot auxiliar. |
| `refunds` | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/06_Devoluciones_Reembolsos/{AAAA}/{MM}` | Refunds nativos de eCommerce y registros propios de devolución; enlazar refundId, transactionId y orderId. No inferir factura rectificativa si no existe. |
| `invoices` | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/07_Facturas/{AAAA}/{MM}` | Facturas/documentos originales y registros fiscales relacionados; conservar ledger AEAT y evidencia de transporte por separado. |
| `documents` | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/{AAAA}/{MM}` | Bytes originales de XML/PDF/adjuntos, solo cuando exista fuente documental real. Hash sobre bytes originales y read-back. |
| `inventory` | `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/{AAAA}/{MM}` | Fuentes Stores Catalog V3 y movimientos reales si están disponibles; no hay ledger propio de movimientos identificado. |
| `labor` | `07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw/{AAAA}/Registros_Horarios_Mensuales/{MM}` | `RegistrosHorariosStaff`; writer deshabilitado y ACL separada como gate. |

Las diez rutas anteriores pertenecen al resolvedor documentado en `RAW-SOURCE-MONTHLY-ROUTING.md`. El resolvedor es lógico/puro: no crea carpetas, no escribe archivos y no acredita que el writer esté desplegado.

## 7. Reglas de fecha y partición

- Particionar exclusivamente por `occurredAt`, la fecha/hora del hecho declarada por la fuente.
- Si la fuente proporciona `timeZone`, calcular año/mes en esa zona IANA; si no, conservar el año/mes representado por el timestamp ISO con offset, sin inventar zona.
- `recordedAt` y `exportedAt` nunca sustituyen `occurredAt`.
- Rechazar timestamps ambiguos, imposibles o sin offset.
- El mes se expresa con dos dígitos `MM`.
- No crear carpetas de forma implícita como efecto de un webhook; el provisionamiento requiere operación controlada y autorización.

## 8. Brechas de enlace y gates de aceptación

| ID | Brecha | Condición de cierre |
|---|---|---|
| LNK-01 | `RawSourceOutbox`: provisión CMS, esquema live e índices no acreditados. | Leer Wix Data Collections API; cotejar campos, tipos, permisos e índices; no asumir que policy equivale a colección existente. |
| LNK-02 | `AeatFiscalLedger` y `AeatFiscalOutbox`: existencia/esquema live pendientes de lectura actual. | Read-back de colecciones, permisos e índices; mantener la barrera fiscal actual. |
| LNK-03 | Diccionario CMS incompleto para `EventosEconomicos`, `ConfigRegistroJornada`, `LogsAuditoria` y `ConfiguracionSistema`. | Refrescar esquema desde Wix Data Collections API y enlazar los consumidores reales. |
| LNK-04 | Configuración fiscal singleton en `MapaStaff` no confirmada/poblada en el corte documentado. | Leer por ID exacto en CMS live; no crear ni poblar sin autorización explícita y datos fiscales confirmados. |
| LNK-05 | Raíces físicas `05` y `07` pendientes. | Provisionar sobre el Drive ID exacto de `MarianMadrid_RegistroFiscal`; read-back de carpeta e ID; no usar endpoint path-based ambiguo que pueda escribir en biblioteca `Documentos`. |
| LNK-06 | ACL gestoría, app y laboral no acreditadas extremo a extremo. | Matriz ACL con identidades reales; verificar lectura raw, escritura solo derivados y aislamiento laboral. |
| LNK-07 | Writer raw, idempotencia y recibo de entrega no acreditados en Runtime. | E2E sintético Wix → Graph → SharePoint → read-back SHA-256, incluyendo timeout, duplicado, conflicto y recuperación. |
| LNK-08 | Documentos binarios/originales: captura byte-a-byte y read-back no probados. | Prueba de hash preenvío/postlectura y verificación de metadatos/versión. |
| LNK-09 | Inventario sin productor de movimientos propio identificado. | Identificar API/evento nativo o aprobar un productor separado; no fabricar movimientos desde snapshots de catálogo. |
| LNK-10 | Jornada con writer deshabilitado y ACL separada pendiente. | Corregir cadena de integridad, validar concurrencia/idempotencia, retención y permisos antes de habilitar. |
| LNK-11 | Facturas recibidas sin productor Wix identificado. | Definir canal de recepción original y custodia documental; registrar procedencia y bytes. |
| LNK-12 | Contrato raw no incorpora hashes en el sobre; hash/entrega pertenecen al transporte. | Mantener separación; definir y probar manifiesto técnico versionado sin mutar el payload. |
| LNK-13 | [Corregido en código, pendiente CI/Runtime] El writer reserva en Wix CMS antes de que el transporte Graph compruebe `EXTERNAL_INTEGRATION_READ_ONLY`. | `writeRawSourceEvent()` consulta ahora la bandera global antes de delegar al core; con la bandera activa devuelve `NOT_QUEUED` sin validar/reservar ni invocar transporte. Pruebas negativas comprueban cero reserva/cero transporte y que los adapters no pueden anular el gate. Runtime sigue pendiente. |

### Criterio de aceptación de cada dominio

Un dominio solo se considera enlazado cuando se dispone de: origen autoritativo identificado; payload y campos reales cotejados; ID/revisión/timestamp de origen; minimización aprobada; esquema raw versionado; ruta allowlisted; outbox provisionada y protegida; permiso mínimo; entrega create-only; read-back/hash coincidente; prueba de duplicado y timeout incierto; evidencia Runtime fechada. Un documento de diseño, un test unitario o CI offline no satisfacen por sí solos estos gates.

## 9. Seguridad, privacidad y cumplimiento

- No almacenar PAN/CVV, secretos, tokens, contraseñas ni certificados privados.
- No exportar datos personales por defecto; aplicar minimización por finalidad y control de acceso.
- La raíz laboral necesita ACL separada; no habilitarla junto con el resto de dominios.
- No presentar SharePoint como sistema oficial AEAT, SIF/Veri*Factu, libro legalizado ni registro horario legalmente validado.
- No declarar WORM/inmutabilidad sin comprobar controles efectivos de versionado, retención, Records Management, auditoría y eliminación en el tenant.
- La integración permanece bloqueada hasta autorización expresa y superación de gates; ningún cambio documental modifica `EXTERNAL_INTEGRATION_READ_ONLY`.

## 10. Referencias de implementación

| Recurso | Función |
|---|---|
| `src/backend/rawSource/rawEnvelope.js` | Constructor del sobre raw v1 y clave técnica del evento. |
| `src/backend/internalConfig.js` | Nombres canónicos de colecciones CMS, incluida `RawSourceOutbox`, y bandera `EXTERNAL_INTEGRATION_READ_ONLY`. |
| `src/backend/exports/rawSourceWriter.js` | Frontera pública del writer; aplica el gate read-only antes de cualquier reserva. |
| `src/backend/exports/rawSourceWriterCore.js` | Implementación interna de reserva idempotente, transporte y recibo; no debe ser llamada por productores directamente. |
| `src/backend/dataAccessPolicy.js` | Validaciones de inserción, append-only a nivel de aplicación y reglas de colecciones. |
| `docs/ESQUEMA_CMS.md` | Esquema físico documentado de colecciones Wix. |
| `docs/architecture/ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md` | Decisión de custodia raw y separación de derivados. |
| `docs/architecture/RAW-SOURCE-EIGHT-ROOT-MAP.md` | Mapa lógico de ocho raíces y estado físico. |
| `docs/architecture/RAW-SOURCE-EVENT-CONTRACTS.md` | Contrato común y reglas por dominio. |
| `docs/architecture/RAW-SOURCE-OUTBOX-CMS-CONTRACT.md` | Campos, idempotencia, reserva y recibo de la colección RAW. |
| `docs/operations/SHAREPOINT-RAW-QA-PROVISIONING.md` | Evidencia de provisión física del árbol QA y ausencia de la colección CMS. |
| `docs/architecture/RAW-SOURCE-MONTHLY-ROUTING.md` | Allowlist de rutas y partición mensual. |
| `docs/architecture/SHAREPOINT-REAL-ARCHITECTURE.md` | Arquitectura física, permisos y estado de capacidades. |
| `docs/STATE-NOW.md` | Estado operativo vigente; prevalece para SHA, ejecución y bloqueos. |

## 11. Mantenimiento

Actualizar esta matriz cuando cambie el esquema CMS, el contrato raw, las rutas, los permisos o la topología física. No duplicar aquí el estado operativo ni las métricas de CI: enlazar `STATE-NOW.md` y las auditorías fechadas. Toda modificación de contrato debe incluir versión, migración/compatibilidad, tests y revisión del impacto en cada dominio.
