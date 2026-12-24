# Retirada QAE2ESimulaciones y simulacro TPV Published — 2026-12-24

## Objetivo y decisión

Retirar el subsistema específico de anotaciones CMS QAE2ESimulaciones y habilitar un runner de simulación TPV realista con el cliente QA configurado en secretos. La evidencia del simulacro pasa al informe JSON local/CI; no se mantiene una colección CMS paralela de resultados.

El propietario autoriza simulacros sintéticos en el sitio Published. Se reconoce expresamente que CMS y Wix Apps comparten el data plane LIVE; ?rc=test-site sigue siendo read-only y no constituye aislamiento.

## Cambios en la rama

- Retirados qaE2eAnnotations.web.js, qaE2eAnnotationsCore.js y qaE2eAnnotationsConfig.js, junto con sus suites contract/core.
- Eliminado el mensaje QA_ANNOTATION_CREATE, su import y su dispatch del bridge TPV.
- Eliminados el cleanup DAL removeQaE2eAnnotation y QAE2ESimulaciones de DATA_ACCESS_WRITE_POLICY.insertCollections. Los scopes CMS Draft genéricos ya fueron retirados por PR #1723; esta rama no los reintroduce.
- Retirado qaAnnotations de SharePoint: imports, dominio, proyección, gate, WebMethods de preflight/sync y ruta física. El sync general sigue SHAREPOINT_SYNC_CONFIG.ENABLED=false.
- Actualizados los contratos de TPV, CMS, SharePoint y rutas raw para rechazar el dominio retirado.
- El runner scripts/wix-published-site-tpv-e2e.mjs ya no escribe anotaciones CMS. Mantiene qaRecordMarker.js para marcar operaciones sintéticas de TPV y generar testRunId.
- El runner permite E2E escritor solo con WIX_TPV_TARGET=published, reconocimiento explícito de escritura sintética LIVE y confirmación de cliente QA. Test Site y Preview continúan read-only.
- Añadido workflow manual .github/workflows/wix-published-site-tpv-synthetic-e2e.yml, con una confirmación humana única, storage state STAFF privado y secretos de cliente QA. No tiene triggers push, pull_request ni schedule.
- El flujo cubre sesión, ventas sintéticas, pagos offline/manuales, replay idempotente, devolución manual en efectivo, movimientos, Ticket X, doble recuento Z y read-back/conciliación.

## Aislamiento AEAT y efectos externos

No se modificaron módulos aeat*.js, services/aeat_validator/ ni el contrato fiscal oficial de Wix. Permanecen:
- AEAT_TPV_FISCAL_WRITES_ENABLED=false.
- AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false.
- Veri*Factu/SIF fuera del MVP productivo; entorno fiscal TEST_EXTERNAL, sin remisión.

El flujo de venta TPV sí llama al adaptador appendAeatFiscalRecordForTpvSale cuando una venta queda pagada y auditada. El adaptador comprueba primero AEAT_TPV_FISCAL_WRITES_ENABLED; al permanecer en false devuelve DEFERRED/AEAT_TPV_FISCAL_WRITES_DISABLED antes de leer la configuración del emisor, construir XML o escribir en el ledger fiscal. El runner ahora exige ese resultado para las cuatro ventas pagadas del simulacro y registra aeatFiscalWriterBlocked=true solo si todas lo acreditan. AEAT_EXTERNAL_COMMUNICATIONS_ENABLED también permanece false.

El runner no invoca pasarela PSP ni captura dinero. Los pagos de tarjeta/Bizum son confirmaciones offline/manuales del simulacro; no se llama a un gateway. La devolución es manual en efectivo: el backend valida que el pago original Wix sea OFFLINE y registra el reembolso nativo con externalRefund=true. Wix registra la devolución externa; el código documenta que no mueve efectivo ni llama a un proveedor de pago. No se invoca refundPayments para tarjeta/Bizum ni un PSP. El workflow exige reconocimiento humano de ventana reservada, Wix Apps LIVE, automatizaciones y notificaciones contenidas, y transacciones ficticias.

## Datos Wix

La retirada afecta al código, no al tenant. No se eliminó la colección física QAE2ESimulaciones, no se cambiaron sus permisos y no se borró ni modificó ninguna fila histórica. El último recuento documentado era 11 elementos, pero no se reconsultó en esta intervención. No se ejecutó cleanup CMS.

## Validación y límites de evidencia

- Inspección de código/contratos: realizada mediante GitHub sobre main y la rama aislada.
- Pruebas offline/CI: pendientes de ejecución sobre el SHA final de la PR; no declarar PASS antes de los checks.
- Wix Runtime/E2E: NOT RUN en esta intervención. No se leyó storage state ni valores de secretos, no se invocaron WebMethods de negocio, no se crearon pedidos/pagos/devoluciones y no se abrió/cerró caja.
- Wix Editor/publicación: sin cambios. La retirada del código en GitHub no significa que el código Velo del sitio Published haya sido sincronizado o publicado.

El workflow manual solo podrá despacharse cuando esta PR se integre en la rama por defecto, con la identidad STAFF y los secretos QA configurados. La integración disponible no expone una acción de dispatch de GitHub Actions; no se ha simulado un dispatch ni se ha declarado un resultado Runtime.

## Criterios PASS del simulacro

1. El informe JSON acredita el SHA ejecutado, testRunId, cliente QA resuelto (sin PII), sesión creada por la ejecución y marcadores sintéticos.
2. Las ventas/pagos offline tienen exactamente un registro de pedido/pago/ledger según contrato; el replay devuelve los mismos IDs.
3. Devolución en efectivo, movimiento, Ticket X y Ticket Z se leen de vuelta y concilian en céntimos; el segundo recuento prevalece.
4. La sesión creada por el testRun queda cerrada y el informe confirma read-back final.
5. externalPaymentsInvoked=0; no se envían notificaciones ni se remite a AEAT.
6. Cualquier fallo deja la sesión/operación en estado explícito para conciliación manual; nunca se adopta o cierra una sesión ajena.

Estado: implementación propuesta en rama aislada; pendiente PR/CI y posterior ejecución manual del workflow. Release permanece NO-GO.
