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


## 6. Estado de provisión Wix — 2026-12-12

La provisión se ejecutó en el sitio `188bed94-177c-4bc9-a9f0-35080d874f3e`. Wix devolvió `AeatFiscalLedger` con 20 campos y `AeatFiscalOutbox` con 29 campos. Las definiciones de colección devolvieron ADMIN para las cuatro operaciones; el endpoint Data Permissions se ajustó y releyó con PRIVILEGED para read/insert/update/remove en ambas. No se insertó ningún item ni se creó `CONFIG_SISTEMA_FISCAL`.

Wix informa `indexLimits`: 3 regulares, 1 único y 4 totales por colección. Se crearon un índice único y dos regulares por colección; los seis devolvieron `BUILDING` en la última lectura. La secuencia del Ledger conserva su lock backend; el índice único de `sequenceNumber` no se puede añadir con el límite de un índice único por colección. No marcar índices como activos hasta read-back `ACTIVE`.

El flag `AEAT_TPV_FISCAL_WRITES_ENABLED` permanece `false`. No se habilitó gateway/worker/cron, no hubo firma ni envío AEAT. La provisión estructural no es una certificación AEAT ni una autorización de escrituras fiscales.

