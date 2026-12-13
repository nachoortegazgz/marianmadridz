# AEAT — estado de integración Fase 2B

> **Addendum 2026-12-12:** el writer TPV local de ledger/outbox se encuentra fail-closed mediante `AEAT_TPV_FISCAL_WRITES_ENABLED=false`. Aunque la integración de builder y la llamada post-venta están implementadas, no se permite persistir `AeatFiscalLedger`/`AeatFiscalOutbox` desde TPV hasta verificar colecciones/permisos aislados, especificaciones oficiales y aprobar el release. No hay remisión AEAT ni QR productivo habilitados. Evidencia: [auditoría de barrera fiscal TPV](../audits/2026-12-12-TPV-FISCAL-WRITE-GATE.md).


**Corte:** 2026-12-11 06:39 CET  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Main tras merge #1059:** `61295ae8a0da3dc2132ea76e612e7fa9a2f85475`  
**Estado:** Fase 2B-1a integrada; 2B-1b, Fase 3 y Fase 4 pendientes.

## 1. Alcance de Fase 2B-1a

PR [#1059](https://github.com/nachoortegazgz/marianmadridz/pull/1059) se fusionó por squash en el commit `61295ae8...`. La comparación antes del merge era 1 commit ahead / 0 behind frente a main `2f49e541...`; el diff comprendía 5 archivos, 167 adiciones y 3 eliminaciones.

Se integraron:
- `appendAeatFiscalRecordFromBuilder()` en `src/backend/aeatFiscalLedger.js`.
- Adquisición/liberación de `AEAT_LEDGER_LOCK`, idempotencia por `transactionId`, asignación secuencial de serie técnica `TEST-YYYY-NNNNN`, hash anterior y persistencia de ledger + outbox.
- Resultado parcial trazable `AEAT_OUTBOX_ENQUEUE_PENDING` y replay idempotente.
- Campos opcionales `confirmedAt` y `fiscalRecipient` en hooks/política de `TransaccionesTPV`, con validación y reglas de inmutabilidad.
- Tests offline para builder/ledger y contratos de metadatos.

La serie TEST es una secuencia técnica de pruebas y no una serie fiscal comercial.

## 2. CI verificada

Sobre HEAD PR `97ccf1a18aa773f47bd25b7c9663ba1cb94741de`:
- Backend offline quality gates [run 6630](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48722617964): SUCCESS; Layer 1 49 suites / 616 PASS / 0 FAIL; Layer 2 26 suites / 289 PASS / 0 FAIL.
- AEAT XML validator tests [run 70](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48722617991): SUCCESS.
- Secret scanning [run 5999](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48722617985): SUCCESS.

Tras merge, en `61295ae8...`:
- Secret scanning [run 6000](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48729971577): SUCCESS.
- Backend offline quality gates [run 6631](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48729971609): IN_PROGRESS en la última lectura.
- No se observó un run push de AEAT XML validator en esa lectura. No atribuir el SUCCESS del PR al evento push.

## 3. Fronteras funcionales

La PR no conectó todavía los writers TPV:
- No se modificó `tpvVentas.web.js` ni `persistSaleOfflinePayment()`.
- No se establece `confirmedAt` al completar un cobro real.
- No se construye snapshot F1/F2 desde la venta.
- No se resuelve la incompatibilidad actual entre el destinatario opcional `{taxId, legalName}` y el contrato del snapshot que requiere clasificación de persona/empresa y validación de VAT UE.
- No se lee el registro anterior de la cadena dentro del builder para formar un payload AEAT completo.
- No se lee ni valida `CONFIG_SISTEMA_FISCAL` desde MapaStaff como configuración completa del emisor/SIF.
- No se conecta envío, firma, respuesta, consulta o reintentos externos.
- No se modifica ni recalcula ningún hash histórico de `MovimientosCaja`.

## 4. Fase 2B-1b — integrada en PR #1063

PR [#1063](https://github.com/nachoortegazgz/marianmadridz/pull/1063) se fusionó por squash en `76e265bd657785ed238fa018985125907bef8215`.

- `registrarVenta()` valida y persiste `fiscalRecipient` opcional y lo incluye en fingerprint idempotente.
- `persistSaleOfflinePayment()` persiste `confirmedAt` en la transición real a venta pagada, después de registrar el movimiento.
- Tras validar que el total pagado coincide con la venta, que pago/ledger están persistidos y que la auditoría se ha guardado, el writer AEAT crea un registro F1/F2 en `TEST_EXTERNAL` como efecto idempotente y no bloqueante. #1069 ordena expresamente estas comprobaciones antes de invocar el writer.
- La fecha de expedición se resuelve en `Europe/Madrid`; el registro anterior se consulta/verifica bajo `AEAT_LEDGER_LOCK`.
- Falta de destinatario obligatorio, configuración fiscal, clasificación tributaria, formato VAT UE no soportado o fallo outbox genera estado diferido/pending. No se revierten cobros ni se modifican hashes históricos de `MovimientosCaja`.

Los límites operativos, códigos diferidos y evidencia CI de 2B-1b se detallan en la [actualización de la sección 7](#fase-2b-1b-pr-1065).

## 5. Fases 3 y 4

**Fase 3 — entrega y consulta**
- Ledger/outbox y contratos base existen parcialmente.
- Falta demostrar worker/transporte mTLS, autenticación, envío, parser de respuesta AEAT, reintentos con backoff, recuperación, lotes conforme al contrato vigente y ConsultaLR cuando proceda.
- No almacenar certificado `.p12` en el repositorio ni habilitar PRODUCTION.

**Fase 4 — QR**
- Existe construcción de URL QR en el módulo fiscal.
- No está acreditada una salida SVG de producción, autochequeo de lectura, tamaño físico ni impresión integrada.
- El QR físico debe respetar BOE/Orden HAC/1177/2024 y la especificación AEAT vigente; una URL o SVG decorativo no acredita cumplimiento.

## 6. Seguridad y estado de salida

- Entorno fiscal permitido: `TEST_EXTERNAL`.
- `PRODUCTION`: bloqueado.
- No hubo escritura CMS Live, Wix Runtime, publicación ni remisión AEAT en esta intervención.
- No declarar conformidad legal, certificación SIF, remisión AEAT ni GO fiscal a partir de tests offline.
- Estado de salida: **Fase 2B-1a integrada; 2B-1b/3/4 pendientes; NO-GO fiscal**.

El estado global de ramas, PR, CI y operación se mantiene en [STATE-NOW](../STATE-NOW.md).


---

<a id="fase-2b-1b-pr-1065"></a>\n\n## 7. Actualización tras Fase 2B-1b y PR #1065 — 2026-12-11 08:04 CET

### Fase 2B-1b integrada

PR [#1063](https://github.com/nachoortegazgz/marianmadridz/pull/1063) MERGED en commit `76e265bd657785ed238fa018985125907bef8215`.

- `registrarVenta()` acepta `fiscalRecipient` opcional y lo incluye en fingerprint idempotente.
- `confirmedAt` se persiste únicamente al completar la transición real de cobro.
- Emisión F1/F2 conectada después de conciliación/auditoría, como efecto idempotente no bloqueante.
- Fecha AEAT calculada en `Europe/Madrid`.
- Falta de destinatario obligatorio, configuración fiscal, colección CMS, clasificación fiscal o outbox queda como estado diferido; no revierte el cobro.
- El builder recupera y verifica el registro anterior bajo el lock. Los hashes históricos de MovimientosCaja no se recalculan.

### Fase 3 — criterios de cierre todavía no satisfechos

Los componentes de protocolo existentes no constituyen un transporte:
- `aeatSoap.js` construye SOAP 1.1 tras exigir atestación XSD y limita el lote a 1.000 registros.
- El módulo declara fuera de alcance HTTP, mTLS, parser de respuesta, retries y envío.
- `AeatFiscalOutbox` dispone de estados/transiciones de persistencia, pero no se ha verificado un worker operativo que reclame filas con lock, envíe, interprete respuestas, aplique backoff y recupere envíos inciertos.
- Los XSD de respuesta de remisión y ConsultaLR están en el bundle oficial fijado y el validador Python soporta sus clases; esto no acredita que el servicio SOAP se invoque o que sus respuestas se procesen.
- Para completar el transporte se necesita decidir y probar un runtime mTLS compatible con el certificado cualificado y custodiarlo fuera del repo. Wix Velo `fetch` no se debe presentar como mTLS de certificado cliente sin evidencia oficial/runtime. No habilitar envío automático hasta disponer de este componente y de idempotencia de request/response.

### Fase 4 — criterios de cierre todavía no satisfechos

- `aeatQr.js` produce únicamente URL con los cuatro parámetros fiscales y endpoint según modalidad/entorno.
- No se encontró en main una implementación QR gráfica SVG, encoder ISO/IEC 18004, nivel de corrección M, zona de silencio, dimensiones de impresión 30–40 mm, ni test de decodificación.
- No generar SVG con un patrón decorativo ni usar una URL externa que revele datos de factura a terceros.
- El cierre requiere encoder QR probado con vectores, salida vectorial/impresión con dimensión física controlada y test de lectura sobre el artefacto final, además de contraste con la especificación AEAT/BOE vigente.

### PR #1065 — reservas

PR [#1065](https://github.com/nachoortegazgz/marianmadridz/pull/1065) MERGED por squash en `a74f38718d5d281ef0ab7f91763e94210dfafd41`. Fuerza `notifyParticipants=false` y `sendSmsReminder=false` en Create; `notifyParticipants=false` en cancelación compensatoria; y ambos flags en reprogramación. Las pruebas offline comprueban que se pasan esos flags. No acredita su efecto en Wix Runtime ni cubre `ConfirmOrDeclineBooking` o notificaciones internas.

### PR abiertas que no se integran en bloque

- #1052: mezcla contratos AEAT con otro modelo de clasificación/decisiones fiscales y cambios Capa 3; transplantar selectivamente tras reconciliar contratos.
- #1053: runner y cierre QA; permanece Draft, sin Runtime ejecutado. Los cambios de notificaciones cubiertos se extrajeron en #1065.
- #1060: automatización Capa 3/SharePoint, jobs y cron; no integrar hasta verificar permisos/destino y pruebas externas de entrega/read-back.

**Estado:** 2B-1a y 2B-1b integradas; Fase 3 y Fase 4 siguen parciales. TEST_EXTERNAL only; PRODUCTION bloqueado; NO-GO fiscal.


### Detalle operativo y límites de F1/F2

- La decisión F1/F2 usa céntimos enteros y total bruto: con destinatario válido → F1; sin destinatario y total ≤ 3.000 EUR → F2; sin destinatario y total > 3.000 EUR → `AEAT_RECIPIENT_REQUIRED_F1`.
- El umbral de 3.000 EUR para peluquería e institutos de belleza está contemplado en el art. 4.2.h del [RD 1619/2012 (BOE)](https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696). No extrapolar ese límite a actividades ajenas a las categorías del artículo.
- El builder XML actual solo acepta identificador fiscal español de 9 caracteres en el campo NIF. El VAT UE con prefijo/longitud distinta se difiere como `AEAT_RECIPIENT_TAX_ID_FORMAT_UNSUPPORTED`; no se transforma en NIF ni se inventa el bloque `IDOtro`.
- El estado de configuración se lee desde `MapaStaff.CONFIG_SISTEMA_FISCAL`. Los códigos visibles incluyen `AEAT_FISCAL_CONFIG_COLLECTION_UNAVAILABLE` y `AEAT_FISCAL_CONFIG_MISSING_OR_INCOMPLETE`.
- La falta de clasificación tributaria (incluida tasa 0 % no configurada) se difiere como `AEAT_TAX_MAPPING_MISSING`. Si el ledger persiste y la outbox no, se expone `PENDING_OUTBOX` / `AEAT_OUTBOX_ENQUEUE_PENDING`.
- Estos estados son metadatos de la venta confirmada: no revierten cobro, no mutan `MovimientosCaja` y no recalculan hashes históricos.
- CI de #1063 sobre HEAD de PR: 139 suites/1.206 PASS/0 FAIL; AEAT validator y secret scan SUCCESS. No equivale a Runtime ni a aceptación fiscal.


### Corrección de orden y error handling — PR #1069

PR [#1069](https://github.com/nachoortegazgz/marianmadridz/pull/1069) se fusionó en `beef0c12995e49a37785d34081bed0091c792472`.

- `saleSuccessEnvelope()` valida primero `salePaymentSummary()`: importe total pagado, persistencia de pago y ledger.
- Solo después invoca `appendAeatFiscalRecordForTpvSale()`.
- El writer requiere `auditPersisted === true`; si no, no emite y devuelve `AEAT_TPV_AUDIT_NOT_PERSISTED`.
- Los errores inesperados se normalizan a un código seguro, se registran con `traceId` y `transactionId`, y no exponen `error.message` al cliente.
- CI #1069: Backend [run 48734542630](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48734542630) SUCCESS, Layer 1 52 suites/640 PASS, Layer 2 26/289 PASS, total 139 suites/1.219 PASS/0 FAIL; secret scan [run 48734542652](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48734542652) SUCCESS.
- **[No comprobado]** Runtime Wix, CMS read-back y remisión AEAT siguen pendientes.


---

## Actualización de Fase 3 tras merge #1074 — 2026-12-11 09:37 CET

La Fase 3 de software dejó de estar pendiente de implementación: PR [#1074](https://github.com/nachoortegazgz/marianmadridz/pull/1074) se fusionó en `main` por squash en `c93d65c5983554918e48a14094cae5e187d6aec2`. El gateway/worker, el puente Wix, el parser de respuestas y ConsultaLR están integrados en código; sus CI pre-merge y post-merge constan SUCCESS en el informe [AEAT-PHASE3-GATEWAY-STATUS](AEAT-PHASE3-GATEWAY-STATUS-2026-12-11.md).

Persisten los gates operativos: `AeatFiscalLedger` y `AeatFiscalOutbox` no existen en el catálogo Wix leído; Blueprint Render no planificó recursos por `need_payment_info`; certificado mTLS, secretos Wix, sincronización y Runtime no están verificados. No se ha llamado a AEAT. TEST_EXTERNAL exclusivo; PRODUCTION bloqueado; **NO-GO fiscal**.
