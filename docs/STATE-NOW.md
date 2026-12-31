# ESTADO CONSOLIDADO — 2026-12-31 (post PR #2310 y #2308)

**main HEAD verificado:** `bbc9f084e6f1972b7db549257889d8b9f7c4374a` (merge #2308; incorpora como padre el merge #2310 `b1c96bafeafc5cde1f2ab941936f159f307fd3d9`).
**HEAD funcional TPV:** `86623f506ea51396929de44bc23b3015a53d36e3` (#2309); corrección de ACL/UI TPV integrada en #2310. **PR abiertas verificadas:** 0. **Issues abiertas observadas:** 32. **RELEASE: NO-GO.**

## GitHub y CI

PR integradas:
- #2292 `b82e90f14de7989912c5fb930a6990121fe1dd4f`, #2293 `75a065040a33759c3993ecd241a49e50e8a68b45`.
- #2294 `629cb96bb0ffa4799b304bd5293b9e55e35ecd4e`, #2295 `59e2ae255076f025fb8c0940555434ab01b1e868`, #2297 `3375b4aaf5ecd2023f79608843df71c7775c5593`, #2299 `347e0b5aba4a8471955b6f4f48cdc8c253e83f56`.
- #2300 fix de timestamp TPV `265cd1e4ce4f9c35f7296a79b23c0dd064b98fb1`.
- #2304 test contractual `1c65574bd2e6131d7a01cae35c542c25f638147f`.
- #2306 test contractual acotado `bdccc78335c834b34be36af6ce34c3b37b2526e5`.
- #2309 interfaz TPV táctil, teclado numérico, test contractual y conciliación Wix/CMS `86623f506ea51396929de44bc23b3015a53d36e3`.
- #2310 integrada por squash en `b1c96bafeafc5cde1f2ab941936f159f307fd3d9`: ACL nativa Wix como único filtro de acceso/visibilidad de la página TPV; `#htmlTPV` sin gating de roles/capacidades, conservando precondiciones operativas y guards backend.

CI de PR #2309, head `c4066f44030a82035c684e132010914f0f899d38`:
- Backend offline quality gates: [52903907508](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52903907508) — SUCCESS (Layer 1, Layer 2, suite offline completa, P0, verificadores SDK Wix y ESLint).
- Wix platform guards: [52903907580](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52903907580) — SUCCESS.
- Documentation quality: [52903907493](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52903907493) — SUCCESS.

CI post-merge reconsultado sobre `main@bbc9f084e6f1972b7db549257889d8b9f7c4374a`: Backend quality gates, platform-guards y Markdown local links, los tres `completed/success`. Para #2310, los mismos tres checks también terminaron `success` tanto en su head `a751d5eff4dc8e71c4a130c67599b60a8366910f` como en su merge commit `b1c96bafeafc5cde1f2ab941936f159f307fd3d9`. Estos resultados acreditan CI offline/plataforma estática, no Wix Runtime ni aceptación externa.

La protección de `main` sigue sin verificar: la consulta previa devolvió HTTP 403 al consultar branch protection. CI SUCCESS no demuestra que los checks sean obligatorios. La búsqueda GitHub `repo:nachoortegazgz/marianmadridz is:open` devolvió cero PR abiertas en esta revalidación.

## Código y deuda

- PR #2285 retiró la generación/eliminación de trazas sintéticas y los marcadores QA automáticos; se conserva lectura histórica.
- PR #2288 incorporó capacidades derivadas en backend; corrección posterior en PR #2310 retira su consumo desde `#htmlTPV`. Los guards server-side permanecen independientes de la visibilidad de página.
- PR #2291 añadió nombres accesibles a seis controles dinámicos TPV y contratos de accesibilidad/Wix Apps.
- PR #2309 auditó 56 botones estáticos (33 IDs únicos); el único ID sin listener es `tabPersonalizada`, deshabilitado deliberadamente. Añadió teclado numérico accesible para `#paymentAmount` y rediseño táctil modular.
- PR #2300 declara un único `operationTimestamp` en `registrarVentaCore`; metadatos de venta y payment intents reutilizan esa instancia.
- PR #2304/#2306 añadieron contrato para el timestamp compartido. La prueba duplicó una aserción equivalente en dos rangos; esta PR documental/test elimina la aserción redundante y conserva la más estricta, dentro de `paymentSelection`.
- PR #1959/#1962: tender offline/mixto/no conciliado deriva a `MANUAL_REVIEW_REQUIRED`; #1918 sigue pendiente de Runtime/read-after-write, retry incierto, idempotencia y conciliación end-to-end.
- La deuda de SDK Wix/lockfile y catálogo legado permanece delimitada; no eliminar paquetes sin reconciliación con módulos instalados y read-back CMS.
- Auditoría TPV de acceso/roles/botones/colecciones: [2026-12-31](audits/2026-12-31-tpv-access-roles-buttons-cms.md). Corrección posterior: HTML sin `state.access`, `CONTROL_CAPABILITY_BY_ID` ni condiciones de rol; el teclado/pagos dependen solo de sesión, quote y estado operativo. ACL live: seis colecciones operativas PRIVILEGED (read/insert/update/remove), `ServiciosCatalogo` y `ComplementosCatalogo` CMS_EDITOR; sin specialPermissions. Datos leídos: `TransaccionesTPV=8` QA simulados, `MovimientosCaja=1` QA, `CajaActual=0`, `HistoricoCierresZ=0`, `CitasF2=24` (una SYNTHETIC_TEST; todas NOT_PAID), `ControlOperativo=194`; cero `TPV_AUDIT_EVENT` y locks TPV.
- Contrato backend de identidad se conserva para proteger WebMethods. En la UI TPV no hay filtros por identidad/rol/capacidad; la entrada/visibilidad de la página corresponde exclusivamente a Wix Members nativo. La ACL efectiva y el acceso de cada tipo de cuenta siguen pendientes de Runtime.
- Conciliación live Wix 2026-12-31: Bookings Services V2 70 visibles (70/70 IDs en `ServiciosCatalogo`; 24 adicionales CMS marcados `clientHidden=true`); Stores Catalog V3 24 productos; 34 add-ons nativos coincidentes y 37 IDs CMS no referenciados por servicios visibles. `TransaccionesTPV` contiene 8 filas QA simuladas; `MovimientosCaja` 1 evidencia QA; `CajaActual` y `HistoricoCierresZ` devolvieron 0; `ControlOperativo` 194; `CitasF2` 24. Detalle: [auditoría TPV UI / Wix 2026-12-31](audits/2026-12-31-tpv-ui-native-wix-reconciliation.md).

## Estado Wix y aceptación

No se realizó una nueva lectura autenticada de Wix en este corte; la lectura documentada en auditoría #2291 y snapshots anteriores no se reutiliza como estado actual. No se ha demostrado sincronización Git→Editor, ACL efectiva de página para cada tipo de miembro, Preview/Runtime, E2E autenticado ni lector de pantalla real. La verificación TPV incorporada en #2310 es estática/contractual. **Estado externo: NOT RUN / pendiente**, no PASS.

## Gates e invariantes

- AEAT/Veri*Factu: `AEAT_TPV_FISCAL_WRITES_ENABLED=false`; producción no aprobada; único entorno permitido `TEST_EXTERNAL`.
- SharePoint: sincronización incremental general sin interruptor global; el cron `syncSharePointRegistryJob` invoca el runner normal. `EXECUTION_TRACES_SYNC_ENABLED=false` sigue siendo un gate independiente y mantiene excluido `executionTraces`. La ejecución Runtime/Graph, ACL efectiva, upload/read-back y conciliación E2E siguen pendientes de aceptación.
- Fichajes: `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- Hardware TPV no homologado; no inferir captura/settlement real de tarjeta o Bizum.
- No usar Wix Test Site como sandbox aislado sin demostrar aislamiento de CMS y efectos externos.
- No ejecutar cobros, notificaciones, automatizaciones, writers externos, remisiones AEAT ni publicación sin autorización y gates.

## Bloqueadores prioritarios

**P0:** #520 automatizaciones activas; #1212 checkout Bookings no productivo; #1210 lifecycle F2; #1204 pago tardío Cart V2; #525 CAS/serialización CajaActual; #290 claims webhooks; #416 compensaciones/caja; #441 webhook fiscal POS.

**P1:** #1918 aceptación Runtime de pagos offline; #1616 roles TPV Runtime; #210 branch protection; #2255 Wix Editor/GitHub; #2254 privacidad Members; #2236 My Bookings F1-only; #522 flags de pago; #291 política CMS; #261 ledgers; #173 SharePoint/Graph (issue conserva diseño QA antiguo que debe reconciliarse); #188/#211 E2E; #164/#159/#162 seguridad y recuperación Bookings; #237/#224/#972 integraciones de inventario, staff y POS.

**P2 / fuera MVP:** #1931 SDK Wix; #1902 Members Area; #415 MapaStaff/DatosFiscales; #209 Veri*Factu; #1792 AEAT/calendario; #1640 backlog general.

## Siguiente trabajo

1. Resolver integridad #525/#290/#416 con pruebas controladas, correlación y read-back en entorno realmente aislado.
2. Obtener entorno Bookings no productivo realmente aislado y resolver #1212/#1204/#1210.
3. Completar aceptación Wix Runtime de ACL de página/roles backend, TPV, F1/F2, pagos offline y accesibilidad asistiva.
4. Verificar por lectura autenticada el estado actual de Wix Editor/Published, Apps, ACL y conciliación CMS; documentar SHA sincronizado. No publicar ni ejecutar escrituras comerciales como parte de esta fase.
5. Reconciliar SharePoint/Graph: identidad app-only efectiva, grant/ACL, upload/read-back hash, cursores/idempotencia y conciliación E2E; `EXECUTION_TRACES_SYNC_ENABLED=false` sigue excluyendo trazas.
6. Obtener permisos de administración GitHub para verificar/proteger `main` y required checks.

**Regla:** ningún PASS offline equivale a Runtime/E2E. No declarar release GO sin read-back y aceptación operativa.


## Referencia funcional histórica exigida por contrato

**Baseline funcional previo a barreras de seguridad verificado:** `b4c6b495c49b4bcf462686b06608d0c91e8d7220`. Es una referencia histórica contractual; no es HEAD actual ni evidencia de publicación o Runtime.

TPV y lectores operan sobre la **misma colección física `MovimientosCaja`**. **No hay dos colecciones físicas ni una caja unificada**; distinguir ledger físico, proyecciones y fuentes nativas por contrato.

Release comercial permanece **NO-GO** hasta completar aceptación Runtime/E2E, conciliación y criterios del propietario.
