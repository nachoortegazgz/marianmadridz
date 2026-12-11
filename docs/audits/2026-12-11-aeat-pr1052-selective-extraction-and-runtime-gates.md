# Auditoría selectiva PR #1052 y estado de pruebas Wix Runtime

**Fecha:** 2026-12-11  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Main de partida:** `a8969cfa238ec4e512c53e542fe4f867f5bd2c6e`  
**Checkpoint de código funcional:** `575edc8f9846cdebe60f7d19723961b94465fd2a` (merge #1129).  
**Resultado:** PR #1052 cerrada sin merge; no se importó código divergente.

## 1. Diagnóstico de PR #1052

La comparación de la rama `aeat-mainline-integration-20261209` contra main mostraba 246 commits ahead, 122 behind y 76 archivos modificados. El diff mezclaba módulos AEAT con TPV/Caja, Bookings, SharePoint, políticas de acceso, clasificación sintética y documentación de snapshots CMS. No era una unidad de integración segura.

### Revisión por módulo

| Componente de la PR | Equivalente o conflicto en main | Decisión |
|---|---|---|
| `aeatXml.js` | `aeatRecordBuilder.js` ya serializa RegistroAlta/Anulacion y usa el snapshot fiscal canónico | No importar serializador duplicado |
| `aeatSnapshotAdapter.js` | `aeatFiscalSnapshot.js` + `aeatWixAdapter.js` ya adaptan TPV/eCom al snapshot canónico | No reintroducir contrato legacy `MovimientosCaja.payloadFiscal` |
| `aeatOutbox.js` | `aeatFiscalLedger.js` ya mantiene `AeatFiscalLedger`/`AeatFiscalOutbox`, lock e idempotencia; Fase 3 usa ese contrato | Rechazar segunda outbox sobre `REGISTRO_INTEGRACION` y su wiring a writers TPV |
| `aeatEventXml.js` | `aeatSif.js` reconoce RegistroEvento, pero main no integra este serializador | No importar todavía: acepta `QA/PRODUCTION`, mientras `internalConfig.js::resolveAeatEnvironment` solo permite `TEST_EXTERNAL`; no existe prueba XSD del XML firmado final |
| `aeatXadesClient.js` | `aeatSif.js` ya define contrato de firma y validación de respuesta | No integrar llamada externa sin firmador provisionado, contrato y Runtime probados |
| `mmSecrets.js` ampliado | Nombres de secretos solo son necesarios con cliente externo activo | No añadir secretos sin consumidor validado |
| Workflow de XML/fixtures | `aeat-validator-tests.yml` ya valida bundle XSD y gateway; workflow histórico de generación de fixtures usa `contents: write` | No duplicar pipelines ni habilitar commits automáticos |
| Cambios TPV/Bookings/SharePoint/recordNature | Cambios fuera del alcance AEAT y potencialmente divergentes del main actual | No importar |

### Evidencia técnica determinante

- `src/backend/internalConfig.js` declara `ALLOWED_ENVIRONMENTS: ["TEST_EXTERNAL"]` y `PRODUCTION_APPROVED: false`. La función `resolveAeatEnvironment` rechaza `QA` y `PRODUCTION`.
- El generador de eventos de la PR solo acepta `QA` o `PRODUCTION`; por tanto, no puede alimentar directamente el contrato de firma actual que exige `TEST_EXTERNAL`.
- Los tests de `aeatEventXml.js` comprueban fragmentos/contratos de cadena, pero el pipeline de la PR no genera un evento firmado y no lo valida contra `EventosSIF.xsd`.
- La outbox nueva escribiría un segundo rastro en `REGISTRO_INTEGRACION` desde `cajas.web.js`, mientras el ledger AEAT vigente ya separa `AeatFiscalLedger` y `AeatFiscalOutbox`. No deben coexistir dos fuentes de estado para una misma emisión.
- El cliente XAdES realiza POST autenticado a un endpoint externo; el test usa fetch inyectado/mocks y no demuestra conectividad, certificado, firma real ni ejecución Wix.

## 2. Limpieza realizada

- PR #1052 cerrada sin merge, con la justificación técnica incorporada a su descripción.
- No se fusionó ninguno de sus 246 commits ni se cherry-pickeó código de la rama.
- No se borraron archivos de main: la revisión no encontró un módulo obsoleto de esa PR ya incorporado que deba borrarse del main. Borrar código vigente por similitud nominal sería inseguro.
- PR #1072 ya había sido sustituida por el port selectivo #1129. El generador QR TEST_EXTERNAL permanece en main.
- Main conserva un único flujo fiscal autoritativo: snapshot canónico → builder/ledger → outbox → gateway Fase 3. La disponibilidad real de las colecciones CMS requeridas continúa siendo un gate aparte.

## 3. Wix Runtime — estado actual y límites de ejecución

### Contexto del sitio

[Verificado en Wix GetSiteContext, 2026-12-11]
- Sitio Marian Madrid: `188bed94-177c-4bc9-a9f0-35080d874f3e`.
- Estado: **Draft**, Editor Clásico, Velo habilitado.
- Última actualización indicada por Wix: **2026-12-09 16:28**.
- No se acredita que el SHA actual de GitHub esté sincronizado/cargado en Wix.

### Workflows seguros existentes

- `.github/workflows/wix-preview-sandbox-tpv.yml`: `workflow_dispatch` solamente, TPV autenticado y modo `read-only`, con storage state privado y borrado al terminar. No debe convertirse en trigger automático de push.
- `.github/workflows/wix-published-site-runtime.yml`: smoke anónimo/read-only del sitio publicado; sin storage state y sin escrituras. No prueba el código Draft no publicado ni el Sandbox de Editor.
- `wix.published-site.workflow.contract.test.mjs` y `wix.published-site.tpv-runner.contract.test.mjs` comprueban los guards y las condiciones de no escritura.

### Ejecuciones observadas en HEAD documental `a8969cfa`

- Backend offline quality gates: SUCCESS, run [48865622565](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48865622565).
- Secret scanning: SUCCESS, run [48865622460](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48865622460).
- Run [48865620003](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48865620003), asociado a `wix-preview-sandbox-tpv.yml`: GitHub informa evento `push`, conclusión `failure`; la consulta de jobs devuelve una lista vacía. No hay steps ni evidencia de que Playwright llegara a ejecutarse. Se clasifica como **workflow no ejecutado / sin jobs**, no como test Runtime funcional fallido.
- No aparece una ejecución `wix-published-site-runtime` en los runs del HEAD documental `a8969cfa`; el commit solo cambió documentación, fuera de sus filtros de código.

### Bloqueos y decisión

- No se ha podido iniciar `workflow_dispatch` desde la integración GitHub disponible en esta sesión: expone lectura, operaciones PR/commit y re-run de jobs, pero no una acción de dispatch. No se afirma que el Preview E2E haya corrido.
- La preflight Wix del 2026-12-11 dejó **BLOCKED** el gate de escrituras: no estaba acreditado el aislamiento de todas las automatizaciones/notificaciones y tampoco el SHA Velo cargado.
- No ejecutar creación/cancelación de reservas, checkout, pagos, ventas, refunds, apertura de caja, Cierre Z, CMS writes, crons ni automatizaciones mientras esas precondiciones sigan sin verificarse.
- No usar Wix REST CMS para inferir Sandbox: la consulta documentada de Data Items no expone en su contrato una selección de entorno Preview en la llamada aquí disponible. Las lecturas REST podrían referirse a datos distintos de Editor Preview.

### Próximo paso técnico seguro

1. Desde GitHub Actions, ejecutar manualmente `Wix Preview Sandbox — authenticated TPV read-only` con la URL copiada de Wix Editor Preview y el secreto privado `WIX_TPV_STORAGE_STATE_JSON` ya validado. No añadir el secreto al repositorio ni al informe.
2. Exigir un run con jobs/steps completados y artifact anonimizado; comprobar que el reporte indique `WIX_EDITOR_PREVIEW_SANDBOX`, modo `read-only` y cero WebMethods de escritura.
3. Acreditar por Wix Editor/CLI la sincronización del SHA antes de cualquier prueba de escrituras sintéticas.
4. Mantener el smoke LIVE anónimo separado del Preview Sandbox.
5. Solo después de validar automatizaciones/notificaciones y SHA, abrir un gate específico de pruebas funcionales con datos sintéticos y cleanup manual verificable.

## 4. Estado fiscal y Runtime

- Fiscal: `TEST_EXTERNAL` exclusivamente; `PRODUCTION` bloqueado.
- No se ha conectado un firmador XAdES externo ni se ha enviado información a AEAT.
- No se han modificado CMS, Wix, secretos, Render, SharePoint, pasarela ni publicación.
- [Verificado en CI] Backend y secret scan del HEAD documental.
- [No comprobado] Wix Preview Runtime funcional, ejecución Velo del SHA de GitHub, firma XAdES real, lectura QR física, envío AEAT o aceptación fiscal.
- Release comercial/fiscal: **NO-GO**.


## 5. Endurecimiento adicional del smoke LIVE read-only — PR #1132

La misma PR #1132 incorpora una mejora concreta del workflow `wix-published-site-runtime.yml`:

- Fija `WIX_TPV_TARGET=published`.
- Fija `WIX_TPV_E2E_MODE=read-only`.
- Declara `WIX_STORAGE_STATE_PATH` vacío y verifica que no haya storage state autenticado.
- Rechaza `WIX_TPV_E2E_ALLOW_WRITES` si aparece definido.
- El script `wix-runtime-site-smoke.mjs` rechaza cualquier target distinto de `published`.
- El contrato offline comprueba las nuevas barreras.

Al fusionar #1132, el cambio del propio workflow/script activa el smoke LIVE por su filtro de paths. Esa ejecución solo navega páginas públicas del sitio publicado; no inicia sesión, no llama WebMethods de negocio, no crea reservas/pagos ni modifica CMS. El resultado acredita únicamente el estado observable del sitio publicado en ese momento; no acredita el SHA Velo del Draft ni sustituye el Preview Sandbox.

**Estado al redactar:** CI de PR #1132 en curso; no se declara PASS ni se ha ejecutado todavía el smoke LIVE post-merge.
