# Provisioning CMS AEAT — pendiente de aplicar

**Estado:** estructura CMS provisionada parcialmente en Wix el 2026-12-12; sin registros ni configuración fiscal. Índices personalizados en BUILDING; no habilitar writers.  
**Comprobación anterior:** 2026-12-11, inventario GET-only con 42 colecciones y sin los IDs AEAT. **Actualización:** 2026-12-12, ambas colecciones creadas en el siteId QA/Draft; verificar estado de índices y entorno antes de insertar datos.

Las colecciones ya existen, pero no hacen operativo el puente: índices en BUILDING, no hay items/configuración, el writer TPV está cerrado y no se ha probado runtime. No insertar datos ni habilitar writers hasta superar los gates documentados al final.

## 1. AeatFiscalLedger

**Uso:** SSOT append-only de los registros fiscales. Solo backend; sin lectura/escritura desde frontend.

| Campo | Tipo Wix propuesto | Obligatorio | Regla |
|---|---|---:|---|
| `_id` | ID de colección | Sí | ID determinista generado por el writer |
| `environment` | TEXT | Sí | Literal `TEST_EXTERNAL` |
| `recordType` | TEXT | Sí | `ALTA` o `ANULACION` |
| `sequenceNumber` | NUMBER | Sí | Entero positivo, secuencia bajo lock |
| `transactionId` | TEXT | Sí | Identificador TPV inmutable |
| `numSerie` | TEXT | Sí | Serie/número fiscal |
| `ledgerRecordId` | TEXT | Sí | Correlación ledger/outbox |
| `previousRecordHash` | TEXT | Sí | Vacío solo para secuencia 1; SHA-256 en hexadecimal en el resto |
| `recordHash` | TEXT | Sí | SHA-256 hexadecimal |
| `snapshotHash` | TEXT | Sí | SHA-256 hexadecimal |
| `payloadHash` | TEXT | Sí | SHA-256 hexadecimal del fragmento XML exacto |
| `snapshot` | OBJECT | Sí | Snapshot fiscal inmutable |
| `aeatHashFields` | OBJECT | Sí | Campos canónicos usados para la huella AEAT |
| `payloadXml` | TEXT | Sí | Fragmento XML RegistroAlta/RegistroAnulacion inmutable |
| `generatedAt` | DATETIME | Sí | Fecha de generación |
| `createdAt` | DATETIME | No | Fecha CMS normalizada por hook |
| `traceId` | TEXT | No | Correlación operativa |

Hooks existentes en código: `AeatFiscalLedger_beforeInsert` valida el contrato y normaliza fechas; `beforeUpdate` y `beforeRemove` bloquean cambios y borrados.

## 2. AeatFiscalOutbox

**Uso:** estado técnico de transporte y reconciliación, separado del ledger fiscal. Solo backend.

| Campo | Tipo Wix propuesto | Obligatorio | Regla |
|---|---|---:|---|
| `_id` | ID de colección | Sí | ID determinista |
| `environment` | TEXT | Sí | Literal `TEST_EXTERNAL` |
| `transactionId` | TEXT | Sí | Inmutable |
| `numSerie` | TEXT | Sí | Inmutable |
| `ledgerRecordId` | TEXT | Sí | Inmutable; vínculo al ledger |
| `payloadHash` | TEXT | Sí | SHA-256 hexadecimal; inmutable |
| `deliveryStatus` | TEXT | Sí | PENDING/SENDING/RETRYABLE_ERROR/DELIVERED/TERMINAL_ERROR |
| `deliveryAttempts` | NUMBER | Sí | Entero no decreciente; inicial 0 |
| `retryCount` | NUMBER | Sí | Entero no decreciente; inicial 0 |
| `consultationStatus` | TEXT | Sí | NOT_REQUESTED/PENDING/CONSULTED/ERROR |
| `createdAt` | DATETIME | No | Fecha de creación |
| `nextAttemptAt` | DATETIME | No | Fecha de próximo intento técnico |
| `lastAttemptAt` | DATETIME | No | Fecha del último intento |
| `lastErrorCode` | TEXT | No | Código normalizado, sin XML ni secretos |
| `traceId` | TEXT | No | Correlación |

Campos explícitos del puente Wix (prefijo permitido por `dataAccessPolicy.js`):

| Campo | Tipo Wix propuesto | Contenido |
|---|---|---|
| `aeatResponseGatewayJobId` | TEXT | ID del trabajo REG_FACTU en Render |
| `aeatResponseTransportStatus` | TEXT | Estado técnico del transporte |
| `aeatResponsePayloadHash` | TEXT | Hash del payload aceptado por gateway |
| `aeatResponseStatus` | TEXT | Estado AEAT normalizado |
| `aeatResponseSummary` | OBJECT | Resumen XSD validado y CSV AEAT de la remisión; el CSV es inmutable tras su primera persistencia; sin XML completo ni descripciones libres |
| `aeatResponseActor` | TEXT | USER/MEMBER o WIX_SYSTEM_CRON |
| `aeatResponseConsultaGatewayJobId` | TEXT | ID del trabajo ConsultaLR |
| `aeatResponseConsultaTransportStatus` | TEXT | Estado técnico de ConsultaLR |
| `aeatResponseConsultaStatus` | TEXT | Resultado AEAT de ConsultaLR |
| `aeatResponseConsultaSummary` | OBJECT | Resumen de reconciliación validado |
| `aeatResponseConsultaActor` | TEXT | USER/MEMBER o WIX_SYSTEM_CRON |

Hooks existentes en código: insert exige PENDING, intentos cero y vínculo/hash; update conserva inmutables los identificadores y hashes, aplica transiciones de estado y bloquea borrado. Una salida de TERMINAL_ERROR a DELIVERED solo se admite cuando `consultationStatus=CONSULTED`.

## 3. Índices requeridos

- `AeatFiscalLedger`: índice único por `transactionId`; índices regulares por `sequenceNumber` y `ledgerRecordId`. Wix permite como máximo 1 índice único por colección; la unicidad de secuencia depende del lock y validación backend, no de un segundo índice único.
- `AeatFiscalOutbox`: índice único por `ledgerRecordId`; índice compuesto por `transactionId` + `numSerie`; índice por `deliveryStatus` + `consultationStatus` para el barrido operativo.
- No se debe permitir duplicar un registro fiscal para el mismo `transactionId` ni una outbox por `ledgerRecordId`.

La unicidad de la secuencia se protege mediante el lock de ledger en backend y la validación de secuencia. El índice regular acelera la consulta, pero no impone unicidad a nivel de base de datos. La concurrencia y cualquier writer alternativo deben permanecer bloqueados y probarse.

## 4. Permisos y restricciones

- Permisos de colección: solo ADMIN/backend; nunca ANYONE ni SITE_MEMBER.
- Ledger: append-only; sin update ni delete.
- Outbox: sin delete; updates únicamente a campos mutables y transiciones validadas por hooks.
- No incluir XML completo ni certificados en campos de resumen o logs.
- No crear una colección separada para el ledger de Render: Postgres almacena trabajos técnicos cifrados; Wix conserva la SSOT fiscal.

## 5. Activación pendiente

La estructura CMS ya está creada; la activación funcional sigue bloqueada:
1. Confirmar con Wix el alcance Sandbox/Live de las definiciones de colección antes de insertar cualquier item. La creación por siteId no demuestra por sí sola que exista una capa CMS Sandbox separada.
2. Verificar permisos efectivos para administrador, colaborador/CMS editor, miembro, visitante y principal de aplicación. La API Data Permissions devolvió `PRIVILEGED`, que incluye administradores/colaboradores o roles con permisos especiales; no equivale por sí solo a una prueba de aislamiento exclusivo de backend.
3. Acreditar que los hooks `data.js` y la política DAL desplegados en Velo corresponden al SHA de GitHub.
4. Ejecutar pruebas de estructura/insert/read-back solo en Sandbox aislado, con fixtures sintéticos; comprobar append-only, idempotencia, concurrencia, fallo parcial y recuperación.
5. Mantener `AEAT_TPV_FISCAL_WRITES_ENABLED=false` hasta aprobación independiente del release fiscal.
6. No activar `syncAeatFiscalGateway`, worker, cron, signer ni remisión AEAT hasta validar certificado, mTLS, XSD, firma/hash/QR y reconciliación ConsultaLR.

**No se ha probado escritura de items. No asumir que la estructura está aislada de CMS Live sin confirmación explícita de Wix.**


## 6. Estado de provisión Wix — 2026-12-12

La provisión se ejecutó en el sitio `188bed94-177c-4bc9-a9f0-35080d874f3e`. Wix devolvió `AeatFiscalLedger` con 20 campos y `AeatFiscalOutbox` con 29 campos. Las definiciones de colección devolvieron ADMIN para las cuatro operaciones; el endpoint Data Permissions se ajustó y releyó con PRIVILEGED para read/insert/update/remove en ambas. No se insertó ningún item ni se creó `CONFIG_SISTEMA_FISCAL`.

Wix informa `indexLimits`: 3 regulares, 1 único y 4 totales por colección. Se crearon un índice único y dos regulares por colección; el GET posterior confirmó los seis índices personalizados en estado `ACTIVE`. La secuencia del Ledger conserva su lock backend; el índice único de `sequenceNumber` no se puede añadir con el límite de un índice único por colección.

El flag `AEAT_TPV_FISCAL_WRITES_ENABLED` permanece `false`. No se habilitó gateway/worker/cron, no hubo firma ni envío AEAT. La provisión estructural no es una certificación AEAT ni una autorización de escrituras fiscales.



## 7. Revalidación de solo lectura — 2026-12-31

Se reconsultó el sitio Wix **Marian Madrid Peluquería y Estética** (siteId `188bed94-177c-4bc9-a9f0-35080d874f3e`), que Wix identifica como **Published**. La inspección fue exclusivamente de lectura; no se insertaron ni actualizaron items, no se cambiaron permisos, esquemas, índices ni configuración.

### Resultado verificado

- El listado de colecciones devolvió **45** colecciones y confirmó `AeatFiscalLedger` y `AeatFiscalOutbox` como colecciones `NATIVE`.
- Ambas colecciones tienen revisión `2` y las definiciones esperadas por el contrato de ledger/outbox. `AeatFiscalLedger` devuelve 20 campos; `AeatFiscalOutbox`, 29.
- Permisos efectivos declarados en la definición de ambas: `read=ADMIN`, `insert=ADMIN`, `update=ADMIN`, `remove=ADMIN`.
- Los tres índices personalizados de cada colección están `ACTIVE`:
  - Ledger: único `transactionId`; regulares `ledgerRecordId` y `sequenceNumber`.
  - Outbox: único `ledgerRecordId`; compuestos `transactionId + numSerie` y `deliveryStatus + consultationStatus`.
- Conteo de items con lectura consistente: **0** en `AeatFiscalLedger` y **0** en `AeatFiscalOutbox`.

### Bloqueos que permanecen

1. **No se ha acreditado aislamiento QA del CMS.** El sitio que contiene las definiciones aparece como Published. La existencia de colecciones vacías no demuestra que sus operaciones estén aisladas de Live ni que Wix Sandbox aísle Wix Apps. No se insertarán fixtures en este sitio hasta acreditar un entorno de datos aislado.
2. **Cifrado de campos no activado en el esquema.** Wix devolvió `encrypted=false` en los campos inspeccionados, incluidos `snapshot`, `aeatHashFields`, `payloadXml` y los resúmenes de respuesta. Esto no demuestra por sí solo ausencia de cifrado de plataforma en reposo, pero sí que no está activada la opción de cifrado a nivel de campo. Antes de guardar datos fiscales, verificar garantías de cifrado/retención de Wix y decidir si se requiere cifrado de campo o minimizar/cifrar el payload antes de persistirlo.
3. **Hooks y ACL runtime sin prueba de despliegue.** Las definiciones ADMIN se han leído, pero no se ha podido correlacionar el código publicado de `data.js`/hooks y DAL con un SHA de GitHub ni ejecutar pruebas de permisos con visitante, miembro, colaborador y administrador.
4. **Secretos gateway ausentes en Wix.** La consulta de metadatos de Secrets Manager no devuelve `MM_AEAT_GATEWAY_URL` ni `MM_AEAT_GATEWAY_HMAC_SECRET`. No se leyeron valores de secretos.
5. **No hay escrituras QA.** El conteo cero confirma que no hay items; no acredita insert/read-back, append-only, idempotencia, concurrencia ni transiciones de outbox.

**Decisión:** estructura e índices quedan verificados; el gate de persistencia Wix Runtime sigue **NO-GO**. Mantener `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false` y no ejecutar cron ni writers hasta tener sitio/entorno QA realmente aislado, política de cifrado resuelta y hooks Runtime verificados.
