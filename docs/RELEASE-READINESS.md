## Addendum vigente — revalidación 2027-01-01

- **GitHub:** `main@cd3fbb62685803ac921e4a917ab297dd9f63888d`; PR #2397/#2399/#2400 integradas. CI de las PR: Backend quality, platform guards y Documentation quality SUCCESS en los SHA revisados.
- **AEAT:** `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false`, `PRODUCTION_APPROVED=false`, `TEST_EXTERNAL`. El gate evita ledger/outbox AEAT desde TPV; código AEAT oficial sin cambios.
- **Wix:** Site en Draft; CMS sigue compartido/LIVE. CajaActual 1 OPEN/300 EUR con `environment=OPERATIVO`, sin marcador PRUEBA y sin movimiento vinculado. No inicializar ni resetear.
- **CMS:** MovimientosCaja=1 QA evidence de 25 EUR con metadata synthetic/fixture/testRun, sin marcador PRUEBA estándar; TransaccionesTPV=14 simulated sin marcadores PRUEBA reconocibles; CitasF2=25 sin marcadores PRUEBA reconocibles; ControlOperativo=200; AeatFiscalLedger=0; AeatFiscalOutbox=0.
- **TPV Preview:** PR #2400 corrigió el reintento tras carrera de hidratación y su test; CI de los tres workflows SUCCESS. Runtime read-only debe volver a ejecutarse autenticado; no hay Runtime PASS aún.
- **Web pública:** la web publicada sigue mostrando `Bobby Fitness Studio`; la página legal contiene marcadores de plantilla y el enlace ODR ya discontinuado. No se editó ni publicó; los datos legales necesitan validación del titular.
- **Anotación E2E:** el workflow valida `human_annotation` y la incluye en el run-name, pero `scripts/wix-published-site-tpv-e2e.mjs` no la lee ni la persiste en `ControlOperativo`; no existe read-back CMS de esa anotación. No ejecutar el workflow hasta cerrar este gap.
- **Decisión:** **NO-GO**. E2E de escritura bloqueado por CajaActual declarada OPERATIVO y ausencia de anotaciones PRUEBA reconocibles en registros existentes. No cobros, notificaciones, writers externos, jobs ni remisiones AEAT.

---

## Addendum histórico — revalidación 2026-12-31

- **Base funcional:** `main` @ `91c199e07ec04331a8c47c0fa699a2551ee4b661`; PR #2337/#2338/#2339/#2341/#2342/#2343/#2344/#2348/#2349/#2350 integradas. PR #2351 documental fusionada en `3bb1e4c602715e966c6f12269ef83ed304b2b8ef`.
- **SharePoint:** sincronización general autorizada por el propietario. PR #2374 propone retirar el latch global y mantener cron horario directo; hasta su merge, `main` conserva `SHAREPOINT_SYNC_CONFIG.ENABLED=true`. `EXECUTION_TRACES_SYNC_ENABLED=false` permanece independiente. Preflight, permisos Graph app-only efectivos y upload/read-back requieren aceptación Runtime.
- **AEAT:** TEST_EXTERNAL únicamente; producción no aprobada; escrituras fiscales y comunicaciones externas deshabilitadas. Blueprint `exs-dcr6ng3l550s73ead2rg` creado en Nacho's workspace (`autoSync=false`, `existingResources=create_new`); plan `need_payment_info` en DB/API/worker, `resources=[]`, cero recursos desplegados y cero llamadas AEAT.
- **Wix live read-only:** 24 productos (21%); 94 servicios (70 visibles, 24 ocultos; default Servicios 21%). ControlOperativo=199 (5 COMPENSATION COMPLETED, 2 claims FAILED_RETRYABLE, 21 ALERT sin expiresAt); CitasF2=25; CajaActual=1 OPEN con 300 EUR, difference=0 pero `posIntegrationStatus=PENDING_RECONCILIATION`.
- **Bloqueo de integridad:** 19 reservas nativas CANCELED/PAID no tienen proyección CitasF2; 5 pedidos eCommerce PAID con pagos APPROVED y cero refunds, 14 sin pedido PAID correlacionado. Issue #523 reabierta P0. Issue #416 actualizada por falta de ledger/outbox y reconciliación de caja.
- **Privacidad P0 en verificación:** Members/FullData=13 y Members/PublicData=9, ambas read=ANYONE; `custom_alergias-med` defaultPrivacy PRIVATE, email custom PUBLIC; perfiles visibles a miembros autenticados (9 PUBLIC/4 PRIVATE). Issue #2254 elevada a P0; no se leyeron valores ni se modificaron permisos.
- **Release:** **NO-GO**. No se han ejecutado cobros, reservas, refunds, escrituras CMS, sincronización Graph, remisiones AEAT ni cambios de ACL. Los snapshots inferiores son históricos y no deben ejecutarse como checklists vigentes.

# Release readiness — evidencias históricas y gates

> **Lectura obligatoria:** este documento conserva gates y evidencias de cortes anteriores; sus tablas de configuración/estado no son lectura live. Para estado actual, SHA, CI y bloqueadores consulta [STATE-NOW](STATE-NOW.md). La decisión vigente es NO-GO hasta evidencia Runtime/E2E y aceptación. Revalidar cada flag y recurso en código/tenant antes de actuar. Los addenda están fechados y no convierten una observación histórica en estado actual. Los bloques de configuración/estado del cuerpo son snapshots antiguos (2026-12-18 a 2026-12-24); sus títulos originales con la palabra “vigente” se refieren solo a aquella fecha. No ejecutar sus checklists ni reutilizar estados Wix Draft, HTTP 404, configuración CMS, QA marker, PR o workflows sin revalidación. **Addendum 2026-12-31 — decisión posterior del propietario:** se retiró `SHAREPOINT_SYNC_CONFIG.ENABLED`; el cron horario invoca el runner incremental normal. Se conservan los controles de privacidad/proyección, permisos Graph, lock, idempotencia y cursores CAS, además del gate independiente `EXECUTION_TRACES_SYNC_ENABLED=false`. Esta modificación de código no acredita ejecución Runtime/Graph ni aceptación E2E. AEAT/Veri*Factu continúa sellado en TEST_EXTERNAL. El estado operativo actual está únicamente en STATE-NOW.

**Base histórica:** `0d538451bae7eb2a672b943bc1845a7810b3bce6`. Para el corte vigente consulta [STATE-NOW](STATE-NOW.md); el último baseline de código/runner verificado tras PR #1668 es `339e61a9b422064d74da5c0d28b55df3d9bf01c6`; el último corte documental tras PR #1669 es `17d2a53f5025de84b95c83cc362797c9944ed2b1`.  
**Veredicto:** **NO-GO**. No autoriza publicación Wix, producción, pagos reales, notificaciones, escritores fiscales ni activación automática de Power Automate.

## Addendum vigente — corte 2026-12-31 post PR #2310 / #2308

- **[VERIFICADO EN GITHUB]** PR #2310 integrada en `b1c96bafeafc5cde1f2ab941936f159f307fd3d9`; PR #2308 integrada en `bbc9f084e6f1972b7db549257889d8b9f7c4374a`. PR abiertas verificadas: **0**.
- **[VERIFICADO EN CI]** Backend quality gates, platform-guards y Markdown local links terminaron SUCCESS en `main@bbc9f084e6f1972b7db549257889d8b9f7c4374a`; los tres checks también SUCCESS en el head y merge SHA de #2310.
- **TPV #2310:** ACL nativa de Wix Members como único filtro de acceso/visibilidad de la página; `#htmlTPV` no aplica gating de rol/capacidad. Los guards backend de WebMethods se mantienen. No se acredita ACL efectiva, Runtime, accesibilidad asistiva ni E2E.
- **SharePoint #2308:** retirado `SHAREPOINT_SYNC_CONFIG.ENABLED`; cron horario invoca runner incremental con controles de privacidad/proyección, Graph, lock, idempotencia y CAS. `EXECUTION_TRACES_SYNC_ENABLED=false` permanece independiente. No se acredita Runtime/Graph, ACL efectiva, upload/read-back ni conciliación E2E.
- **[NO VERIFICADO]** No se realizó nueva lectura autenticada Wix/M365, despliegue, Preview/Runtime, sincronización real, pagos, escrituras comerciales ni publicación. Branch protection/required checks sigue sin verificar (consulta de API previa HTTP 403).
- **Veredicto: NO-GO.** CI offline/estático no sustituye Runtime, tenant, E2E, read-back ni aceptación operativa. El estado actual y las prioridades se mantienen en [STATE-NOW](STATE-NOW.md).

## Addendum histórico — corte 2026-12-30 (superseded by the 2026-12-31 addendum above)

- **[VERIFICADO EN CÓDIGO]** `src/backend/internalConfig.js`: sin interruptor global SharePoint, `AEAT_TPV_FISCAL_WRITES_ENABLED=true`, `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false`, `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false`, `ALLOWED_ENVIRONMENTS=["TEST_EXTERNAL"]`. El writer general está habilitado en código; no se infiere que el Runtime Wix/Graph haya completado upload/read-back.
- **[OPERADOR — evidencia externa aportada]** Entra `Sites.Selected` exclusivo, grant sitio `write`, preflight app-only Wix Runtime PASS y 28 particiones mensuales 2026/12 + 2027/01 PRESENT. **[VERIFICADO EN API M365 en read-back previo]** carpetas 03_Cierres_Z_Diarios/2026/12 y /2027/01, 07_Facturas/2026/12 y /2027/01, y 08_Documentos/Ejecuciones/2026/12 y /2027/01 existen y son legibles. La consulta de ChatGPT no inspeccionó las 28 rutas individualmente ni la consola Entra.
- **[VERIFICADO EN CÓDIGO]** Facturas Wix enrutan a `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/07_Facturas/{YYYY}/{MM}`; facturas de proveedores se custodian en `02_Documentacion_Gestoria/{YYYY}/{MM}/01_Facturas_Recibidas` según decisión del propietario. No usar las carpetas manuales iniciales como destino del dominio Wix invoices.
- **[OPERADOR — evidencia externa aportada]** Reservas: canales PRESENCIAL + ONLINE habilitados, depósito 0 EUR, presencial sin pasarela y online con Checkout; 24 parejas de catálogo dual. La aceptación E2E de ambos canales y de disponibilidad sigue pendiente.
- **TPV:** soporte POS offline, modales protegidos y exportes CSV constan en historial de implementación; la aceptación Runtime sigue pendiente. Bootstrap `CAJA_PRINCIPAL` (0→1) exige recuento físico y operador.
- **PR #2244:** [VERIFICADO EN API GITHUB] mergeada en `e2a10c2595a286cc91966624ba4dcd4039c57637`; Backend offline quality gates y Wix platform guards SUCCESS en head `407739286ec600ffa7120d0eb0d158ec1763a5b8`. El E2E externo falló antes del submit con `BOOKING_QA_WRONG_SERVICE`; cero reservas/escrituras/notificaciones, cleanup no requerido. El merge incorpora runner y guardas, no acredita booking E2E PASS.
- **Limpieza cutover pendiente:** carpeta raíz vacía `2026/T4`, dos sondas `MM_QA_PERMISSION_PROBE_*.txt` y `QA-RAW-ROUTE-20261218-documentos.json`. No borrar desde esta PR ni alterar ACL de Auditoría.

**Veredicto:** **NO-GO**. No publicar Wix, no activar SharePoint sync/cron/PA writers ni AEAT. Las evidencias de infraestructura no sustituyen E2E, conciliación, bootstrap de caja ni aceptación operativa.



## Snapshot histórico de entorno Wix — 2026-12-24 (no operativo)

El propietario confirma Test Site `https://www.marianmadrid.es/?rc=test-site`, CMS propio exclusivamente LIVE (Sandbox eliminado) y Payments simulado en TEST. El Test Site comparte las colecciones CMS con Published y no constituye aislamiento. PR #1655 alinea el workflow TPV a read-only manual y elimina su modo de escritura; no se ha despachado. Los runners de Bookings read-only también apuntan a `rc=test-site`; el workflow `wix-booking-preview-runtime.yml` de escritura está deshabilitado fail-closed por PR #1663 y no carga secretos ni ejecuta el runner. La falta de evidencia de Payments TEST/contención de notificaciones impide reactivarlo. GetSiteContext del 2026-12-24 registró Draft; la lectura posterior del 2026-12-28 registró Published. Ninguna lectura demuestra sincronización Git→Wix ni aceptación Runtime. Payments TEST, automatizaciones, notificaciones y read-back LIVE requieren evidencia Runtime. Release continúa **NO-GO**.

## Gates de código y configuración

| Control | Estado en main |
|---|---|
| Latches globales `RAW_SOURCE_CAPTURE_MODE` y `EXTERNAL_INTEGRATION_READ_ONLY` | Retirados |
| Módulo temporal `rawCaptureWindow.web.js` | Retirado |
| Exportación C3 documental a SharePoint | Gate global retirado por PR #2223; `syncSharePointRegistryJob` programado cada hora y runner con dominios por defecto. Puede escribir si se publica; Runtime/Graph/ACL/upload/read-back no verificados. RELEASE NO-GO hasta aceptación |
| `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED` | `false` |
| `AEAT_TPV_FISCAL_WRITES_ENABLED` | `false` |
| `STAFF_CLOCKING_CONFIG.WRITES_ENABLED` | `false` |
| `BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED` | `false` |
| RAW delivery | `GRAPH_QA_DELIVERY_ENABLED` y `EXPORT_TARGET_MODE="QA_SINTETICO"`; no equivalen a aprobación de producción |
| Endpoint `get_rawSourceReconcile` | NO VERIFICADO: `src/backend/http-functions.js` y el export no existen en la rama inspeccionada; no declarar ni provisionar token hasta implementar y probar |

## Evidencia física M365

- Cuatro listas `MM_Integration*` creadas, alineadas 1:1 con SCHEMAS, cuatro índices únicos y herencia rota.
- Diez particiones `2026/12` presentes y vacías.
- Diez particiones `2027/01` pendientes.
- Flujos Power Automate antiguos eliminados.
- Hardening pendiente: `Wix_AppendOnly_SinBorrado`, retirada de `write` a Integrantes en raíz/01–04/06, versionado 500, NoCrawl, MFA y Break Glass.
- Los flujos PA-01..PA-05 deben construirse/revisarse dentro de Solución y mantenerse OFF. PA-02 requiere Premium para HTTP; en Business Standard + Power Automate Free queda en `SHAREPOINT_OBSERVATION_ONLY` y la paridad se realiza con `verifyRawSourceParity` desde Zona Marian a 0 €.

## Evidencia Wix — snapshot histórico 2026-12-24 (no operativo)

- El snapshot de 2026-12-24 afirmaba que cinco HTML `#html*.txt` estaban actualizados manualmente en Editor Draft. Esa afirmación no es evidencia de sincronización actual; consultar STATE-NOW.
- 24/24 servicios duales verificados en `ServiciosCatalogo`.
- Seis secretos `MM_GRAPH_*` presentes por nombre.
- Pendiente cargar `MM_FISCAL_ISSUER_CONFIG` (12 claves). PA-02 sigue sin endpoint/token operativo verificable; no provisionar `MM_RAW_RECONCILE_API_TOKEN` sin código consumidor y pruebas.
- Pendiente verificar `/confirmacion-reserva` si se configura como retorno directo Cart V2.
- El snapshot de 2026-12-24 indicaba pendiente ejecutar el workflow TPV read-only y registraba el sitio Draft. El estado posterior es Published, pero Runtime autenticado y sincronización siguen pendientes según STATE-NOW. No tratar `?rc=test-site` como Sandbox aislado: Test Site comparte CMS con Published. E2E write permanece bloqueado; requiere entorno no productivo aislado o contención demostrada de efectos externos y proveedor de pagos TEST.

## GitHub

PR #1475 continúa en curso y fuera del alcance de esta PR documental. La PR documental no modifica `src/`, no modifica PR #1475 y no cambia gates de release.

## Condición de salida

No cambiar a GO hasta verificar Test Site E2E, read-back de Runtime/CMS, permisos SharePoint/Entra, endpoint/token, PA, conciliación, ausencia de efectos externos no autorizados y aceptación fiscal/operativa aplicable. CI documental u offline no sustituye estos gates.


## TPV — closeout técnico verificado (2026-12-18)

- Código actual verificado: WebMethods TPV usan `Permissions.Anyone` como permiso de transporte y guard server-side `requireTpvStaffCollaboratorAccess()` (directo o mediante `resolveTpvContext()`); Cierre Z/migraciones requieren además `requireTpvMarianManager()`. La prueba Member/no-Staff sigue **NOT RUN**.
- Regla histórica del 2026-12-18: `QA-AAAAMMDD-XXXXXXX`. Está supersedida por el marcador vigente `PRUEBA-AAAAMMDD-XXXXXXX` definido en PROJECT-DIRECTIVES/QA-TESTING-POLICY. `TransaccionesTPV` carece de campos QA observados en otras colecciones; propagación no acreditada.
- Wix Site Context del 2026-12-24 registró Draft, Editor clásico y Velo; quedó supersedido en estado de publicación por la lectura del 2026-12-28 que registró Published. Ninguna lectura acredita sincronización ni Runtime.
- **Editor Preview** puede usar Sandbox opcional; ejecuta como Admin. **Test Site** (`?rc=test-site`) comparte CMS con Published. No confundirlos ni declarar aislamiento por la URL.
- Wix Payments está instalado y existen 8 transacciones históricas, incluida una tarjeta aprobada. Estado actual del proveedor no verificado; no autorizar escrituras E2E.
- Inspección CMS read-only: 45 colecciones; `CajaActual` 1, `TransaccionesTPV` 1, `MovimientosCaja` 1, `AeatFiscalLedger` 0, `AeatFiscalOutbox` 0. No existe `ProcessedEvents` en el inventario; no crear colección paralela.
- PR #1482 (QA marker/runtime runner) y #1484 (bridge crypto) superaron CI offline, pero Runtime E2E pendiente. No fusionar hasta evidencia Runtime y aceptación.
- Informe: [WIX-TPV-RUNTIME-VERIFICATION-2026-12-18.md](WIX-TPV-RUNTIME-VERIFICATION-2026-12-18.md). Release continúa **NO-GO**.


## Revisión de PR y limpieza — 2026-12-19

- PR #1487 fusionada en `0a469c2536d4d539370270655ed81c168d6e0b29`; los tres workflows de validación terminaron SUCCESS. El cambio inicializa el almacenamiento PostgreSQL del gateway con AEAT deshabilitado, sin reclamar jobs ni abrir transporte TLS/HTTP.
- PR #1482 y #1484 continúan abiertas: controles offline y secret scanning SUCCESS, pero Wix Runtime E2E autenticado y aceptación siguen pendientes. No se consideran aptas para merge.
- No se retiraron políticas append-only de ledgers ni hooks CMS: no son obsoletos por evidencia disponible y protegen registros económicos/auditoría. La eliminación de restricciones de edición/borrado de agenda requiere identificar la colección y hook exactos y probarlo en Runtime.
- Sin publicación Wix, escrituras CMS, pagos, AEAT externo ni cambios de configuración. **NO-GO**.
- Informe: [auditoría PR/limpieza 2026-12-19](audits/2026-12-19-pr-review-and-cleanup.md).


## Reconciliación de CI y Runtime — 2026-12-21

La base actual inspeccionada es `main` en `70eaf572a201e3e935a381328b3a8003cb0c1db1`. El workflow Backend offline quality gates del HEAD actual terminó SUCCESS ([run 50504183607](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50504183607)). No se ha acreditado un run Documentation quality para este HEAD en la consulta de ejecuciones recientes. El workflow dedicado de Gitleaks fue retirado por PR #1497; no hay secret scanning vigente que pueda etiquetarse PASS.

En el corte histórico del 2026-12-21, el run Test Site 50434428940 terminó FAILURE y la evidencia de PR #1495 describía sitio Draft/HTTP 404. La lectura posterior del 2026-12-28 registró Published; ninguno de esos estados acredita sincronización Git→Wix ni aceptación Runtime. PR #1496 integró navegación autenticada por menú en Wix External Preview, pero su descripción deja el dispatch autenticado pendiente. No existe Runtime PASS ni base para cambiar NO-GO.

No se autoriza publicación, escrituras CMS, cobros, reservas, notificaciones, escritores fiscales ni activación de automatizaciones como consecuencia de CI offline.
