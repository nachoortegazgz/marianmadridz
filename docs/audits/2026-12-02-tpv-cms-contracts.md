# Auditoría TPV — inicialización y contratos CMS

**Fecha:** 2026-12-02  
**Sitio:** Marian Madrid Peluquería y Estética  
**Site ID:** `188bed94-177c-4bc9-a9f0-35080d874f3e`  
**Estado Wix:** Published · Editor clásico · Velo habilitado · Europe/Madrid · EUR

## 1. Estado real de colecciones

Lectura Wix REST con `consistentRead=true`; no se han insertado, actualizado ni eliminado items.

| Colección | Items | Revisión CMS | Estado |
|---|---:|---:|---|
| `CajaActual` | 0 | 20 | Singleton aún no inicializado |
| `MovimientosCaja` | 0 | 114 | Ledger vacío |
| `TransaccionesTPV` | 0 | 8 | Sin intents TPV; `operatorResourceId` opcional para Wix USER |
| `HistoricoCierresZ` | 1 | 47 | Un cierre QA simulado conservado |
| `ControlOperativo` | 104 | 95 | Controles, evidencias y compensaciones |

El cierre conservado tiene `closingStatus=SIMULATED`, `closingType=Z_SIMULATED` y `recordDomain=TPV_CUSTOM_QA`. No se ha modificado.

## 2. CajaActual: inicializador

[Verificado en código] `initializeTpvCaja()` adquiere `withCajaActualProjectionLock`, consulta el singleton fijo, inserta solo si no existe y realiza read-back antes de devolver éxito. La caja queda `CERRADA`, importes/contadores en cero, objetos vacíos, array vacío y campos operativos/fiscales no aplicables a null.

La auditoría de campos detectó nueve campos de negocio ausentes del bootstrap anterior: `recordNature`, `closedBy`, `cierreZReference`, `differenceReason`, `fiscalText`, `verifactuReference`, `verificationQr`, `ticketXControlReference` y `snapshotUpdatedAt`. El bootstrap ahora los incluye con defaults tipados. El contrato de test compara los 79 campos de negocio de la colección; los cuatro campos de sistema los gestiona Wix.

[No comprobado] El inicializador no se ha ejecutado en Runtime: la integración Wix REST no puede invocar el WebMethod backend y no se ha insertado el singleton directamente por REST.

## 3. SESSION_OPEN: autorización y persistencia

[Verificado en código] `abrirSesionCaja` ejecuta `resolveTpvContext(traceId)` antes de `initializeTpvCaja(traceId)`. También exige `expectedSessionId` de la previsualización y `openingCash` válido. Después inicializa, adquiere lock de sesión y registra sesión, movimiento físico y auditoría.

**Corrección del diagnóstico de identidad:** el estado Bookings V2 `DISCONNECTED` no bloquea por sí solo a un colaborador Wix `USER` con rol ADMIN; el contexto backend admite esa identidad sin resource Bookings. Una identidad Wix `MEMBER` sí requiere un único vínculo válido en `MapaStaff`, con `memberId`, `resourceId` GUID y rol canónico autorizado. La identidad efectiva no se puede inferir de los estados de los perfiles de personal: debe comprobarse en Runtime autenticado. No simular operadores ni relajar guards.

[Verificado en código, PR #880 integrada] Antes de devolver SUCCESS, `abrirSesionCaja` relee:
- Sesión virtual por `sessionId`, estado `ABIERTA` e importe en céntimos.
- Movimiento físico por `idempotencyKey`, tipo `APERTURA`, sesión, importe y método `EFECTIVO`.
- Auditoría por `dedupeKey`, acción `APERTURA_CAJA`, entidad y `movementId`.
- Snapshot canónico por `projectionStatus=CANONICAL`, `cashRegisterStatus=ABIERTA` y `sessionId`.

Si cualquiera de esas comprobaciones falla, devuelve `TPV_SESSION_OPEN_READBACK_INCOMPLETE`, con `outcomeUnknown` y `requiresReconciliation`; no informa SUCCESS.

[No comprobado] La ejecución Runtime autenticada no se ha realizado. No se ha inicializado la caja ni abierto una sesión.

## 4. ControlOperativo: datos y contratos

[Ejecutado en Wix REST] Los 104 registros cumplen los cuatro campos obligatorios de colección: `controlType`, `dedupeKey`, `traceId` y `payload` objeto. Los DATETIME REST se devuelven como `{"$date":"..."}`; el análisis de fechas los interpreta correctamente.

Distribución observada:

| controlType | Registros |
|---|---:|
| TPV_TEST_RUN | 13 |
| WEBHOOK_EVENT | 19 |
| WEBHOOK_CLAIM | 37 |
| DAYS_CACHE | 7 |
| RATE_LIMIT | 5 |
| SLOT_LOCK | 9 |
| IDEMPOTENCY | 6 |
| TPV_FUNCTIONAL_TEST | 5 |
| COMPENSATION | 3 |

Nueve filas contienen campos raíz retirados:
- Seis `WEBHOOK_CLAIM` terminales `COMPLETED` mantienen `ownerToken` y aliases legacy en payload.
- Tres `TPV_TEST_RUN` de evidencia QA mantienen `recordNature`; uno es un hallazgo QA abierto y dos son evidencias completadas.

Se conservan sin migración ni borrado. Los writers actuales usan `traceId` como fencing token y no emiten `ownerToken` ni `recordNature` en raíz.

Los 3 registros `COMPENSATION` están en `PENDING_RECOVERY`, con importes numéricos, `traceId`, `dedupeKey` y `payload` objeto. Se conservan; no son basura sintética descartable. Requieren conciliación con los pedidos/devoluciones de origen antes de resolverlos.

No existen actualmente filas `TPV_SESSION_LOCK` ni `TPV_REFUND_LOCK` en CMS. El backend ahora valida en futuras inserciones/actualizaciones:
- `status` ∈ `ACTIVE|RELEASED`.
- `version` NUMBER entero seguro no negativo.
- `expiresAt` DATETIME.
- `payload.sessionId` o `payload.saleId` no vacío.
- `payload.sourceType=TPV` y `payload.siteId` igual al site ID canónico.
- `dedupeKey` con prefijo de tipo y hash hexadecimal de 32 caracteres.

## 5. MovimientosCaja: contrato físico frente a factura

El writer TPV genera movimientos físicos de caja, no facturas. El esquema anterior marcaba como obligatorios `numSerieFactura`, `tipoFactura`, `fechaExpedicionFactura` y `tipoImpositivo`, aunque el validador backend tiene un branch explícito `recordSource=TPV_LEDGER` que no exige esos datos fiscales. Rellenarlos con valores inventados contaminaría el ledger.

[Ejecutado en Wix REST] Se actualizaron exclusivamente esos cuatro flags `required` a `false` mediante Update Data Collection Field, conservando claves, nombres, tipos, cifrado y plugins. Read-back correcto; revisión de `MovimientosCaja` pasó de 110 a 114. No se modificaron items. `fiscalPeriod` permanece obligatorio.

[Verificado en código] El writer TPV ahora calcula `fiscalPeriod=YYYY-MM` a partir de `recordTimestamp` usando `SDK_CONFIG.TZ` (`Europe/Madrid`). El validador TPV exige ese formato. El branch fiscal no TPV continúa exigiendo los campos de factura, fecha e IVA que corresponden a su operación.


## 5.1 Reconciliación de las tres compensaciones

Se inspeccionaron los pedidos y transacciones nativas Wix, sin ejecutar el cron ni mutar la cola:

| Pedido | Total | Estado nativo | Canal nativo | Evidencia |
|---|---:|---|---|---|
| #10033 | 18,15 € | `FULLY_REFUNDED` | `POS` | Pago `REFUNDED`; refund `SUCCEEDED`, 18,15 €, `pending=false` |
| #10032 | 92,45 € | `PAID` | `POS` | Pago `APPROVED`, método `Cash`; sin refunds |

Hallazgos de contrato:
- La compensación de venta de #10033 guarda `channelType=ONLINE` pero no `sourceChannelType`; el pedido nativo informa `channelInfo.type=POS`. El cron `EVENT_LOG_ORDER` exige `sourceChannelType=WEB`, por lo que bloquea correctamente el replay. No se debe inferir WEB desde la etiqueta ONLINE.
- La compensación del reembolso de #10033 no contiene `fiscalPayload` rectificativo y espera el ledger original (`WAIT_FOR_ORIGINAL_ORDER_LEDGER`). El refund nativo sí está completado, pero eso no crea el asiento fiscal original ni la rectificación.
- #10032 es un pedido POS mixto (dos productos físicos y un servicio); su cola está marcada `UNSUPPORTED_ORDER_COMPOSITION / MANUAL`. No es elegible para el replay automático de reservas online.
- La consulta de `MapaStaff` no encuentra `CONFIG_SISTEMA_FISCAL`. El motor fiscal no puede validar/registrar un movimiento hasta que exista configuración aprobada y verificada por el responsable legal.

**Conclusión:** las tres compensaciones no son recuperables automáticamente con los datos actuales. No se han marcado como ejecutadas, no se ha creado un ledger ni se ha reintentado ningún pago/reembolso. Requieren conciliación fiscal manual del origen y del canal POS; la configuración fiscal debe completarse con datos oficiales, no inventados.


## 5.2 TransaccionesTPV: campos requeridos y operador ADMIN

La colección estaba en revisión 7, vacía. La inspección del writer `registrarVenta` detectó dos campos marcados obligatorios que no se escribían:
- `createdAt`: `createTpvRecordMetadata()` solo genera `recordTimestamp`; el objeto de venta no incluía `createdAt`.
- `subtotalNetoMinor`: se escribían `subtotalNeto`, `impuestosTotalMinor` y `totalVentaMinor`, pero faltaba el subtotal en céntimos.

[Verificado en código] El writer ahora asigna `createdAt=recordMetadata.recordTimestamp` y calcula `subtotalNetoMinor` con `toMinorUnits`.

También se detectó una incompatibilidad de esquema: `getMyCajeroContext()` permite identidad Wix `USER` ADMIN y devuelve legítimamente `operatorResourceId=null`, mientras CMS lo marcaba obligatorio. El registro conserva `operatorId=wix-user:<id>` y el backend mantiene la autorización; no se inventa un resourceId. [Ejecutado en Wix REST] `operatorResourceId.required` se cambió a `false`, conservando tipo TEXT y nombre de campo; read-back correcto, revisión 8. La colección sigue vacía.

Test añadido: `src/backend/tests/tpv.transacciones.schema.contract.test.mjs`.

## 6. Cambios en repositorio

Rama: `fix/tpv-cms-contracts-2026-12-02`  
PR #878 merged by squash into `main` as `dfbf6a4101cf1f7306bd95f191716d04ac9a6801`.

- `src/backend/tpv/tpvRepository.js`: completa los defaults del singleton y escribe `fiscalPeriod` local en movimientos físicos.
- `src/backend/validation.js`: endurece contratos de locks TPV y exige periodo válido en movimientos físicos.
- `src/backend/tests/controlOperativo.hooks.test.mjs`: cubre locks TPV completos y rechaza payload/versión/estado/clave/sitio inválidos.
- `src/backend/tests/tpv.initializer.schema.contract.test.mjs`: cubre los 79 campos de negocio de `CajaActual`.
- `src/backend/tests/tpv.physical-ledger.contract.test.mjs`: cubre `fiscalPeriod` y ausencia de placeholders de factura.
- Documentación actualizada en `docs/TPV-UNIFIED-FLOW.md` y `src/backend/tpv/README.md`.

## 7. Verificación y límites

- [Ejecutado en Wix REST] Lectura de colecciones, recuentos, esquema y estados de staff.
- [Ejecutado en Wix REST] Cambio de cuatro propiedades `required` con read-back individual; no se modificaron registros.
- [Verificado en código] Los writers actuales de webhook claim usan `traceId`; los legacy `ownerToken` quedan fuera de nuevas escrituras.
- [Ejecutado en GitHub Actions] Backend offline quality gates SUCCESS en commit `7285da2aec44347d384bef9e88bbdada9466a2cd`: Layer 1 = 35 suites / 469 PASS / 0 FAIL; Layer 2 = 17 suites / 277 PASS / 0 FAIL; suite completa = 103 suites / 950 PASS / 0 FAIL; ESLint SUCCESS.
- [Ejecutado en GitHub Actions] TPV workflow static contract SUCCESS; secret scanning SUCCESS. El flujo autenticado de Wix Runtime no se ejecutó en este job.
- [No comprobado] Wix Preview/Runtime de `initializeTpvCaja` y `SESSION_OPEN`.
- [No comprobado] Resolución de las tres compensaciones.

**Estado:** preparado a nivel de contrato y CMS, pero caja no inicializada y E2E no autorizado/ejecutable hasta conectar la identidad Bookings y resolver compensaciones. Release TPV permanece **NO-GO**.


## 8. PR #880 — read-back de SESSION_OPEN y verificación (2026-12-02)

PR #880 integrada por squash en `main`: `ce47710bf1b1a7433a9fd06c9c0f9b758e400d7a`.

[Ejecutado en GitHub Actions sobre el HEAD de PR]
- Layer 1: 36 suites / 470 PASS / 0 FAIL.
- Layer 2: 17 suites / 277 PASS / 0 FAIL.
- Suite completa: 104 suites / 951 PASS / 0 FAIL.
- SDK checks, ESLint, npm audit step y Gitleaks: SUCCESS.
- Wix TPV workflow static contract: SUCCESS. URL Runtime, autorización operativa, decode de storage state y E2E autenticado: SKIPPED por ejecución PR sin credenciales.

[No comprobado] No hay evidencia de workflow CI post-merge para el SHA squash en la consulta realizada. Tampoco hay ejecución Wix Preview/Runtime autenticada, WebMethod `abrirSesionCaja`, read-back CMS real ni escritura de caja.

**Criterio de aceptación Runtime pendiente:** Preview autenticado con `STORAGE_STATE_B64` válido; comprobar identidad; demostrar aislamiento CMS/Wix Apps; ejecutar primero lectura autenticada y después E2E con escrituras solo en ese entorno aislado. No ejecutar SESSION_OPEN en el sitio Published. Las tres compensaciones fiscales pendientes permanecen sin reintento.
