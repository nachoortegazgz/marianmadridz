> **HISTÓRICO SUPERSEDIDO — 2026-12-08:** la propuesta de clasificación temporal de este documento queda anulada. La política vigente clasifica exclusivamente mediante los prefijos `PRUEBA-` o `QA-` en conceptos y códigos de referencia, reconocidos por `src/backend/qaRecordMarker.js`. La fecha nunca determina la naturaleza del registro. Consultar [QA-TESTING-POLICY](../QA-TESTING-POLICY.md).

# Remediación de contrato único y marcadores PRUEBA

**Fecha:** 2026-12-03  
**Rama:** `fix/qa-unified-prueba-contracts`  
**Estado:** cambios parciales preparados; no desplegados ni ejecutados en Wix Runtime.

## Objetivo

Mantener una única implementación de negocio para QA y actividad real. La marca `PRUEBA-` es una etiqueta visible de los datos creados antes de `2027-01-01T00:00:00.000Z`; no selecciona algoritmos, no modifica importes y no altera permisos, locks, idempotencia ni reglas de validación.

## Correcciones aplicadas en esta rama

| Archivo | Cambio | Estado |
|---|---|---|
| `src/backend/qaRecordMarker.js` | Helper común que aplica `PRUEBA-` antes del corte UTC y retira el prefijo en producción. Valida fecha y limita longitud. | [Verificado en código] |
| `src/backend/booking/bookingSaga.js` | La nota/concepto persistido de reserva se genera con el helper común; si no había nota, utiliza `PRUEBA-RESERVA` durante QA. | [Verificado en código] |
| `src/backend/tpv/tpvVentas.web.js` | Las líneas de venta persistidas reciben el mismo prefijo en su concepto. El timestamp se comparte con `recordTimestamp/createdAt`. | [Verificado en código] |
| `src/backend/tpv/tpvRepository.js` | La descripción del movimiento físico lleva `PRUEBA-` durante QA. La correlación física conserva `record.traceId`; solo usa el identificador de sesión como fallback. | [Verificado en código] |
| `src/backend/fiscalAggregator.web.js` | Se elimina `allowMissing` para periodos anteriores a 2027. Todos los periodos exigen el singleton fiscal canónico y un NIF válido. | [Verificado en código] |
| `src/backend/exports/exportContract.js` | El contrato de exportación exige `issuerTaxId` para todos los ejercicios; ya no hay excepción pre-2027. | [Verificado en código] |
| `src/backend/dataAccessPolicy.js` | Se permite insertar `TPV_TEST_RUN` como evidencia append-only. Se mantiene bloqueada la escritura del tipo obsoleto `TPV_TEST_SESSION_LOCK`; el lock operativo es `TPV_SESSION_LOCK`. Los registros `TPV_TEST_RUN` siguen sin poder actualizarse ni borrarse. | [Verificado en código] |
| `src/backend/tpv/tpvPaymentSimulator.js` | Simulador puro: `TARJETA` modela Wix Payments y `BIZUM` se admite solo como escenario de QA. Las referencias simuladas llevan `PRUEBA-WIXP-` / `PRUEBA-BIZUM-`. | [Verificado en código] |
| `src/backend/tests/tpv.payment-provider-simulator.test.mjs` | Pruebas de contrato para los medios, estados, importes, divisa, referencias e idempotencia determinista. | [Verificado en código] |
| Tests | Se añaden contratos para el corte de marcador, concepto PRUEBA, correlación de operación, exigencia fiscal y política append-only del test-run. | [Verificado en código] |

## Pasarela productiva y simulador QA

El proveedor productivo definido por el propietario es **Wix Payments**. La simulación determinista se ha restaurado en `src/backend/tpv/tpvPaymentSimulator.js` como doble puro del límite externo, no como una segunda implementación de ventas. El módulo simula los estados del proveedor sin invocarlo, sin crear pedidos/pagos y sin persistir.

- `TARJETA`: simula el contrato de autorización/captura cuyo proveedor productivo objetivo será Wix Payments. La integración figura como `INTEGRATION_PENDING`; la referencia simulada comienza por `PRUEBA-WIXP-`.
- `BIZUM`: admitido en el simulador para probar la lógica de selección, importes, idempotencia y estados. Su referencia comienza por `PRUEBA-BIZUM-`. Se devuelve `productionProvider: null` y `productionAvailability: NOT_SUPPORTED_BY_WIX_PAYMENTS`. El código operativo conserva una ruta histórica de Bizum externo confirmado manualmente; eso no equivale a soporte de Bizum en Wix Payments ni a un cobro realizado por Wix.
- Ambos escenarios devuelven `providerCalled=false`, `realPayment=false`, `persisted=false` y `externalSideEffects=false`.

La integración productiva del TPV **todavía no está implementada**. `tpvNativeCommerce.js::addTpvNativeOfflinePayment()` registra un pago offline ya realizado y no captura fondos. No debe usarse como sustituto de Wix Payments para tarjeta. La vía de cobro deberá pasar por el flujo de pago soportado por Wix Payments y confirmarse con el evento/estado de pago nativo antes de marcar la venta como cobrada. La API Wix `Add Payments` únicamente registra información del pago y no ejecuta el cargo ([documentación oficial](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/order-transactions/add-payments)). La API de tipos de pago es de solo lectura y describe los métodos configurados/disponibles; no crea soporte Bizum ([documentación oficial](https://dev.wix.com/docs/api-reference/business-management/payments/site-payment-method-types/introduction)).

## Diferencias que deliberadamente no se han falseado

### Identidad fiscal

No se ha inventado un NIF/CIF para el emisor. El nombre visible de prueba puede etiquetarse como `PRUEBA-EMISOR`, pero el identificador fiscal no admite un prefijo arbitrario y debe superar la validación NIF/CIF/VAT existente. La lectura Wix documentada el 03-12-2026 no encontró `CONFIG_SISTEMA_FISCAL` canónico en `MapaStaff`. Por ello, los resúmenes y exportaciones fiscales deben fallar de forma explícita hasta disponer de una identidad fiscal de prueba autorizada y formalmente válida. No se debe usar un NIF de tercero ni un NIF inventado que pueda corresponder a una entidad real.

### Metadatos de trazabilidad por registro

La inserción append-only de `TPV_TEST_RUN` ya no está bloqueada por DAL y su payload sigue exigiendo `testRunId`, SHA completo, entorno y `fixtureId`. Sin embargo, los contratos físicos actuales de `TransaccionesTPV`, `CitasF2` y otros registros no acreditan todavía que cada writer persista todos esos metadatos. No se han añadido campos CMS supuestos ni se han confiado metadatos al payload del navegador. La brecha debe cerrarse contra el esquema físico real y con valores de ejecución suministrados desde backend.

### Notificaciones

`CUSTOMER_NOTIFICATIONS_ENABLED=false` se conserva. No se habilita globalmente: el proyecto todavía debe demostrar un sender que autorice el destinatario QA desde backend y la auditoría individual de las automatizaciones PREINSTALLED de #520. Un flag global true permitiría más destinatarios de los autorizados.

### Compatibilidad histórica

Se conserva la lectura legacy `sandboxRecord` hasta auditar los registros existentes. No se ha extendido esa compatibilidad a nuevas escrituras ni se han rebajado las garantías de los nuevos ledgers.

## Verificación

- [Verificado en código] Cambios guardados en la rama indicada y blobs consultados de nuevo.
- [No comprobado] Ejecución de Node tests, lint, CI o build Wix. El conector GitHub utilizado no ejecutó la suite local.
- [No comprobado] Wix Preview/Runtime, CMS read-back, pedidos nativos, automatizaciones, notificaciones, caja X/Z o efectos de inventario.
- [No comprobado] Existencia y valores de secretos de QA, configuración fiscal canónica y destinatarios efectivos de automatizaciones.

**No desplegar ni fusionar esta rama como aceptación final** hasta completar la integración productiva de Wix Payments, los metadatos de cada writer y la verificación de destinatarios/automatizaciones.