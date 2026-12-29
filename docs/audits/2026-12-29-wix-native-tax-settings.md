# Auditoría: impuestos nativos Wix y conciliación TPV

**Fecha:** 2026-12-29  
**Estado de código:** integrado en main  
**HEAD:** 89848f5fe845ccd0c47de055ec29347abd6e58c5  
**Tenant:** Marian Madrid · 188bed94-177c-4bc9-a9f0-35080d874f3e  
**Sitio:** https://www.marianmadrid.es/

## 1. Resultado

La tabla productiva IVA_RATES se ha eliminado. El TPV obtiene la jurisdicción, el modo de precio, los grupos predeterminados y los mappings desde las APIs fiscales nativas de Wix. TaxCalculation.calculateTax() sigue siendo el motor de cálculo y el pedido nativo se relee para conciliar los importes fiscales persistidos.

El código está integrado en main y los gates offline del SHA final han terminado en SUCCESS. Esto no equivale a aceptación Runtime ni a publicación del código en Wix.

## 2. Evidencia read-only del tenant Wix

### Tax Settings / TaxRegions

- Región: ES.
- Region ID: d716ae9e-e01b-4fca-959e-19e45d3d1e08.
- Subdivision: *.
- taxIncludedInPrice = true.
- Última actualización observada: 2026-11-28T07:49:35.689Z.
- Ajuste global de impuestos de catálogo: taxIncludedInItemPrices = true.
- Calculador disponible: Wix Manual Tax Calculator, app ID 57d13128-4a4c-494b-80b3-a6fb2e28018d.

### TaxGroups y ManualTaxMappings

Los grupos predeterminados consultados para los dos verticales que consume el TPV son:

| Vertical | App ID / TaxGroup ID | Nombre | Mapping ES |
|---|---|---|---:|
| Stores | 215238eb-22a5-4c36-9e7b-e7c08025e04e | Productos | 21 % |
| Bookings | 13d21c63-b5ec-5912-8397-c3a5ddb27a97 | Servicios | 21 % |

La lectura de ManualTaxMappings devuelve siete mappings para la región ES: los dos grupos anteriores al 21 %, un mapping adicional al 21 % (5a5d7b15-5e29-451c-9019-f5065ca7e5e5) y cuatro mappings al 0 % (225dd912-7dea-4738-8688-4b8c6955ffc2, 2cd4485f-bd99-4f52-bb88-0a0449e78820, d80111c5-a0f4-47a8-b63a-65b54d774a27, e17ccd73-230e-4275-9306-679734d65f0d).

No se asigna nombre a esos cinco grupos auxiliares: queryTaxGroups no los devolvió y getTaxGroup respondió 404. El TPV no acepta silenciosamente esos mappings al 0 %: si una línea los resuelve, la preparación falla con WIX_TAX_CONFIG_MISSING.

Se consultaron 24 productos Stores V3. La mayoría no tiene taxGroupId explícito y utiliza el grupo predeterminado del vertical.

### Orders históricos

Se leyeron diez pedidos recientes. El último consultado, pedido 10034, se creó el 2026-11-23T01:22:20.849Z, antes de la actualización de la región ES del 28 de noviembre.

- Pedidos 10030–10034: taxIncludedInPrices = false.
- Pedidos 10025–10029: taxIncludedInPrices = true.
- Los tipos por línea consultados devuelven 0.2100.
- Order.taxInfo.totalTax y priceSummary.tax coinciden en los pedidos leídos.

Estos pedidos son evidencia histórica; no demuestran el comportamiento de un pedido creado después del cambio de región.

### Cálculo fiscal en vivo

Se ejecutó TaxCalculation.calculateTax() en modo read-only con dos líneas de prueba PRUEBA: producto Stores 15,00 € y servicio Bookings 15,00 €, ambos con IVA incluido y dirección ES.

| Resultado | Importe |
|---|---:|
| Total bruto | 30,00 € |
| Base imponible | 24,80 € |
| IVA | 5,20 € |
| Tipo devuelto por línea | 21 % |
| Errores | 0 |

No se creó ningún pedido ni se inició ningún cobro.

## 3. Contratos SDK verificados

| Paquete | Versión instalada |
|---|---:|
| @wix/ecom | 1.0.2539 |
| @wix/stores (Catalog V3) | 1.0.997 |
| @wix/billing | No declarado en package.json |

La documentación actual sitúa ManualTaxMappings en @wix/billing. La versión instalada de @wix/ecom exporta manualTaxMappings.listManualTaxMappings; el guard verify-wix-tpv-native-sdk lo comprueba en CI. No se añadió dependencia ni se modificó el lockfile.

Métodos verificados/empleados:

- taxRegions.queryTaxRegions().
- taxCalculation.listTaxCalculators() y taxCalculation.calculateTax().
- taxGroups.listDefaultTaxGroupsByAppIds().
- manualTaxMappings.listManualTaxMappings().
- Stores Catalog V3 productsV3.getProduct().
- eCommerce orders.createOrder() y orders.getOrder().

## 4. Cambios integrados

- src/backend/tpv/wixTaxSettings.js: lector elevado de región, calculadores, grupos y mappings; caché de 30 segundos.
- src/backend/wixTaxSettingsCore.js: resolución por línea y validación fail-closed; tasas ausentes, cero o inválidas bloquean la venta.
- src/backend/tpv/tpvSalePreparation.js: usa el taxIncludedInPrice de la región y valida la respuesta de calculateTax().
- src/backend/tpv/tpvNativeOrderPayload.js y tpvNativeCommerce.js: el pedido releído se concilia contra la preparación por catálogo, base, cuota, tipo, modo incluido y total.
- src/backend/eventLog.js: exige el tipo recibido del pedido Wix o del movimiento original; elimina el fallback a ServiciosCatalogo.tipoImpositivo.
- src/backend/internalConfig.js: retirada la tabla IVA_RATES, que no tenía consumidores.
- fiscalOrderData.js ya consumía Order.taxInfo, lineItems[].taxInfo y priceSummary.tax; no requería una tabla de tipos.
- fiscalAggregator.web.js agrega el tipo canónico persistido. cajas.web.js no define tasas.
- accountingLedger.js no existe en la rama auditada.
- No se añadieron constantes de IVA en mmUtils.js.

Los literales de tipos que permanecen en pruebas son fixtures; no son tablas productivas de tasas.

## 5. PRs y CI

| PR | SHA probado | Backend quality gates | Wix platform guards | Merge SHA |
|---|---|---:|---:|---|
| #2230 | 683895f1 | 52496989090 SUCCESS | 52496989187 SUCCESS | 2766a894 |
| #2231 | 81326f97 | 52497581344 SUCCESS | 52497581328 SUCCESS | 5fea1a5f |
| #2232 | fa4c1166 | 52498127498 SUCCESS | 52498127506 SUCCESS | b7cdcd6d |
| #2233 | 733adf31 | 52499051524 SUCCESS | 52499051473 SUCCESS | 89848f5f |

Validación posterior al merge del HEAD 89848f5fe845ccd0c47de055ec29347abd6e58c5:

- Backend offline quality gates — run 52499353509: SUCCESS.
- Wix platform guards — run 52499353499: SUCCESS.

## 6. Invariantes y límites de aceptación

Verificado en código:

- AEAT_TPV_FISCAL_WRITES_ENABLED = false.
- AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED = false.
- STAFF_CLOCKING_CONFIG.WRITES_ENABLED = false.
- Sin cambios en aeat*.js, services/aeat_validator/, docs/integraciones/aeat-artifacts/, dataAccessPolicy.js ni fiscalLedgerLock.js.
- Sin wix-data directo ni suppressAuth en los módulos nuevos.
- Sin cambios de secretos, ACL, configuración fiscal del tenant, pedidos, pagos, notificaciones, automatizaciones ni despliegue.

**Discrepancia preexistente:** FISCAL_EXTERNAL_INTEGRATION_READ_ONLY no está declarado en internalConfig.js; el test vigente readonly-ecosystem-gate.test.mjs exige que no esté presente. No se reintrodujo porque alteraría una política global ajena a este cambio y contradice el contrato vigente del repositorio. Requiere decisión del propietario si se quiere cambiar esa política.

**No comprobado:** Runtime Wix autenticado con una venta nueva después del cambio, persistencia real de un nuevo pedido y conciliación E2E de caja. No se creó ningún pedido ni se desplegó/publicó código en Wix.

**PRs abiertas fuera de este alcance:** #2222 (documentación) y #2176 (recuperación idempotente TPV) siguen abiertas con bases antiguas. No se fusionaron ni cerraron porque requieren auditoría independiente. Por tanto, el criterio global de cero PRs abiertas no está satisfecho.
