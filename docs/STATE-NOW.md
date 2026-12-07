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
