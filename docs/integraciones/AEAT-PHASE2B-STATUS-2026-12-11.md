# AEAT — estado de integración Fase 2B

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

## 4. Fase 2B-1b — criterios pendientes

1. Validar y normalizar `fiscalRecipient` en `registrarVenta()`; incluirlo en fingerprint idempotente.
2. Persistir `confirmedAt` solo en la transición confirmada, después de la conciliación TPV/MovimientosCaja y sin backfill de históricos.
3. Ejecutar emisión AEAT como efecto secundario idempotente y no bloqueante, después de persistir el cobro y la venta confirmada.
4. Resolver F1/F2 y umbral legal con elegibilidad acreditada por backend; si falta destinatario obligatorio, diferir con código estructurado sin revertir el cobro.
5. Ante configuración fiscal ausente, colección CMS no disponible, mapping de impuesto incompleto o fallo outbox, devolver metadata fiscal pendiente y mantener el resultado económico ya persistido.
6. Extender el contexto de builder para recuperar y validar el registro anterior bajo el mismo lock, sin alterar registros existentes.
7. Resolver los formatos de identificación VAT UE contra el XSD AEAT oficial; no forzar un VAT UE al campo NIF.
8. Tests de F1/F2, umbral, timestamp, replay, destinatario conflictivo, configuración ausente, fallo de CMS, mapping 0 % y outbox parcial.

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
