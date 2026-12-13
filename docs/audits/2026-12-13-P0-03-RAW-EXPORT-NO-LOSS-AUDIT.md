# P0-03 — Auditoría de transformación y pérdida de datos en exportadores

**Fecha:** 2026-12-13  
**Base:** main / 004a246ed87e14730f9a2bef4ba4aa7100775555  
**Alcance:** inspección estática de exportadores, serializador raw, outbox, Graph transport, schemas y tests; lectura Wix de la colección RawSourceOutbox. Sin escrituras.

## Resultado ejecutivo

**P0-03 — AUDITORÍA EJECUTADA; GATE NO SUPERADO (BLOCKED).**

El helper de sobre raw conserva la estructura JSON y los valores del payload en el recorrido sintético probado. Se corrigió la pérdida del signo de -0 y se alinearon los schemas de pagos/refunds con Wix Cashier. La inspección completa de rawSourceOutbox.js confirma que el adaptador ya mapea los campos obligatorios del CMS; el primer informe P0-03 afirmó lo contrario por una lectura incompleta y queda rectificado. El bloqueo real es:
1. no existe una prueba de insert/read-back del adaptador contra Wix Runtime/CMS (el latch read-only sigue activo);
2. el campo CMS payload es OBJECT sin cifrar y el adaptador anterior duplicaba allí el rawPayload; el cambio de esta revisión deja en ese campo solo un puntero técnico y conserva el payload completo en serialized, que sí está cifrado e inmutable;
3. los documentos binarios no pasan por la misma outbox ni por recuperación;
4. no hay productores conectados ni fixtures auténticos de Wix Runtime.

No se habilitó ninguna escritura ni se conectó un productor.

## 1. Inventario de rutas de exportación

| Ruta | Función | Clasificación | ¿Apta como raw? |
|---|---|---|---|
| rawEnvelope.js → rawSourceWriterCore.js → rawSourceOutbox.js → uploadAndVerifyRawSourceArtifact | Sobre JSON, reserva técnica, carga Graph y read-back SHA-256 | Captura raw prevista | Sí, tras insert/read-back sintético Wix y conexión de productores |
| uploadAndVerifyRawSourceBinaryArtifact | Carga binaria con hash de bytes y read-back | Transporte binario aislado | No como flujo completo: no hay outbox/reserva/recibo/recuperación binaria |
| exportContract.js → exportCore.js → integrationOutbox.js → uploadAndVerifySharePointPackage | Paquete contable C3 trimestral | Derivado, agregado y minimizado | **No** |
| exportService.web.js | WebMethods C3 de preparación/consulta/entrega | Orquestación de derivado | **No** |

## 2. Resultado del serializador raw JSON

Archivos:
- src/backend/rawSource/rawEnvelope.js
- src/backend/exports/rawSourceWriter.js
- src/backend/exports/rawSourceWriterCore.js
- src/backend/tests/rawSourceEnvelope.contract.test.mjs
- src/backend/tests/rawSourceWriter.test.mjs

Comportamiento comprobado por código/tests:
- rawPayload se conserva por referencia; el builder no lo clona ni proyecta.
- El sobre superior se congela superficialmente; el writer serializa inmediatamente después de construirlo y antes del primer await.
- Se preservan strings, booleanos, null, arrays y claves ausentes; el orden de arrays se conserva.
- Los objetos se serializan con claves ordenadas de forma determinista. Es canonicalización de representación JSON, no cambio de valores.
- Se rechazan ciclos, instancias no planas, undefined, huecos de arrays, NaN e Infinity; el rechazo es explícito y no se transforma el valor.
- Se valida el timestamp occurredAt como RFC 3339 con offset; no se convierte en el payload.
- Se detectó que JSON.stringify(-0) producía 0 y perdía el signo. Corregido en rawEnvelope.js: ahora serializa -0 como -0. Añadida prueba round-trip con Object.is.
- No se puede preservar la representación léxica original de números JSON que ya hayan sido parseados por el SDK Wix a Number; los importes que la API entrega como cadenas se conservan como cadenas. No se debe convertir una cadena monetaria a Number antes de rawPayload.

Límite:
- occurredAt es obligatorio en JSON Schema y en buildRawSourceEnvelope. Un evento sin timestamp fuente válido no se captura: se rechaza con error, sin fallback a la hora del worker. La cobertura de timestamps debe probarse con fixtures reales/sintéticos de cada productor antes de aprobar el dominio.
- Los schemas por dominio siguen validando solo el sobre; no definen todavía la forma interna del payload auténtico. Las fixtures existentes son estructurales y sintéticas, no capturas de Wix Runtime.

## 3. Outbox Wix CMS — mapping verificado y protección de payload

Lectura Wix REST de solo lectura, revalidada:
- Collection ID: RawSourceOutbox.
- Revision: 18.
- Collection type: NATIVE.
- Campos: 35.
- Items: 0 (Count con consistentRead).
- Campos obligatorios: recordType, contentChecksum, occurredAt, eventId, createdAt, environment, status, serialized, fileName, relativePath, sourceDomain, eventKey, eventType, idempotencyKey, schemaVersion y payload (OBJECT).
- attempt y transportItemId son opcionales e inmutables; se reservan para el recibo.
- serialized es TEXT, required, encrypted e immutable.
- payload es OBJECT, required y actualmente no encrypted.
- Collection metadata informa ADMIN para read/insert/update/remove; Get Permissions informa CMS_EDITOR para itemRead/itemInsert/itemUpdate/itemRemove. La diferencia de etiquetas queda pendiente de reconciliación.

**Rectificación de la primera revisión P0-03:** el módulo completo rawSourceOutbox.js sí implementa buildPhysicalFields() y mapea eventType, idempotencyKey, schemaVersion y payload. En la lectura inicial se inspeccionó una salida truncada y se concluyó erróneamente que faltaban. Además, el primer read-back mostraba revisión 16 con attempt/transportItemId required; el read-back posterior muestra revisión 18 con ambos opcionales. La implementación anterior ya suministraba attempt=0 y transportItemId vacío para reservas, y los valores reales en el recibo.

**Hallazgo real de privacidad:** buildPhysicalFields() copiaba envelope.rawPayload en el campo payload sin cifrar, además de conservar el sobre completo en serialized (cifrado e inmutable). Aunque no se perdían valores, se creaba una segunda copia sin protección de cifrado a nivel de campo.

**Corrección aplicada en esta revisión:**
- payload ahora contiene únicamente {storageField:"serialized", contentChecksum}; no contiene datos de cliente, fiscales ni el rawPayload.
- El payload completo y sin proyección permanece dentro de serialized, que es el campo cifrado e inmutable.
- Las reservas omiten attempt y transportItemId; los recibos incluyen attempt=1 y el Graph item ID real.
- Los tests comprueban que payload no contiene orderId ni raw source values y que serialized conserva el rawPayload completo.

El adaptador se prueba actualmente con memoryStore. Eso valida el objeto producido, pero no acredita un insert real de Wix CMS. No se intentó insertar porque EXTERNAL_INTEGRATION_READ_ONLY=true y no existe autorización para habilitar el writer; la colección sigue vacía.

**Control de reintentos pendiente:** markDelivered() y listPending() identifican únicamente el recibo _delivered_1 y escriben attempt=1. Una entrega que falla y se reintenta no deja un contador/recibo por cada intento. Esto no altera el payload fuente, pero sí impide una auditoría fiel de intentos de transporte; resolver antes de habilitar recuperación automática.

## 4. Transporte SharePoint JSON y binario

Archivos: src/backend/exports/sharePointGraph.js, src/backend/securityEngine.js y tests sharePointGraph.contract.test.mjs / rawSourceBinary.test.mjs.

JSON:
- Comprueba SHA-256 del serialized antes de solicitar Graph.
- Usa create-only (conflictBehavior=fail), no sobrescribe.
- Ante conflicto lee el mismo item; solo informa éxito si el read-back coincide en SHA-256.
- Verifica que el site/drive coinciden con la biblioteca configurada y exige carpeta física preexistente bajo el allowlist QA.
- EXTERNAL_INTEGRATION_READ_ONLY y el flag sintético bloquean la llamada antes de habilitar una entrega real.

Binario:
- hashSHA256Bytes opera sobre Uint8Array/ArrayBuffer sin conversión a texto.
- Upload simple hasta 4 MiB y upload session para archivos mayores; los chunks se envían secuencialmente.
- El read-back usa arrayBuffer y compara SHA-256 sobre bytes.
- El filename y la ruta tienen validaciones y el destino se limita a rutas QA permitidas.

Brecha binaria:
- uploadAndVerifyRawSourceBinaryArtifact solo aparece en sharePointGraph.js y en tests; no existe un writer binario que reserve en outbox, cree recibo inmutable y permita recovery.
- sourceDocument del sobre contiene metadatos/referencia, no los bytes del PDF/XML.
- No se puede afirmar que facturas/documentos originales estén archivados por la ruta raw hasta integrar bytes, hash, reserva y recibo sin regenerar ni convertir el archivo.

## 5. Exportador C3 — transformaciones intencionadas; prohibido como raw

Archivos:
- src/backend/exports/exportContract.js
- src/backend/exports/exportCore.js
- src/backend/exports/exportService.web.js
- src/backend/exports/integrationOutbox.js
- src/backend/exports/sharePointGraph.js

El exportador C3 es deliberadamente derivado:
- normalizeRecord selecciona campos y descarta el resto de cada fila.
- requiredString recorta espacios.
- dateOnly/isoDate convierten fechas a formatos canónicos/UTC.
- toMinorUnits convierte importes a céntimos y redondea a unidad menor.
- toBasisPoints convierte tipos porcentuales a puntos básicos.
- normalizeSummary agrega conteos, totales, bases, cuotas y desglose de formas de pago.
- buildQuarterlyRegistryPackage ordena registros y genera un paquete minimizado con manifiesto/checksum.
- classifyExportRows solo admite filas marcadas como prueba sintética y clasifica el paquete SYNTHETIC_TEST.

Estas operaciones pueden ser correctas para un derivado de revisión contable, pero cambian la forma y el contenido disponible. C3 no puede ser el productor ni el fallback de fuentes atómicas. La ruta raw está separada y no importa fiscalAggregator ni exportContract en rawEnvelope/rawSourceWriterCore.

## 6. Cobertura de productores y tests

- Búsqueda GitHub: writeRawSourceEvent solo aparece en writer, core, documentación y tests; no hay consumidores de dominio.
- uploadAndVerifyRawSourceBinaryArtifact solo aparece en sharePointGraph y tests; no hay consumidor de producción.
- RawSourceOutbox contiene 0 items.
- El writer público devuelve RAW_WRITER_EXTERNAL_READ_ONLY mientras EXTERNAL_INTEGRATION_READ_ONLY=true.
- El core solo admite environment=synthetic-qa.
- rawSourceDomainSchemas.contract.test.mjs usa fixtures estructurales sintéticas y declara expresamente que no son payloads auténticos.
- rawSourceOutbox.test.mjs valida el adaptador contra un memoryStore, no contra Wix CMS.
- rawSourceBinary.test.mjs valida hash binario y chunk alignment, pero no la ruta completa binario → outbox → Graph → recibo → recovery.

Corrección de contrato incluida en esta tarea:
- Se añade WIX_CASHIER a la lista de sistemas aprobados.
- payments-envelope-1.0.0 y refunds-envelope-1.0.0 aceptan WIX_CASHIER.
- Se añade test explícito que impide que eventos Cashier válidos queden rechazados por el enum de origen.

## 7. Pruebas y seguridad

Pruebas estáticas/read-only:
1. Inspección de rawEnvelope, writer/core, outbox, recovery, Graph JSON/binario y C3.
2. Inspección de schemas y tests de los diez dominios.
3. Wix Get Data Collection + Get Permissions de RawSourceOutbox: revision 18, 35 campos, permisos descritos, 0 items; relectura confirmó serialized cifrado e immutable y payload no cifrado.
4. Wix Count Data Items con consistentRead: 0 items.
5. Búsqueda de referencias de los dos writers: sin productores de dominio ni consumidor binario.
6. Añadida prueba de round-trip para -0 y cobertura de WIX_CASHIER en pagos/refunds.

No se insertaron ni actualizaron items Wix, no hubo escrituras Graph/SharePoint ni flujos Power Automate, y no se cambiaron permisos. Se intentó un PATCH de metadatos de campo para cifrar payload, pero Wix lo rechazó (400 WDE0075); una lectura posterior confirmó que la revisión seguía en 18 y payload permanecía sin cifrar. No se consultaron valores de registros personales/fiscales ni documentos de clientes.

## 8. Acciones necesarias para superar el gate

1. Ejecutar una prueba de insert/read-back del adaptador contra Wix CMS en un entorno sintético aislado, sin abrir el writer comercial ni el gate global; validar el schema revision 18 y permisos efectivos.
2. Mantener payload como puntero técnico no sensible mientras no se pueda cifrar el campo OBJECT; conservar el rawPayload íntegro exclusivamente en serialized cifrado.
3. Integrar archivos binarios con su propia reserva/recibo/recovery o una outbox binaria compatible; SHA-256 siempre sobre bytes originales.
4. Obtener fixtures auténticas de Wix Runtime para Bookings, Orders, Cashier payments/refunds, TPV, inventory, invoices y labor; comparar payload completo antes/después.
5. Resolver la política para eventos sin occurredAt fuente sin inventar timestamp; no usar hora de exportación como occurredAt.
6. Añadir ledger de intentos de entrega (no solo el recibo _delivered_1) y probar en entorno sintético aislado: concurrencia, duplicado, timeout incierto, reintento, read-back JSON/binario, checksum mismatch y recibo.
7. Mantener el exportador C3 como derivado separado y mantener todos los gates de producción cerrados.

**Conclusión:** el serializador raw JSON está orientado a no transformar y se ha corregido el caso -0. El mapping de outbox coincide estructuralmente con los campos obligatorios del schema observado y el rawPayload ya no se duplica en el campo no cifrado. Aun así, no existe cadena de custodia end-to-end demostrada: falta insert/read-back Runtime, el binario no tiene outbox/recovery y no hay productores ni fixtures auténticas. P0-03 sigue BLOCKED hasta cerrar los puntos 1–6.


## Latest live read-back — revision 19 and privileged item permissions (2026-12-13)

This addendum supersedes the revision-18 / CMS_EDITOR read-back above:
- RawSourceOutbox is revision 19, 35 fields, zero records.
- serialized is encrypted and immutable; payload is unencrypted and contains only a technical pointer plus checksum. The current main adapter preserves the original rawPayload only inside serialized.
- attempt and transportItemId are optional, immutable receipt-only fields.
- itemRead/itemInsert/itemUpdate/itemRemove now read back as PRIVILEGED with no special permissions. This policy was tightened from CMS_EDITOR; no item records were inserted, updated or removed.
- The current adapter's mapping and privacy change are covered by offline tests; no Wix Runtime insert/read-back has been performed.

The remaining P0-03 blockers are unchanged: no binary outbox/recovery, no producers, no authentic Wix Runtime fixtures, no attempt ledger per delivery retry, no app-only target proof and no E2E. Keep EXTERNAL_INTEGRATION_READ_ONLY=true.
