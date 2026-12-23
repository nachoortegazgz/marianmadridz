# Ejecución — protección QA y preparación Runtime TPV

**Fecha:** 2026-12-23 (Europe/Madrid)  
**Rama:** `fix/tpv-qa-annotation-protection-runtime-20261223`  
**Base:** `main` @ `e2109539bedf04236ff7701cd4d065e1118b9188`

## Resultado implementado

Se añade una protección explícita en `src/backend/qaE2eAnnotations.web.js` para el lote heredado `TPV-1797976047595`. La protección se ejecuta al comienzo de `cleanupQaE2eAnnotations`, antes de la validación UUID y de cualquier lectura o mutación CMS. Si se intenta limpiar ese lote, el método rechaza con `QA_E2E_CLEANUP_EVIDENCE_PROTECTED`. Se añade cobertura contractual para el código de rechazo y el orden de ejecución.

Archivos modificados:
- `src/backend/qaE2eAnnotations.web.js`
- `src/backend/tests/qa-e2e-annotations.contract.test.mjs`
- `docs/STATE-NOW.md`

## Verificación y límites

- Revisión estática de los archivos fuente y contrato: realizada.
- Tests unitarios/contractuales sobre esta rama: pendientes de CI; no se declaran superados.
- Wix Site Context: sitio Draft, Editor clásico, Velo activo. Este estado no demuestra aislamiento de CMS ni modo test de Wix Payments.
- El contrato QA inserta exclusivamente en `QAE2ESimulaciones` mediante el WebMethod autenticado `createQaE2eAnnotation`; lectura mediante `readQaE2eAnnotations` exige manager. No se ha invocado el WebMethod ni se ha escrito ningún registro nuevo.
- Las colecciones nativas de Wix Apps siguen compartidas con Published según la matriz de Runtime. No ejecutar TPV operacional, ventas, caja, cierres ni Bookings writers en este corte.
- El simulador de pagos antiguo mencionado en documentación histórica no está presente en `main`. El flujo actual requiere confirmación externa para tarjeta/Bizum; no hay una pasarela PSP simulada demostrada por el código actual.
- SharePoint/Graph: `QA_ANNOTATIONS_SYNC_ENABLED=false` y writer general deshabilitado. No se ha hecho preflight físico/ACL ni upload/read-back. No activar el writer hasta acreditar ruta, ACL y control de efectos externos.
- AEAT/SIF, Veri*Factu, QR y remisiones permanecen fuera del alcance y sin cambios.

## Resultado Runtime

**NOT RUN / BLOCKED.** No se dispone en esta ejecución de una sesión autenticada Wix Runtime utilizable para invocar los WebMethods Velo. Tampoco hay evidencia actual de que Wix Payments esté en modo test aislado. La batería Preview existente es read-only y no ejecuta anotaciones ni pagos. No se ha intentado sustituir esa carencia mediante REST CMS directo, mocks presentados como Runtime, ni escrituras transaccionales.

## Siguiente paso

Ejecutar la batería de CI de esta rama; después, con storage state autenticado y modo test de pasarela verificado desde Wix, invocar los WebMethods QA desde Runtime para crear anotaciones STARTED/PASS/FAIL y hacer read-back con rol manager. El flujo de pago debe seguir siendo simulación offline determinista hasta que exista una pasarela de pruebas documentada y aislada. La proyección SharePoint requiere preflight separado de ruta y ACL antes de cualquier upload.
