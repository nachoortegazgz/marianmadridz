# Ejecución — protección QA y preparación Runtime TPV

**Fecha:** 2026-12-23 (Europe/Madrid)  
**Rama:** `fix/tpv-qa-annotation-protection-runtime-20261223`  
**Base:** `main` @ `e2109539bedf04236ff7701cd4d065e1118b9188`

## Resultado implementado

Se añade una protección explícita en `src/backend/qaE2eAnnotations.web.js` para el lote heredado `TPV-1797976047595`. La limpieza exige primero autorización de manager; después la protección se ejecuta antes de la validación UUID y de cualquier lectura o mutación CMS. Así se evita revelar el identificador protegido a usuarios no autorizados. Si se intenta limpiar ese lote, el método rechaza con `QA_E2E_CLEANUP_EVIDENCE_PROTECTED`. Se añade cobertura contractual para el código de rechazo y el orden de ejecución.

Archivos modificados:
- `src/backend/qaE2eAnnotations.web.js`
- `src/backend/tests/qa-e2e-annotations.contract.test.mjs`
- `docs/STATE-NOW.md`

## Verificación y límites

- Revisión estática de los archivos fuente y contrato: realizada.
- Tests unitarios/contractuales sobre esta rama: pendientes de CI; no se declaran superados.
- Wix Site Context: sitio Draft, Editor clásico, Velo activo. Este estado no demuestra aislamiento de CMS ni modo test de Wix Payments.
- El contrato QA inserta exclusivamente en `QAE2ESimulaciones` mediante el WebMethod autenticado `createQaE2eAnnotation`; lectura mediante `readQaE2eAnnotations` exige manager. No se ha invocado el WebMethod ni se ha escrito ningún registro nuevo. Se hicieron únicamente lecturas Graph para inspeccionar biblioteca, jerarquía y permisos del directorio padre.
- Las colecciones nativas de Wix Apps siguen compartidas con Published según la matriz de Runtime. No ejecutar TPV operacional, ventas, caja, cierres ni Bookings writers en este corte.
- El simulador de pagos antiguo mencionado en documentación histórica no está presente en `main`. El flujo actual requiere confirmación externa para tarjeta/Bizum; no hay una pasarela PSP simulada demostrada por el código actual.
- SharePoint/Graph: `QA_ANNOTATIONS_SYNC_ENABLED=false` y writer general deshabilitado. No se ha hecho preflight físico/ACL ni upload/read-back. No activar el writer hasta acreditar ruta, ACL y control de efectos externos.
- AEAT/SIF, Veri*Factu, QR y remisiones permanecen fuera del alcance y sin cambios.

## Resultado Runtime

**NOT RUN / BLOCKED.** No se dispone en esta ejecución de una sesión autenticada Wix Runtime utilizable para invocar los WebMethods Velo. Tampoco hay evidencia actual de que Wix Payments esté en modo test aislado. La batería Preview existente es read-only y no ejecuta anotaciones ni pagos. No se ha intentado sustituir esa carencia mediante REST CMS directo, mocks presentados como Runtime, ni escrituras transaccionales.

## Siguiente paso

Ejecutar la batería de CI de esta rama; después, con storage state autenticado y modo test de pasarela verificado desde Wix, invocar los WebMethods QA desde Runtime para crear anotaciones STARTED/PASS/FAIL y hacer read-back con rol manager. El flujo de pago debe seguir siendo simulación offline determinista hasta que exista una pasarela de pruebas documentada y aislada. La proyección SharePoint requiere preflight separado de ruta y ACL antes de cualquier upload.

## Preflight documental SharePoint — lectura de solo lectura

- Sitio M365 resuelto: `MarianMadridCumplimiento`; biblioteca canónica: `MarianMadrid_RegistroFiscal`.
- Se recorrió la jerarquía física `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/2026/12` mediante IDs Graph reales.
- La ruta contractual `08_Documentos/QA_Annotations/2026/12` no existe: `QA_Annotations` no aparece entre los hijos de `08_Documentos`. No se creó una carpeta alternativa ni se subió ningún fichero.
- El directorio padre `08_Documentos` tiene permisos de escritura concedidos a los principales administrativos de la organización, pero esto no acredita ACL efectiva en la ruta objetivo inexistente ni habilita el writer.
- Por tanto, biblioteca QA: **BLOCKED — ruta física ausente**. Mantener `QA_ANNOTATIONS_SYNC_ENABLED=false` y el writer general cerrado. La provisión de la ruta requiere decisión/acción de gobierno documental y posterior read-back de ACL antes de cualquier upload.

## CI de la implementación

Para el head de PR `bd493666d9b2362bbe4491e0461409ef5ce09eab`, GitHub Actions ejecutó el árbol de merge `dd4c9cac3d0f3742fd95f28b16e71a6730b4a9e9` y terminó SUCCESS:
- Layer 1: 61 suites, 758 aserciones PASS, 0 FAIL.
- Layer 2: 45 suites, 397 aserciones PASS, 0 FAIL.
- Tests P0 modificados: 32 PASS, 0 FAIL.
- Suite offline completa: 101 PASS, 0 FAIL.
- Verificadores SDK eCommerce Cart, eCommerce Transactions y TPV: SUCCESS.
- ESLint, Markdown local links y platform-guards: SUCCESS.

Los commits posteriores hasta `f53ec91963005f91a23a14d485e8ebda2689ff21` solo corrigen documentación de preflight SharePoint; no modifican código ni tests. No hay un resultado de CI acreditado todavía para el último merge SHA `edefe4e2f1b9e9275110a61effe8ffe522497f3c`. Estos resultados son offline/CI y no acreditan Wix Runtime.

## Naturaleza del escenario de pago del runner existente

La inspección de `scripts/wix-published-site-tpv-e2e.mjs` confirma que el caso de pagos parciales no utiliza un PSP en sandbox: llama a `SALE_COLLECT_PAYMENT` con `externalPaymentConfirmed=true`, registra pagos offline en el pedido Wix y exige read-back `PARTIALLY_PAID`/`PAID`. El propio runner contabiliza estas operaciones como `manualOfflinePaymentsInvoked`; `externalPaymentsInvoked` permanece en cero. Esto no es una simulación de Wix Payments y sí produce escrituras en Wix Orders/Payments y ledgers TPV. El workflow `wix-preview-sandbox-tpv.yml` requiere además confirmación visual de CMS Sandbox, reconocimiento explícito de que las colecciones Wix Apps siguen LIVE, ventana QA reservada y controles de automatizaciones/notificaciones. Ninguna de esas condiciones se infiere del estado Draft del sitio. No se despachó el workflow.

**Nota de vigencia CI:** después de ese PASS se endureció el orden de `cleanupQaE2eAnnotations` para autorizar primero al manager y solo después evaluar el ID protegido, y se ajustó el test contractual correspondiente. El SHA actual contiene ese ajuste posterior; no hay checks de CI acreditados para el merge SHA actual. Por tanto el PASS anterior valida la versión previa de la guarda, no el último diff completo. Mantener PR #1642 abierta hasta obtener CI sobre el SHA actual.
