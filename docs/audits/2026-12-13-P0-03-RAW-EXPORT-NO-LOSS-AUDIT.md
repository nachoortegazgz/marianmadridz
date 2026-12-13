# P0-03 — Auditoría de transformación y pérdida de datos en exportadores

**Fecha:** 2026-12-13  
**Base:** main / 004a246ed87e14730f9a2bef4ba4aa7100775555  
**Alcance:** inspección estática de exportadores, serializador raw, outbox, Graph transport, schemas y tests; lectura Wix de la colección RawSourceOutbox. Sin escrituras.

## Resultado ejecutivo

**P0-03 — AUDITORÍA EJECUTADA; GATE NO SUPERADO (BLOCKED).**

El helper de sobre raw conserva la estructura JSON y los valores del payload en el recorrido sintético probado. Se corrigió una pérdida concreta del signo de -0 y se alinearon los schemas de pagos/refunds con Wix Cashier. Sin embargo, no puede certificarse una ruta completa sin pérdida porque:
1. el adaptador de outbox no cumple el schema físico actual de Wix CMS;
2. los documentos binarios no pasan por la misma outbox ni por recuperación;
3. no hay productores conectados ni fixtures auténticos de Wix Runtime;
4. el writer sigue bloqueado por el latch read-only y limitado a synthetic-qa.

No se habilitó ninguna escritura ni se conectó un productor.

## 1. Inventario de rutas de exportación

| Ruta | Función | Clasificación | ¿Apta como raw? |
|---|---|---|---|
| rawEnvelope.js → rawSourceWriterCore.js → rawSourceOutbox.js → uploadAndVerifyRawSourceArtifact | Sobre JSON, reserva técnica, carga Graph y read-back SHA-256 | Captura raw prevista | Sí, una vez corregido el contrato físico de outbox y conectados productores |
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

## 3. Outbox Wix CMS — incompatibilidad física confirmada

Lectura Wix REST de solo lectura:
- Collection ID: RawSourceOutbox.
- Revision: 16.
- Collection type: NATIVE.
- Campos: 35.
- Items: 0 (Count con consistentRead).
- Collection metadata: permisos ADMIN para read/insert/update/remove.
- Get Permissions: CMS_EDITOR para itemRead/itemInsert/itemUpdate/itemRemove. La diferencia de etiquetas debe reconciliarse.

Campos físicos obligatorios relevantes: recordType, contentChecksum, occurredAt, eventId, attempt, transportItemId, createdAt, environment, status, serialized, fileName, relativePath, sourceDomain, eventKey, eventType, idempotencyKey, schemaVersion y payload (OBJECT).

El adaptador actual de rawSourceOutbox.js no satisface ese contrato:
- reserveEvent omite attempt, transportItemId, eventType, idempotencyKey, schemaVersion y payload.
- Usa eventKey pero no mapea idempotencyKey; almacena serialized pero no aporta payload OBJECT.
- markDelivered aporta transportItemId y attempt, pero sigue omitiendo los demás campos obligatorios.
- El modelo de dos filas inmutables (reserva + recibo) no coincide con los campos obligatorios físicos que exigen transportItemId y attempt también para la reserva.
- Las pruebas de rawSourceOutbox.test.mjs usan un memoryStore; no prueban el schema real Wix.

Por tanto, el adaptador actual no puede declararse compatible con la colección física. No se hizo un insert de prueba porque el latch read-only está activo y la incompatibilidad ya es visible en el contrato. No rellenar campos con IDs falsos ni alterar silenciosamente el payload para satisfacer el CMS.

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
3. Wix Get Data Collection + Get Permissions de RawSourceOutbox: revision 16, 35 campos, permisos descritos, 0 items.
4. Wix Count Data Items con consistentRead: 0 items.
5. Búsqueda de referencias de los dos writers: sin productores de dominio ni consumidor binario.
6. Añadida prueba de round-trip para -0 y cobertura de WIX_CASHIER en pagos/refunds.

No se hicieron inserts/updates Wix, escrituras Graph/SharePoint, flujos Power Automate ni cambios de permisos. No se consultaron valores de registros personales/fiscales ni documentos de clientes.

## 8. Acciones necesarias para superar el gate

1. Acordar y desplegar en entorno de desarrollo el schema físico de outbox que corresponda al modelo append-only; crear un test de contrato contra los campos reales, no solo memoryStore.
2. Implementar mapping explícito de eventKey/idempotencyKey, payload/serialized, schemaVersion, eventType, attempts y receipt, sin fabricar IDs ni mutar rawPayload.
3. Integrar archivos binarios con su propia reserva/recibo/recovery o una outbox binaria compatible; SHA-256 siempre sobre bytes originales.
4. Obtener fixtures auténticas de Wix Runtime para Bookings, Orders, Cashier payments/refunds, TPV, inventory, invoices y labor; comparar payload completo antes/después.
5. Resolver la política para eventos sin occurredAt fuente sin inventar timestamp; no usar hora de exportación como occurredAt.
6. Probar en entorno sintético aislado: concurrencia, duplicado, timeout incierto, reintento, read-back JSON/binario, checksum mismatch y recibo.
7. Mantener el exportador C3 como derivado separado y mantener todos los gates de producción cerrados.

**Conclusión:** el serializador raw JSON está sustancialmente orientado a no transformar y se ha corregido el caso -0. No existe aún una cadena de custodia raw end-to-end válida: el outbox físico no coincide con el adaptador, el binario no tiene outbox y no hay productores conectados. P0-03 no puede marcarse PASS hasta cerrar los puntos 1–6.
