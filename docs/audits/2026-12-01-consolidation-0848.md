# Consolidación de estado y plan de hitos — 01-12-2026 08:48 Europe/Madrid

**Repositorio:** `nachoortegazgz/marianmadridz`  
**Rama base:** `main`  
**Commit base:** `ffa940d59ac026c7307d790a0e198d90a1f70865` (PR #818 fusionada)  
**Sitio Wix:** `188bed94-177c-4bc9-a9f0-35080d874f3e` — Published, Editor clásico, Velo habilitado, EUR / Europe-Madrid.  
**Alcance de esta actualización:** inspección GitHub y registro documental. No se han ejecutado mutaciones Wix ni pruebas de negocio.

## 1. Resumen ejecutivo

- **H1: PARCIAL / NO CERRADO.** El usuario confirma que `STORAGE_STATE_B64` está configurado. La ejecución Runtime #46600048745 demuestra que el secreto fue decodificado correctamente y que Wix CLI autenticó. El navegador, sin embargo, no estableció autenticación efectiva: `authenticatedBrowser=false`, `iframeCount=0`, `TPV_WIDGET_FRAME_NOT_FOUND`. PR #819 añade instrumentación de diagnóstico y sigue abierta.
- **H2: PARCIAL / NO CERRADO.** PR #784 (reconciliación de proyecciones CitasF2) y #785 (encolado de recuperación manual en cancelación pagada) están integradas. Los datos Wix revalidados siguen divergentes; no se ha ejecutado cron ni se han corregido filas ni compensaciones.
- **H3: PARCIAL / NO CERRADO.** PR #814 integrada. Las restricciones de colecciones se verificaron por lectura; faltan pruebas Runtime con identidad CMS_EDITOR y escritor backend autorizado, claims de webhooks y auditoría de ejecuciones de Automations Builder.
- **H4: EN CURSO / NO CERRADO.** PR #816 aclara que Wix Add Payments registra dinero ya recibido; no captura fondos. PR #817 conecta el cobro manual en efectivo con UI/controlador, pero sigue abierta y no tiene aceptación Runtime. Issue #791 mantiene pendiente la decisión de alcance POS y matriz de capabilities.
- **Release:** **NO-GO comercial/operativo**. El sitio está publicado. No ejecutar escrituras E2E hasta demostrar aislamiento real Sandbox/Preview y revisar efectos de Wix Apps/automatizaciones.

## 2. Evidencia Runtime de H1

Ejecución: [GitHub Actions #46600048745](https://github.com/nachoortegazgz/marianmadridz/actions/runs/46600048745)  
Workflow: `.github/workflows/wix-tpv-preview.yml`  
Commit evaluado: `175a34dcb4133f047b6ab1e456d57e90f1b6822c`  
Resultado global: `failure`.

| Paso | Resultado |
|---|---|
| Verificación site binding y URL | SUCCESS |
| npm ci / instalación Wix CLI | SUCCESS |
| Autenticación Wix CLI con CLI_API_KEY | SUCCESS |
| Decodificación y validación Playwright storageState | SUCCESS |
| Instalación Playwright/Chromium | SUCCESS |
| E2E navegador TPV | FAILURE |
| Subida de informe (sin storageState) | SUCCESS |

Diagnóstico de la ejecución: `authenticatedBrowser=false`, `iframeCount=0`, `TPV_WIDGET_FRAME_NOT_FOUND`. La decodificación correcta acredita que el secreto existe y tiene JSON Playwright estructuralmente válido; no acredita que sus cookies sean vigentes, aplicables al dominio de destino o suficientes para abrir el Editor Preview.

**PR #819** (`fix/runtime-tpv-auth-diagnostics`, head `a971214aa37d1bb10c0641447104f1d5b07cf018`) incorpora recuentos de cookies, dominios, origins, expiración y señales de UI de autenticación sin registrar valores sensibles. Sigue abierta. Debe pasar CI y ejecutarse un nuevo Runtime read-only sobre la rama antes de fusionarla o declarar resuelto H1.

### Acciones H1
1. Ejecutar/verificar CI de PR #819; revisar el informe diagnóstico sin exponer cookies ni tokens.
2. Determinar si el storageState corresponde al dominio real de Editor Preview o a la sesión del sitio público; comprobar cookies expiradas, domains y origins.
3. Obtener una sesión de navegador autenticada válida para la URL exacta de Preview; volver a ejecutar `mode=read-only`, `confirm_writes=NO`, `data_isolation_confirmed=NO`.
4. Si el widget sigue ausente, comparar URL efectiva, permisos/rol de miembro, visibilidad del HTML Component, publicación del componente y selector real; corregir la causa, no ampliar selectores a ciegas.
5. Acreditar handshake `MM_READY → MM_CONTEXT → nonce → connected`, build del controlador y correlación con los archivos del commit probado.
6. Cerrar H1 solo con informe Runtime PASS_READ_ONLY, frame/bridge identificados y sin WebMethods de negocio invocados.

## 3. Estado de datos Wix observado en la revalidación read-only de 05:52

### Bookings / CitasF2
- `CitasF2`: 14 registros.
- Seis proyecciones CMS mantienen estado CONFIRMED/PENDING frente a Bookings nativo CANCELED:
  - `b18337da-2326-46fc-89c0-1843b6be0730` — CMS CONFIRMED / nativo CANCELED / PAID.
  - `f137c63a-f704-461e-91bc-3295e853c67d` — CMS CONFIRMED / nativo CANCELED / PAID.
  - `130c2b6c-ff18-4ada-aea5-53e47abdb6a1` — CMS PENDING / nativo CANCELED.
  - `6793e96e-7e24-4128-831d-a70d82506d5b` — CMS CONFIRMED / nativo CANCELED / DUAL_F2.
  - `13c74dc7-b6fd-4c04-b6cf-a516c9e019e8` — CMS CONFIRMED / nativo CANCELED / DUAL_F1.
  - `d813afa4-6769-469a-8106-a7d19b1c954f` — CMS CONFIRMED / nativo CANCELED.
- Un séptimo registro: `38a3d494-1c04-4310-be70-f675cf0a3b47` — CMS PENDING / nativo CREATED.
- PR #784 integra `reconcileMissingConfirmedBookingProjections`; PR #785 integra recuperación manual durable para cancelaciones SIMPLE pagadas sin movimiento fuente único. **No se ha ejecutado el cron ni se ha actualizado ninguna proyección en Wix.**

### Compensaciones / caja
- `ControlOperativo`: tres registros `FISCAL_LEDGER/PENDING_RECOVERY`, todos `attempts=0`.
  1. Refund 18,15 € del pedido `d3a4ada9-6720-4816-bcef-51b7a0b64403`, refundId `c7a5266c-7a19-4550-aa43-ee6cb913fa06`; refund Wix SUCCEEDED, falta ledger fuente.
  2. Compensación de pago 18,15 € del mismo pedido, processor EVENT_LOG_ORDER / BOOKINGS_ONLY.
  3. Compensación 92,45 € del pedido `0749bb38-34b6-4255-988b-34e42138dab7`, processor MANUAL / UNSUPPORTED_ORDER_COMPOSITION; transacción Wix PAID/APPROVED, sin refund.
- `CajaActual=0`; `MovimientosCaja=0` en la revalidación. No inicializar caja ni generar asientos en el sitio publicado.
- No reintentar refunds ni pagos. La resolución requiere reconstruir el ledger fuente, identificar composición del pedido y reconciliar cada importe contra Order/Payment/Refund nativos antes de cualquier compensación.

## 4. Estado de PR abiertas

| PR | Alcance | Estado y decisión |
|---|---|---|
| [#819](https://github.com/nachoortegazgz/marianmadridz/pull/819) | Diagnóstico seguro de storageState y frame TPV | ABIERTA. CI + Runtime read-only de la rama pendientes. |
| [#817](https://github.com/nachoortegazgz/marianmadridz/pull/817) | Conectar cobro efectivo UI → controller → backend | ABIERTA. No fusionar hasta CI completo, revisión de idempotencia/readback y E2E aislado. No ejecutar cobros en el sitio Published. |

PR #818 está fusionada en `ffa940d`. PR #816 documenta semántica Add Payments. PR #784/#785 están integradas. PR #753/#754 cerraron sin merge y no deben reabrirse como implementación pendiente.

## 5. Matriz de hitos y criterios de cierre

### H1 — Bridge / Runtime TPV
**Estado:** PARCIAL.  
**Pendiente:** PR #819; autenticar navegador; localizar iframe/HTML Component; validar handshake y build; Runtime read-only PASS.  
**Aceptación:** informe de Runtime autenticado, frame y bridge correlacionados con SHA, cero escrituras de negocio.

### H2 — Bookings / Members / reconciliación financiera
**Estado:** PARCIAL.  
**Issues principales:** #188, #416, #523.  
**Pendiente:** ejecutar reconciliador en entorno QA controlado; verificar delivery de eventos; resolver 6 divergencias CANCELED y 1 CREATED/PENDING; probar Members Area/Writer F1/F2; reconciliar las 3 compensaciones con evidencia nativa.  
**Aceptación:** proyecciones alineadas sin mutar bookings nativos; pruebas de propiedad de cliente; ledger recuperado con trazabilidad y sin duplicados.

### H3 — Seguridad / permisos / webhooks / automatizaciones
**Estado:** PARCIAL.  
**Issues principales:** #261, #290, #520.  
**Pendiente:** prueba Runtime CMS_EDITOR denegado y writer privilegiado autorizado; prueba claims concurrentes/replay/lease/fencing contra Wix CMS; inspección read-only de run logs y estadísticas de las 8 automatizaciones ACTIVE identificadas históricamente.  
**Aceptación:** evidencia Runtime por identidad/operación, sin disparar automatizaciones ni comunicaciones externas.

### H4 — TPV / pagos / alcance POS
**Estado:** EN CURSO.  
**Issues principales:** #791; PR #817; transversal #435 y #525.  
**Pendiente:** decidir TPV custom vs Wix Mobile POS/SumUp; aprobar matriz de roles y medios de pago; revisar PR #817; demostrar aislamiento Sandbox/Preview; probar una venta sintética en efectivo con recibo, Order/Payment/TPV ledger y readback idempotente; probar X/Z, arqueo, devolución y concurrencia solo en entorno aislado.  
**Aceptación:** contrato de capabilities coherente entre permisos/UI/backend; E2E aislado y reconciliado; no habilitar tarjeta/Bizum sin proveedor/terminal real conectado y validado.

## 6. Backlog transversal priorizado

### P0 — previo a habilitar writers/operación
- [#434](https://github.com/nachoortegazgz/marianmadridz/issues/434): release NO-GO y plan de cierre; mantener gate hasta resolver requisitos críticos.
- [#435](https://github.com/nachoortegazgz/marianmadridz/issues/435): aislamiento Sandbox vs Live y campaña E2E; imprescindible antes de escrituras de prueba.
- [#416](https://github.com/nachoortegazgz/marianmadridz/issues/416): tres compensaciones fiscales pendientes; sin reintentos automáticos.
- [#520](https://github.com/nachoortegazgz/marianmadridz/issues/520): auditoría de automatizaciones Wix; mantenerlas sin cambios y no dispararlas.
- [#290](https://github.com/nachoortegazgz/marianmadridz/issues/290): claims atómicas de eventos; Runtime pendiente.
- [#415](https://github.com/nachoortegazgz/marianmadridz/issues/415): reconciliar MapaStaff y colecciones fiscales ausentes; no inventar DatosFiscales.
- [#441](https://github.com/nachoortegazgz/marianmadridz/issues/441): guard de pedidos POS en webhook; Runtime E2E y recuperación histórica pendientes.
- [#209](https://github.com/nachoortegazgz/marianmadridz/issues/209): SIF/VERI*FACTU; mantener separado del TPV QA. Completar validación productiva antes de su fecha legal aplicable, sin bloquear pruebas no productivas.
- [#525](https://github.com/nachoortegazgz/marianmadridz/issues/525): serialización/CAS de CajaActual; aceptación Runtime de concurrencia pendiente.

### P1 — integridad, experiencia y seguridad
- [#261](https://github.com/nachoortegazgz/marianmadridz/issues/261): permisos CMS y writers backend.
- [#523](https://github.com/nachoortegazgz/marianmadridz/issues/523): reconciliación CitasF2.
- [#188](https://github.com/nachoortegazgz/marianmadridz/issues/188): Members Area, Mis reservas/Mis pedidos y ownership.
- [#211](https://github.com/nachoortegazgz/marianmadridz/issues/211): campaña E2E Bookings/Payments/agentes externos, condicionada a aislamiento.
- [#237](https://github.com/nachoortegazgz/marianmadridz/issues/237): delegar inventario a Wix Stores nativo y eliminar autoridad duplicada.
- [#442](https://github.com/nachoortegazgz/marianmadridz/issues/442): auditoría continua del backlog.
- [#521](https://github.com/nachoortegazgz/marianmadridz/issues/521): escaneo accesibilidad Wix fallido; 121 páginas no evaluadas no equivale a cero findings.
- [#159](https://github.com/nachoortegazgz/marianmadridz/issues/159): emisión de display-token; revisar aceptación Runtime histórica.
- [#164](https://github.com/nachoortegazgz/marianmadridz/issues/164): validar source/origin del bridge calendario en navegador.
- [#291](https://github.com/nachoortegazgz/marianmadridz/issues/291): política removeById y controlType persistido.
- [#162](https://github.com/nachoortegazgz/marianmadridz/issues/162): recuperación de reprogramación dual más allá del TTL de lock.

### P2 — reporting / integraciones
- [#223](https://github.com/nachoortegazgz/marianmadridz/issues/223): persistir snapshot exacto antes de enviar paquetes a gestoría.
- [#173](https://github.com/nachoortegazgz/marianmadridz/issues/173): implementar y verificar export pipeline Wix → SharePoint; no declarar jobs inexistentes.

## 7. Secuencia recomendada de ejecución

1. **Cerrar diagnóstico H1:** completar CI y Runtime read-only de PR #819; arreglar el origen de autenticación/frame antes de nuevas pruebas de negocio.
2. **Resolver Sandbox/Live (#435):** demostrar qué CMS/app context recibe cada escritura y qué notificaciones/triggers se activan; preparar un dataset sintético identificable.
3. **Completar H3 Runtime (#261/#290/#520):** permisos, claims y automatizaciones sin efectos externos.
4. **Completar H2 (#523/#188/#416):** primero reconciliación técnica no financiera; luego revisión manual de cada compensación y pruebas de ownership.
5. **Revisar PR #817:** CI, contrato de cash, idempotencia, persistencia, lectura posterior y no duplicación; fusionar solo cuando los gates de aislamiento y pruebas se cumplan.
6. **Completar H4:** decisión POS, capabilities, venta cash sintética, X/Z, arqueo, devolución, concurrencia y exportación.
7. **Revisar SIF/VERI*FACTU y release (#209/#434):** pruebas de conformidad productiva y decisión GO formal.

## 8. Reglas de evidencia

- `[Verificado en código]`: revisión de código/PR en GitHub.
- `[CI offline]`: suites/contratos estáticos o unitarios; no equivalen a Runtime.
- `[Ejecutado en Runtime]`: workflow Wix/Preview con artefacto y resultado observables.
- `[No comprobado]`: sin evidencia suficiente; no se presenta como PASS.
- No ejecutar escrituras en el sitio Published mientras no exista aislamiento probado.
- No registrar ni subir `STORAGE_STATE_B64`, cookies, tokens ni credenciales a artefactos, issues o commits.
- No reintentar pagos/refunds ni modificar reservas históricas por inferencia.


## 9. Actualización posterior de comprobaciones GitHub

- **PR #819:** Backend offline quality gates SUCCESS y Secret scanning SUCCESS en commit `a971214aa37d1bb10c0641447104f1d5b07cf018`. Su workflow Runtime asociado a `pull_request` terminó FAILURE en la búsqueda del widget; en ese evento el paso `Decode authenticated browser state` figura SKIPPED (el workflow solo decodifica STORAGE_STATE_B64 en `workflow_dispatch`). Por tanto, ese run no valida el storageState autenticado. La ejecución manual #46600048745 sí decodificó el secreto, pero tampoco encontró el iframe.
- **PR #817:** el primer Backend quality gates run #46589391009 falló en Layer 1 con 433 PASS / 1 FAIL. Causa exacta: `src/backend/tests/tpv-widget.contract.test.mjs:225` todavía esperaba `TPV_BRIDGE_NOPAY_...`, mientras que el controlador del cambio cash declara `TPV_BRIDGE_CASH_2026-12-01`. Se actualizó esa aserción en commit `f7fb25ccafb2d2ae23416cd1e5c46ad645229d00`. **No hay todavía check-run nuevo asociado a ese commit**; la corrección está aplicada en la rama de PR, pero no se declara CI PASS.
- **PR #820:** Gitleaks y Backend quality gates estaban `in_progress` en la última lectura de checks. PR abierta, no fusionada. Esperar conclusiones definitivas antes de aceptar la documentación.

