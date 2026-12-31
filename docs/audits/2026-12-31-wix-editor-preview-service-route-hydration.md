# Wix Editor Preview — navegación e hidratación de servicio

## Incidencia reproducida

Run de GitHub Actions `52953920287` (HEAD `11224e2f08e4d5b8652907d6f61ba1be623eb049`) terminó antes de enviar una reserva. El log registró `WIX_PREVIEW_MENU_ITEM_NOT_FOUND:Reservar`. La URL del frame incluía `/service-page/balayage-signature-degradado-natural`, pero el DOM observado seguía exponiendo el shell de Preview y no la CTA esperada. No se llamó a `#btnConfirm`, no hubo escritura CMS y no se creó reserva.

## Corrección

- `resolvePreviewUrl(rootUrl, route)` conserva host, ruta del documento Editor Preview y parámetros `metaSiteId`, `dsOrigin` y `configName` al construir una ruta hija.
- El runner reutiliza el resolver para la navegación a páginas internas de Preview.
- Antes de buscar/clicar «Reservar», espera hasta 45 segundos a que el contenido renderizado incluya el título exacto del servicio y la CTA. Una URL de frame por sí sola ya no se considera prueba de navegación completa.
- Las pruebas unitarias cubren preservación del documento/parámetros, rutas publicadas y el orden de la barrera de hidratación. El guard de plataforma añade una comprobación estática del contrato.

## Límites

Esta corrección es de runner E2E. No ejecuta la reserva ni autoriza escrituras CMS, pagos o notificaciones. El workflow de reserva sigue siendo manual y requiere autorización explícita `authorize_shared_cms_write=true` para su ejecución.

## Aislamiento fiscal

AEAT/Veri*Factu permanece congelado en `TEST_EXTERNAL`. No se modifican `aeatRecordBuilder.js`, `aeatFiscalSnapshot.js`, `fiscalOrderData.js`, `aeatHash.js`, XSD ni writers. Se mantienen `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, `PRODUCTION_APPROVED=false` y comunicaciones externas deshabilitadas. Las dependencias de rectificativas quedan registradas en Issue #1792 para una fase posterior al MVP.

## Release

**NO-GO** hasta completar un E2E autenticado con evidencia de navegación/hidratación, lectura de resultados y aceptación operativa independiente.
