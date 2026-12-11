# AEAT — estado de integración Fase 2B

**Corte:** 2026-12-11 07:05 CET  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Main:** `a74f38718d5d281ef0ab7f91763e94210dfafd41`  
**Estado:** Fases 2B-1a y 2B-1b integradas; Fase 3 y Fase 4 pendientes.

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

### Contrato implementado

1. `registrarVenta()` acepta `fiscalRecipient` opcional `{taxId, legalName}`; valida con `isValidNifOrEuVat()`, normaliza, persiste en `TransaccionesTPV` y lo incluye en fingerprint idempotente. El destinatario queda inmutable.
2. `persistSaleOfflinePayment()` guarda `confirmedAt` cuando el pago completa la venta y se persiste el movimiento. No hace backfill de ventas históricas.
3. Tras reconciliar pago, movimiento y auditoría, el sobre de éxito invoca `appendAeatFiscalRecordForTpvSale()`. La emisión es idempotente y no modifica `MovimientosCaja`, sus hashes ni revierte el resultado económico.
4. Fecha de expedición: `Europe/Madrid`, resuelta desde `confirmedAt`.
5. F1 con destinatario. F2 sin destinatario hasta 3.000 EUR para servicios de peluquería/belleza. Más de 3.000 EUR sin destinatario: diferido `AEAT_RECIPIENT_REQUIRED_F1`. Referencia legal: [RD 1619/2012, art. 4.2.h — BOE](https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696).
6. La configuración se obtiene de `MapaStaff.CONFIG_SISTEMA_FISCAL`. Ausencia de registro/colección o datos incompletos produce estado diferido; no bloquea la venta.
7. Si el adaptador no puede clasificar una tasa (incluida tasa 0 % no configurada), devuelve diferido `AEAT_TAX_MAPPING_MISSING`.
8. El VAT UE que no encaje en NIF español de 9 caracteres se difiere explícitamente; el builder actual no lo transforma en NIF ni inventa `IDOtro`.
9. `AEAT_OUTBOX_ENQUEUE_PENDING` se devuelve como `PENDING_OUTBOX` cuando ledger persiste y outbox no.
10. `aeatFiscalLedger.js` consulta y verifica el registro anterior bajo `AEAT_LEDGER_LOCK`; si no encuentra metadatos de factura/hash, falla cerrado.

### Pruebas y estado

- Tests puros de F1/F2, umbral 3.000 EUR y fecha Madrid.
- Contrato offline de configuración ausente, error de lectura CMS, tasa no clasificada y outbox parcial.
- Test de fingerprint idempotente con destinatario diferente.
- Test de contexto del registro anterior bajo lock.
- CI PR #1063: Backend [run 48732309918](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48732309918) SUCCESS; Layer 1 51 suites/625 PASS; Layer 2 26/289 PASS; total 139 suites/1.206 PASS/0 FAIL. AEAT XML validator [run 48732309936](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48732309936) SUCCESS; secret scan [run 48732309954](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48732309954) SUCCESS.
- **[No comprobado]** Integración Wix Runtime/Preview, lectura real de MapaStaff, read-back CMS, concurrencia real, envío AEAT, firma o respuesta AEAT.

### Estados no bloqueantes expuestos

- `AEAT_TPV_SALE_NOT_FINALIZED`, `AEAT_CONFIRMED_AT_MISSING`, `AEAT_RECIPIENT_REQUIRED_F1`.
- `AEAT_RECIPIENT_TAX_ID_FORMAT_UNSUPPORTED`.
- `AEAT_FISCAL_CONFIG_COLLECTION_UNAVAILABLE`, `AEAT_FISCAL_CONFIG_MISSING_OR_INCOMPLETE`.
- `AEAT_TAX_MAPPING_MISSING`, `AEAT_OUTBOX_ENQUEUE_PENDING`.
- Otros errores de builder/ledger devuelven estado diferido con `traceId`; no revierten la venta.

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
