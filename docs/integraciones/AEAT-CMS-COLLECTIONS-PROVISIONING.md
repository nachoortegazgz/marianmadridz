# Provisioning CMS AEAT — pendiente de aplicar

**Estado:** contrato de colección preparado; no aplicado al sitio Wix.  
**Comprobación:** 2026-12-11, consulta de solo lectura a Wix Data Collections API `GET /v2/collections` sobre el sitio Marian Madrid. La respuesta devolvió 42 colecciones y no incluyó los IDs `AeatFiscalLedger` ni `AeatFiscalOutbox`.

No crear ni modificar estas colecciones sin autorización expresa para cambiar el CMS del sitio. El código de ledger y gateway depende de ambas; por tanto, el puente no es operativo mientras falten.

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

- `AeatFiscalLedger`: índice único por `transactionId`; índice único por `sequenceNumber`; índice por `ledgerRecordId`.
- `AeatFiscalOutbox`: índice único por `ledgerRecordId`; índice compuesto por `transactionId` + `numSerie`; índice por `deliveryStatus` + `consultationStatus` para el barrido operativo.
- No se debe permitir duplicar un registro fiscal para el mismo `transactionId` ni una outbox por `ledgerRecordId`.

La unicidad de la secuencia también se protege mediante el lock de ledger en backend; el índice evita corrupción por concurrencia o escrituras ajenas al writer.

## 4. Permisos y restricciones

- Permisos de colección: solo ADMIN/backend; nunca ANYONE ni SITE_MEMBER.
- Ledger: append-only; sin update ni delete.
- Outbox: sin delete; updates únicamente a campos mutables y transiciones validadas por hooks.
- No incluir XML completo ni certificados en campos de resumen o logs.
- No crear una colección separada para el ledger de Render: Postgres almacena trabajos técnicos cifrados; Wix conserva la SSOT fiscal.

## 5. Activación pendiente

1. Autorizar expresamente la provisión de estas dos colecciones en el CMS Wix correspondiente.
2. Crear campos e índices y verificar permisos.
3. Ejecutar una comprobación de esquema de solo lectura desde Wix API.
4. Ejecutar pruebas Runtime/Preview en entorno sandbox; no usar CMS Live.
5. Solo después, activar el job `syncAeatFiscalGateway` en `jobs.config` y probar la integración end-to-end.

**No aplicar este contrato al CMS Live sin autorización expresa.**
