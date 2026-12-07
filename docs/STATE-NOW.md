# Estado actual — Marian Madrid

**Corte:** 2026-12-07 08:05 Europe/Madrid  
**Repositorio:** `nachoortegazgz/marianmadridz` · **Rama:** `main`  
**HEAD observado:** `699182358488e32badb62b3b9c8fb34a706a44ad`  
**Release:** **NO-GO comercial** · **Runtime Wix:** no acreditado.

Este documento refleja el estado de GitHub observado en el corte indicado. No certifica que ese SHA esté instalado en Wix Editor ni que el sitio publicado lo esté ejecutando.

## 1. Estado de CI del HEAD actual

[Verificado en GitHub] Ejecuciones asociadas al HEAD `699182358488e32badb62b3b9c8fb34a706a44ad`:

| Workflow | Run | Resultado | Evidencia |
|---|---:|---|---|
| Secret scanning | [47762878994](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47762878994) | SUCCESS | Escaneo completado |
| Backend offline quality gates | [47762879040](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47762879040) | FAILURE | 118 suites; 1.097 PASS; 1 FAIL |
| Wix Runtime E2E — CLI Preview | [47762878890](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47762878890) | FAILURE | Fallo en validación previa del runner/PTy |

La suite que falla en el workflow offline es `wix.preview.workflow.contract.test.mjs`: 25 tests, 24 PASS y 1 FAIL. El log agregado no identifica en su resumen la aserción individual fallida; no atribuirle una causa no demostrada.

El Runtime se detiene en el paso `Validate runtime runner and PTY controller`. No alcanza instalación/autenticación Wix CLI, creación Preview, Playwright, smoke autenticado ni E2E. Por tanto, en este SHA no se ha probado la autenticación Wix ni se ha creado un Preview.

## 2. Trabajo abierto en GitHub

| PR | Rama / SHA | Estado observado | Decisión |
|---|---|---|---|
| [#980](https://github.com/nachoortegazgz/marianmadridz/pull/980) | `fix/wix-preview-fail-fast-20261207` / `3b4cdb5dff124c0a182dd726438b9cdaa518d69a` | Abierta; Backend CI FAILURE; Runtime FAILURE; Secret scan SUCCESS | No fusionar hasta corregir PTY self-test y obtener CI verde |
| [#979](https://github.com/nachoortegazgz/marianmadridz/pull/979) | `docs/c3-development-handoff-20261207` / `074f934b6a226110fc684352e8e235e85773abd3` | Abierta; Backend CI FAILURE; Runtime FAILURE; Secret scan SUCCESS | No fusionar hasta revisar y superar CI |

[Ejecutado en GitHub Actions] En PR #980, el log del 2026-12-07 falla en `scripts/wix-preview-pty.py::self_test`, línea 177: `assert highlighted_source(clean_ansi_publish_selector) == "remote"`. Los pasos posteriores de CI y Runtime quedan omitidos. El diagnóstico de la PR describe la confirmación del selector, pero el código aún no supera su propia prueba.

PR #979 propone crear automáticamente todos los segmentos de carpetas aprobadas en SharePoint y corregir el uso de `@microsoft.graph.conflictBehavior`. Su descripción declara CI no ejecutado por el autor; los runs asociados en GitHub muestran Backend y Runtime FAILURE y Secret scanning SUCCESS. No se han realizado escrituras SharePoint.

## 3. Capa 3 — SharePoint

[Verificado en evidencia externa aportada y documentada el 2026-12-07] El sitio `Marian Madrid - Archivo de Cumplimiento` y la biblioteca `MarianMadrid_RegistroFiscal` están identificados. Preservar el histórico y no crear bibliotecas paralelas.

[Verificado en evidencia Entra aportada] La aplicación dispone del scope Application `Sites.Selected` y se mostró consentimiento administrativo satisfactorio.

[Pendiente] Concesión explícita `write` a la aplicación sobre la site collection correcta y verificación del permiso efectivo.

[Pendiente] Verificar secretos Wix sin revelar valores, clasificación de exportación, mapeo del Choice `TipoDocumento`, carga Graph, PATCH de metadatos, read-back de bytes/metadatos y SHA-256.

[Verificado en documentación de código del SHA base anterior] El contrato revisado detectaba que el manifest solo produce `SYNTHETIC_TEST`, mientras el adaptador contempla `PRODUCTION_CANDIDATE`; no se ha demostrado un productor para esta última clasificación. No resolverlo mediante fecha ni asumir una ruta productiva operativa.

## 4. Estado funcional por dominios

- **Capa 0 / CI:** el HEAD actual no pasa la suite offline completa. La evidencia anterior de CI verde en otros SHA no se traslada al HEAD actual.
- **Wix CLI / Preview:** autenticación básica había pasado en el run histórico 47689709687; la creación Preview falló entonces con `PUBLISH_PIPELINE_TASK_NOT_FOUND` y un segundo timeout. En el HEAD actual ni siquiera se alcanza autenticación porque falla el preflight PTY.
- **Playwright / Runtime:** no ejecutado en el HEAD actual. No existe evidencia de bridge smoke, persistencia, permisos o read-back Runtime.
- **Bookings V2:** correcciones de reservas simples/duales integradas en main según historial; E2E Runtime y read-back pendientes.
- **TPV:** pagos parciales secuenciales, Cierre Z manual por medios, recuperación de justificantes y reserva de stock Wix constan integrados en commits/PR anteriores. No equivalen a aceptación Runtime.
- **Caja / #416:** permanece pendiente reconciliar el singleton legado y las compensaciones/proyecciones identificadas en el snapshot histórico. No ejecutar writers hasta releer el CMS y reconstruir cada origen.
- **Pagos históricos / #972:** pendiente clasificación de pedidos POS históricos y resolución de la discrepancia del pedido #10001. No importar pedidos nativos directamente al ledger TPV.
- **Calendario / #164:** corrección de `MessageEvent.source` consta en código; falta prueba navegador/Preview.
- **Fiscal / #209:** SIF/Veri*Factu no aceptado ni habilitado. Gate independiente para facturación productiva.
- **Hardware:** impresora, cajón y terminal físico no comprobados.

El snapshot CMS anterior identificó tres compensaciones `PENDING_RECOVERY`, dos proyecciones `CitasF2/PENDING_LEDGER` y un singleton `CajaActual` legacy `OPEN/ONLINE/PRUEBA` sin `sessionId`. Es evidencia histórica fechada, no lectura CMS actual; debe releerse antes de cualquier reconciliación.

## 5. Orden de trabajo vigente

1. **Estabilización CI/PTY:** corregir la causa del fallo en `highlighted_source`, cubrir ANSI/prompt real y alinear `wix.preview.workflow.contract.test.mjs`; repetir CI completo.
2. **Recuperar Preview:** ejecutar el workflow desde un SHA integrado y crear Preview sin fallback al dominio publicado. Confirmar la URL Wix Preview.
3. **Runtime read-only:** validar storage state privado, autenticación Playwright, smoke del sitio, bridge, contexto y lecturas CMS.
4. **Reconciliación #416:** releer estado y ejecutar solo writers canónicos aprobados con lock, idempotencia, auditoría y read-back.
5. **Bookings y TPV:** E2E simple/dual y ciclo de caja por sublotes, con efectos externos controlados y evidencia correlacionada.
6. **Capa 3:** permisos Graph, clasificación/metadatos y entrega SharePoint con read-back/checksum.
7. **Fiscalidad y hardware:** completar sus gates independientes antes de aceptación comercial.

Detalle ejecutable: [Checklist de despliegue](DEPLOYMENT-PENDING-CHECKLIST.md). Secuencia funcional: [Plan de cierre por hitos](SEVEN-MILESTONE-CLOSEOUT-PLAN.md). Criterios GO/NO-GO: [Release readiness](RELEASE-READINESS.md). Procedimiento Runtime: [Runbook Wix CLI + Playwright](WIX-RUNTIME-E2E-RUNBOOK.md).

## 6. Reglas de evidencia

- `[Verificado en código]`: inspección directa del SHA indicado.
- `[Ejecutado en GitHub Actions]`: log de un run y SHA exactos.
- `[Ejecutado en Wix Preview/Runtime]`: navegador/Preview, identidad, caso y read-back reales.
- `[No comprobado]`: no existe evidencia suficiente.

CI offline no equivale a Runtime; login CLI no equivale a Preview; Preview no equivale a E2E; Runtime no equivale a conformidad fiscal. No marcar GO comercial por inferencia.


---

## Addendum vigente — 2026-12-07 (sustituye el corte histórico 08:05)

**HEAD main observado:** `a409d2f344894af280bebcb556f1458d730cd44f`.  
**Estado release:** **NO-GO comercial**. Wix Preview queda fuera del procedimiento por decisión del propietario. No se ejecutará smoke online de PR ni Runtime publicado como gate de aceptación de PR.

### Evidencia CI offline del HEAD base

[Ejecutado en GitHub Actions] Run [47807637829](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47807637829):
- Layer 1: 40 suites / 538 PASS / 0 FAIL.
- Layer 2: 18 suites / 295 PASS / 0 FAIL.
- Suite completa: 119 suites / 1.096 PASS / 8 FAIL.
- Los 8 fallos se concentran en `wix.preview.workflow.contract.test.mjs`: contratos heredados que exigían flujo Preview/PTy, ya incompatible con la retirada de Preview.
- La auditoría `npm audit` es online y se excluye de la validación de pull requests. La instalación bloqueada de dependencias sigue siendo necesaria; las suites no deben llamar a servicios externos.

### Candidata consolidada

PR [#994](https://github.com/nachoortegazgz/marianmadridz/pull/994), Draft, rama `fix/published-site-runtime-against-main`, HEAD `0e5d23c2c424566f8e25b9c3804c7e13317b5617`.

Incluye:
- Smoke crawler del dominio publicado en modo exclusivamente read-only, sin autenticación/storage state, sin escrituras y con allowlist HTTPS.
- Workflow de Runtime publicado sin trigger `pull_request`.
- Workflow heredado Wix CLI Preview eliminado de `main` por commit `8806d0e394e42757923159a8f7b64637a8734ed1`; el contrato offline comprueba que no se reintroduzca.
- Sustitución de contratos Preview obsoletos por contrato de ausencia del workflow y del smoke publicado.
- Cuatro pruebas unitarias de normalización/seguridad URL.
- Corrección SharePoint: creación de cada segmento permitido y `conflictBehavior=fail` en query URL.
- Regresión contractual SharePoint.
- `backend-offline-quality.yml` omite `npm audit` y su artefacto en eventos `pull_request`; conserva Layer 1, Layer 2, suite completa, SDK checks y ESLint.

[Verificado en GitHub] Diff de #994: 13 archivos, base main `a409d2f...`, mergeable según metadatos GitHub.  
[Ejecutado en GitHub Actions] Run [47812807958](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47812807958), SHA `a0041d892af1f7b6e2b15b76d43998d8d0f1447b`:
- Layer 1: 40 suites / 538 PASS / 0 FAIL.
- Layer 2: 18 suites / 295 PASS / 0 FAIL.
- Suite completa: 120 suites / 1.084 PASS / 0 FAIL.
- Wix eCommerce Cart V2, Order Transactions y TPV SDK: SUCCESS.
- ESLint: SUCCESS.
- PTY self-test: PASS en ese run. El workflow Wix CLI Preview fue eliminado posteriormente de `main` por `8806d0e`.
[Ejecutado en GitHub Actions] Secret scanning SUCCESS en run [47812807905](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47812807905).
[No ejecutado] No se ejecutó el smoke contra la web publicada, Wix Preview, CMS ni SharePoint real.

PR #995 se cerró como duplicada/sustituida: su cambio SharePoint está incluido en #994. PR #979 permanece Draft con documentación/handoff antiguo; #983 permanece Draft por diff fiscal/TPV inseguro; #982 requiere reconciliación documental.

### Orden vigente de ejecución

1. Ejecutar exclusivamente la batería offline de #994: `npm ci`, Layer 1, Layer 2, `npm test`, tres verificadores SDK y ESLint.
2. Corregir cada fallo real con diff y repetir la suite afectada y la suite completa.
3. No ejecutar Wix Preview ni Runtime online de PR. El smoke publicado queda fuera de aceptación de PR y no se despacha desde esta fase.
4. Resolver #416 sin writers automáticos: el titular ya clasificó #10032/#10033 como QA sintético; validar canal POS y medio nativo, y definir disposición auditada de las tres compensaciones y reconciliación CitasF2.
5. Completar Bookings/TPV offline y después preparar pruebas operativas separadas, sin confundirlas con tests offline.
6. Completar SharePoint con grant efectivo, productor de clasificación, mapeo de metadatos y read-back real cuando se autorice la integración.
7. Mantener gates fiscal y hardware separados. Release continúa NO-GO.

### Certeza

- [Verificado en código] Cambios de #994 y diffs en GitHub.
- [Ejecutado en GitHub Actions] Solo resultados del HEAD base `a409d2f...` citados arriba.
- [Ejecutado en GitHub Actions] Tests completos PASS sobre el código SHA `a0041d8...`; el guard adicional de canal POS y su regresión se añadieron después y siguen pendientes de ejecución.
- [No comprobado] CMS actual, Bookings Runtime, TPV Runtime, SharePoint write/read-back, fiscalidad y hardware.


### G1 — snapshot Wix real y bloqueo P0 #416 (2026-12-07)

[Ejecutado en Wix Runtime, solo lectura] Se consultaron 13 colecciones nativas, las órdenes eCommerce #10032/#10033, sus transacciones y los dos bookings asociados. No se modificó ningún registro.

**Órdenes:**
- #10032: `demo=false`, `APPROVED`, `PAID`, 92,45 EUR; dos productos + un servicio Bookings; sin refund. Su recuperación está clasificada `UNSUPPORTED_ORDER_COMPOSITION` / `MANUAL`.
- #10033: `demo=false`, `APPROVED`, `FULLY_REFUNDED`, 18,15 EUR; refund Wix `SUCCEEDED`, `externalRefund=false`. Su compensación de refund permanece `WAIT_FOR_ORIGINAL_ORDER_LEDGER` / `ORIGINAL_ORDER_LEDGER_MISSING`.

**Bookings V2:** ambos bookings están `CANCELED` pero `paymentStatus=PAID`. Los espejos `CitasF2` siguen `CONFIRMED`, `PENDING_LEDGER`, `totalAmount=0`, `cashMovementId=null`. El booking del pedido #10033 sigue PAID en Bookings aunque el eCommerce order está FULLY_REFUNDED.

**CMS/TPV:** `CajaActual` contiene un único singleton `PRUEBA`/OPEN con apertura y cierre iguales y 0 importes; `MovimientosCaja=0`; `TransaccionesTPV=0`; `LibroAsientosContablesDetalle=3` filas `SIMULATED_ONLY`/NOT_SENT; `HistoricoCierresZ=1` fila SIMULATED/NOT_SIGNED/NOT_SENT. `RegistroIntegracion=2` contiene únicamente eventos TPV-E2E no relacionados con esos pedidos.

**Conclusión corregida:** el titular ya confirmó #10032/#10033 como QA sintético en la auditoría de 2026-11-23. Wix `demo=false` solo indica que no se marcaron como Test Purchase Flow; no prueba liquidación externa. Ambos pedidos son POS, métodos `Cash`/`Other Payment Method`, `providerTransactionId=null`. El problema es la discrepancia POS frente a payload histórico ONLINE, más las proyecciones CitasF2 desactualizadas y tres compensaciones sin disposición terminal. No reintentar ni crear ledger productivo. Evidencia en [#416](https://github.com/nachoortegazgz/marianmadridz/issues/416).
