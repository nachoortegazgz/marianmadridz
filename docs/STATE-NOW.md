# Estado consolidado — 2026-12-22 (corte verificado)

**Main:** 08f10400eb97ab723bb98e960511ce885b8792bd (Branch API, lectura 2026-12-22).  
**Release:** **NO-GO**.  
**Sitio:** Wix Editor clásico / Velo, estado Draft en la última lectura documentada; no hay prueba Runtime/E2E para la capa externa.  
**Arquitectura externa:** Wix SSOT → backend Wix + Microsoft Graph v1.0 → biblioteca SharePoint MarianMadrid_RegistroFiscal; Power Automate observador/alertas/conciliación auxiliar únicamente. No segunda RAW/Outbox. Excel es derivado reconstruible.  
**Fuentes rectoras:** [Arquitectura técnica](architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md), [registro campo→Excel](architecture/WIX-M365-FIELD-TO-EXCEL-REGISTER-2026-12-22.json), [backlog atómico pendiente](architecture/EXTERNAL-REGISTRY-PENDING-TASKS-2026-12-22.md).

## Evidencia consolidada

- Inventario CMS: snapshot 2026-12-17, 45 colecciones (16 NATIVE, 29 WIX_APP), 1.230 campos; no es un nuevo snapshot live del tenant.
- 0 columnas legales Excel aprobadas.
- Linaje estático siete colecciones críticas: 481 campos; 357 con referencias literales, 124 sin coincidencia en los módulos inspeccionados; 749 campos restantes no inspeccionados. Las 9.758 referencias son coincidencias textuales, no prueba semántica/Runtime.
- 18 módulos críticos fueron comparados entre baseline 767b736e43161a931ddb619535dbdb2c8bcd4080 y main 08f10400eb97ab723bb98e960511ce885b8792bd; byte-idénticos. El alcance se limita a esos archivos.
- El legado RAW/outbox, callsites y cron continúan en main. RawSourceOutbox no se ha borrado.
- No se ha implementado/probado Graph app-only, generación XLSX en Runtime, upload/read-back SharePoint, PA tenant actual ni E2E.

## PRs abiertas / checks

Todas abiertas y Draft al corte; ninguna integrada. Consultar el backlog para HEADs y checks exactos.

- #1513 linaje de siete dominios: Documentation + Backend offline SUCCESS.
- #1514 roadmap atómico: checks del SHA actual no consolidados en esta lectura.
- #1515 índice/contexto: Documentation + Backend offline SUCCESS.
- #1516 reconciliación de planes: Documentation + Backend offline SUCCESS.
- #1517 archivo de arquitectura RAW/PA: Documentation + Backend offline SUCCESS.
- #1518 runbooks: Documentation + Backend offline SUCCESS.
- #1519 archivo de especificaciones PA RAW: Documentation + Backend offline SUCCESS.
- #1520 restricciones Wix events/npm: Documentation + Backend offline SUCCESS.
- #1521 registro canónico 1.230 campos: Backend offline SUCCESS; Documentation no observado para SHA actual.
- #1522 retirada sidecar ventas TPV: Backend offline SUCCESS en SHA actual.
- #1523 retirada sidecar Z: Backend offline FAILURE por dos contratos heredados que exigen MARIAN_CASH y la forma antigua persistTpvSessionClose. No debilitar tests; investigar la semántica de negocio y actualizar las pruebas con equivalentes válidos.
- #1524 consolidación de estado y backlog atómico: abierta/Draft; Documentation quality SUCCESS en SHA f09fb89e97874de744d78783bb883d6c804cf9f4. Backend offline quedó CANCELLED al cambiar el SHA durante la cola; la PR es documental y no modifica código funcional.

Los resultados SUCCESS son exclusivamente de los workflows y SHA citados. No equivalen a Runtime, tenant, E2E ni release.

## Restricciones legales/operativas

- No se ha confirmado el régimen censal real (IAE, IRPF, IVA, SII, opciones especiales); requiere documentación censal/gestoría.
- SIF/Veri*Factu permanece bloqueado; no se activa remisión AEAT.
- Convenio laboral y obligaciones concretas deben ser confirmados con asesoría.
- No pagos reales, notificaciones, automatizaciones productivas, jobs, ACL, secretos, publicación ni eliminación de datos sin autorización explícita.

---

# STATE-NOW — estado operativo

**Corte de reconciliación documental:** 2026-12-22  
**Repo:** `nachoortegazgz/marianmadridz` · **rama:** `main`  
**HEAD funcional verificado tras merge PR #1507 (2026-12-22):** `c974da46936a1afc6e4051f70c85820e88c86366`  
**HEAD base de la reconciliación documental anterior:** `e4b70d9a928fc8be8295e78549520bcb08407b2d`  
**Baseline funcional previo a barreras de seguridad verificado:** `b4c6b495c49b4bcf462686b06608d0c91e8d7220` (referencia histórica de comparación; no es HEAD ni acredita runtime actual).  
Release comercial permanece **NO-GO**. No autoriza publicación Wix, producción, pagos, notificaciones, writers fiscales ni automatizaciones.

## Snapshot histórico — 2026-12-21 (superseded; no usar como estado actual)
- GitHub Branch API confirma el HEAD indicado; commit: `Remove Gitleaks from verification workflows (#1497)`, 2026-12-19.
- Backend offline quality: run [50504183607](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50504183607) **SUCCESS**. Solo acredita los controles ejecutados en ese workflow/SHA.
- PR #1497 retiró `.github/workflows/secret-scan.yml`. No declarar secret scanning actual PASS; los resultados históricos no son un control vigente.
- Wix Test Site: run [50434428940](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50434428940) **FAILURE**. La evidencia de PR #1495 atribuye el bloqueo a sitio Draft / HTTP 404.
- PR #1496 integró diagnóstico de navegación; falta dispatch manual autenticado para obtener/verificar el origen real del frame.
- No hay evidencia de Wix Runtime PASS, E2E autenticado ni read-back que permita declarar GO.
- PR #1498 está abierta y marcada Ready for review (no Draft); contiene únicamente documentación y archivo histórico. No está fusionada. Consultar el HEAD y los checks vigentes directamente en [PR #1498](https://github.com/nachoortegazgz/marianmadridz/pull/1498); no fijar aquí el SHA de la rama para evitar autodesactualización.
- Documentation quality run [50891818729](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50891818729) y Backend offline quality run [50891818507](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50891818507) terminaron SUCCESS sobre el SHA `ea4c2ea040709202daf30e1a0e86af705c404a47`, no sobre commits posteriores. En el backend, audit de dependencias y publicación de informe npm quedaron SKIPPED; no interpretar como audit PASS.

## Invariantes de datos confirmados por contrato
- La topología confirmada es la misma colección física `MovimientosCaja`. No hay dos colecciones físicas ni una caja unificada. Mantener esta distinción al leer contratos históricos y código.

## Decisiones operativas heredadas — revalidar contra addenda posteriores
- CI/offline, smoke público read-only, Wix Preview/Runtime y tenant son capas distintas.
- No confundir Editor Preview con Test Site ni asumir aislamiento CMS por URL.
- No ejecutar escrituras E2E contra LIVE ni habilitar efectos externos por pasar CI.
- Mantener gates fiscales, pagos, notificaciones y writers según su configuración efectiva; comprobar código/configuración antes de cambiarlos.
- No modificar Wix CMS, publicar sitio, activar flujos/jobs, realizar pagos ni remitir AEAT en esta intervención.

## Prioridades registradas en el snapshot histórico — no vigentes
1. Revisar PR #1498 y sus checks sobre el SHA final; el primer backend gate falló por ausencia de la baseline funcional e invariantes de `MovimientosCaja` en este documento.
2. Ejecutar el procedimiento manual autenticado permitido para diagnóstico Wix, solo read-only; registrar resultado y origen observado.
3. Revalidar inventario CMS y permisos mediante lectura Wix actual antes de actualizar el diccionario; snapshots antiguos no son inventario live.
4. Revisar PR/issues abiertas y clasificar bloqueos por evidencia.
5. Mantener NO-GO hasta Runtime/E2E, permisos, integraciones y aceptación requeridos.

## Límites del snapshot histórico del 2026-12-21
No se ejecutó Wix Runtime, Preview autenticado, E2E, escritura CMS, SharePoint write/read-back, pagos, notificaciones, AEAT ni despliegue en esta intervención. No se verificó un run Documentation quality para el HEAD. La retirada de Gitleaks implica que no existe un PASS de secret scanning vigente en este HEAD.

**Historial y decisiones previas:** [AI-HISTORY](AI-HISTORY.md).  
**Snapshot operativo anterior:** [archivo 2026-12-18](archive/STATE-NOW-2026-12-18.md), solo evidencia histórica; revalidar todo dato externo.  
**Contratos y procedimientos:** [INDEX](INDEX.md).


## Addendum documental y Wix read-only — 2026-12-21

### Contratos documentales
- Se añadieron [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md) y [WIX-DEVELOPMENT-CONTRACT](WIX-DEVELOPMENT-CONTRACT.md) para separar instrucciones al agente de reglas de plataforma.
- README, INDEX, AI-CONTEXT, AGENTE y DOCUMENTATION-POLICY se actualizaron para establecer una secuencia única de lectura y precedencia documental. Los documentos históricos no se eliminaron.
- Fuentes Wix consultadas para esta alineación: [About Extending Wix Sites](https://dev.wix.com/docs/api-reference/articles/platform-overview/about-wix-site-development), [Develop with the SDK](https://dev.wix.com/docs/api-reference/articles/sdk-setup-and-usage/develop-with-the-sdk), [Identities](https://dev.wix.com/docs/overview/auth-permissions/identities), [Permission elevation](https://dev.wix.com/docs/overview/auth-permissions/elevation), [Data Permissions](https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/data-permissions/introduction). Las firmas Bookings V2 y APIs específicas siguen sujetas a verificación por método y versión instalada.

### Wix Automations — lectura autenticada
- Sitio consultado: Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`; GetSiteContext devolvió Draft.
- Query Automations V2 filtrada por estado ACTIVE y archived=false devolvió 7 registros, todos `origin=PREINSTALLED`; los siete presentan `settings.disableStatusChange=true`. No se modificaron.
- Consulta individual de `6e80b403-4903-4c5a-bfb7-d3b40ed014be` (Configuración de control laboral) devolvió `INACTIVE`, `origin=APPLICATION`, trigger programado y acción `agent_maker-delegate_to_llm`. La evidencia anterior ACTIVE está supersedida.
- Evidencia registrada en [issue #520](https://github.com/nachoortegazgz/marianmadridz/issues/520). No se leyó historial de ejecuciones ni se demostró envío de notificaciones.

### PR documental #1498
- Rama: `docs/reconcile-main-evidence-20261221`; PR abierta, no fusionada. La base main usada por esta intervención fue `70eaf572a201e3e935a381328b3a8003cb0c1db1`.
- Los workflows del SHA previo a esta nueva tanda documental no sustituyen los checks que deben ejecutarse sobre el HEAD final. Consultar el estado vivo de la PR y sus checks; no trasladar PASS de un SHA anterior.
- No se modificó código funcional, CMS, Wix Apps, automatizaciones, SharePoint, pagos ni configuración de producción.

### Límites
- No se ejecutó Wix Runtime/Preview, E2E, escrituras CMS, pagos, notificaciones, AEAT ni despliegue.
- Release comercial permanece **NO-GO**. La contención de efectos de las siete automatizaciones activas y la prueba Runtime de permisos siguen pendientes.


## Addendum de trazabilidad de implementación — 2026-12-21

- La PR #1498 tiene Documentation quality y Backend offline quality **SUCCESS** sobre HEAD `242159430447cff4bb6d4c5c847b04bc7ef759d4`. Evidencia limitada a workflows CI de ese SHA; no acredita Runtime ni tenant.
- Se creó [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md), que enlaza contratos, código y suites para CMS, seguridad, reservas, TPV y M365.
- CMS Draft: `Permissions.Anyone` en WebMethods no equivale a acceso anónimo autorizado; los guards backend usan `auth.getTokenInfo()` y vinculación staff/rol. El modo Draft es config-driven, no verifica el lifecycle Published/Draft de Wix. El puente de hook usa Map en memoria y su ejecución entre instancias Runtime no está comprobada. CRUD no es uniforme por colección; ver matriz CMS.
- M365 RAW: existen call sites de productores en eventos, saga de reservas y TPV, pero el writer predeterminado no crea/injecta un Outbox adapter. El core exige ese adaptador, por lo que la ruta por defecto no persiste eventos. No conectar transporte ni cambiar el modo sintético sin diseño y gates.
- Reservas y TPV tienen suites offline incluidas en Layer 1/2, pero no hay evidencia de E2E Runtime y read-back de este corte.
- Issues relacionadas continúan abiertas: [#1403 CMS Draft](https://github.com/nachoortegazgz/marianmadridz/issues/1403), [#173 M365](https://github.com/nachoortegazgz/marianmadridz/issues/173), [#523 CitasF2](https://github.com/nachoortegazgz/marianmadridz/issues/523), [#525 CajaActual](https://github.com/nachoortegazgz/marianmadridz/issues/525), [#522 Bookings payment flags](https://github.com/nachoortegazgz/marianmadridz/issues/522), [#471 TPV Sandbox](https://github.com/nachoortegazgz/marianmadridz/issues/471), [#435 TPV Runtime](https://github.com/nachoortegazgz/marianmadridz/issues/435).
- Release comercial permanece **NO-GO**. No se modificó código funcional, CMS, SharePoint, permisos, automatizaciones, pagos ni configuración Wix.

- Reconciliadas las guías operativas M365/RAW que aún citaban latches globales retirados: `OPERATIONS-QUICK-REFERENCE`, `M365-RAW-BACKLOG`, preflight M365, Phase 3, matriz Wix-SharePoint y contratos RAW ahora apuntan al estado efectivo y al bloqueo del adaptador Outbox. Las auditorías fechadas conservan su evidencia histórica.
- Contrato Wix refinado: `@wix/data` Items dispara hooks; el DAL actual no pasa `suppressHooks`. La opción Velo `WixDataOptions.suppressHooks` no debe extrapolarse al SDK sin schema específico.

- Documentation quality run [50895241191](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50895241191) terminó SUCCESS sobre SHA `20f813376847507ef67d40b797d1320e975e8951`; el checker incremental de enlaces pasó. Backend offline run [50895241212](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50895241212) terminó CANCELLED tras Layer 1 y Layer 2 SUCCESS; la suite offline completa fue cancelada por commits posteriores. Estos resultados no son evidencia del HEAD posterior `0eb40ea8201be0498e09256658fc72b056c7363b`.

## Validación final de trazabilidad — 2026-12-21

- La referencia de HEAD vigente es la cabecera de [PR #1498](https://github.com/nachoortegazgz/marianmadridz/pull/1498); no duplicar SHA móvil aquí. La última validación terminal completa corresponde al SHA `6dcf7fed485469e01f8b0930eb4deb415f2fd395`; los commits posteriores solo modifican documentación.
- Documentation quality [50896456534](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50896456534): SUCCESS; `Markdown local links` SUCCESS; barrido integral SKIPPED por evento pull_request.
- Backend offline quality gates [50896456682](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50896456682): SUCCESS; Layer 1, Layer 2, suite offline completa, P0 tests, verificaciones SDK y ESLint SUCCESS. Audit de dependencias e informe npm SKIPPED.
- Tras la última rectificación documental, la nueva ejecución Documentation quality debe consultarse en la cabecera actual de la PR; no se extrapola el estado de runs de commits anteriores.
- Los PASS anteriores no acreditan Wix Runtime, identidad/ACL efectiva, persistencia CMS, SharePoint/Graph, Power Automate ni E2E.
- PR #1498 sigue abierta y no fusionada. Release comercial permanece **NO-GO**.


## Reconciliación conectada — 2026-12-22

**Precedencia:** este addendum es la referencia documental más reciente para el corte 2026-12-22 y prevalece sobre el snapshot histórico inicial de 2026-12-21. El HEAD citado en la cabecera es la base de la PR de reconciliación, no el SHA posterior de merge. La configuración live de Power Automate no pudo releerse por agotamiento de cuota; por tanto, no se afirma un estado actual de flows.

Esta sección supersede cualquier estado/identificador anterior que discrepe. La evidencia distingue inventario documental, lectura efectiva y elementos no verificables:

- Power Automate: el inventario actual no pudo ejecutarse porque FlowStudio devolvió el límite MCP Starter 100/100, 0 llamadas restantes. No se afirma un estado live actual de PA-01..PA-05. Último read-back admin disponible (2026-12-18): PA-02 1025e1f2-d07a-ca1e-3a70-88feb0177d1c, PA-03 28f4d409-9c3b-4db6-1ab0-b3db774c2c03 y PA-05 8634131e-c739-ced0-7ef6-632b81772396 estaban Stopped; PA-01 y PA-04 no estaban creados. La documentación anterior que dice 0 flows o tres flows es un snapshot fechado, no estado live de hoy. PA-01/PA-04 se especifican en el repositorio, pero no se declaran desplegados.
- GUID actuales: MM_IntegrationEvents 60c686d6-bd3e-4701-b5f7-ffd4c543e060; MM_IntegrationReconciliation 819ecc1a-621a-4af7-bb58-f5f028970eb2; MM_IntegrationDeadLetter 818151b5-b90f-4835-9121-fe8e262baddf; MM_IntegrationHealth b05eea01-5c64-4a66-9d2a-c31b2ce56b2b; lista MarianMadrid_RegistroFiscal e5041520-5d71-46fa-9553-cb2c74faaf01; Drive ID b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B.
- Particiones: 2026/12 read-back 10/10; 2027/01 read-back 0/10. El script de provisión usa -Periods, no -Months.
- Permisos Integrantes: write en raíces 01–04 y 06, read en 08. No afirmar hardening aplicado. Define-SharePointRoles.ps1 recibe -ClientId, no -PnPClientId; su Apply no crea el rol append-only Wix.
- Identidad QA Wix: contacto único por email+tlf, display Nacho Ortega, Contact ID 8ab85259-018b-4efe-a988-97dfa2cf6a87, email nachoortegazgz@gmail.com, teléfono +34666724634; Member APPROVED. Reservas: 0 activas; 23 canceladas históricas, de las cuales 2 conservan paymentStatus=PAID. No se modificó contacto ni reservas.
- Límite operativo: FlowStudio MCP Starter 100/100 agotado; no se pudieron consultar ni modificar flows. No confundir contratos versionados con despliegue tenant.
- Gates: PA-01..PA-05 deben permanecer OFF/Stopped al crearse. Sin conectores HTTP/Premium. No se autoriza ni infiere activación, notificaciones, escritura RAW, writer externo ni efecto fiscal. RELEASE: NO-GO.

### Parámetros operativos canónicos
- Provision-SharePointMonthlyPartitions.ps1: -Mode Audit|Apply -TenantId <GUID> -Periods @('2027/01').
- Define-SharePointRoles.ps1: -SiteUrl <canonical> -ClientId <APP-REGISTRATION-GUID> -Tenant marianmadrid.onmicrosoft.com -LibraryName MarianMadrid_RegistroFiscal; -Apply solo tras revisar preflight. El script configura Integrantes Read y versionado/NoCrawl, pero no crea el rol Wix append-only.

### Contratos PA-01 / PA-04
Los contratos cerrados y el manifiesto están en PA-01-PA-04-APPLY-MANIFEST.json, PA-01-MM-Raw-Ingest-Monitor.md y PA-04-MM-Raw-DeadLetter.md. PA-01 admite diez rutas canónicas y periodos explícitos 2026/12 o 2027/01; valida ruta relativa y segmentos exactos. PA-04 valida allowlist cerrada, minimiza datos y deduplica. Son artefactos preparados para aplicación, no prueba de que los flows estén importados o guardados en el tenant.

## Verificación posterior de reconciliación — 2026-12-22

- PR #1504 integrada por squash; merge commit y HEAD de main: `bc3fe7515e3d6893263aa8fdf273ebf686e3eb99`. La PR solo modificó documentación; no cambió Wix, M365, flows, permisos, datos ni gates.
- Backend offline quality gates PR #1504: run [50938062799](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50938062799) **SUCCESS** sobre head `7282bc5289637fe34153ed52cba8f91b948b9bd3`; Layer 1, Layer 2, suite offline completa, tests P0 cambiados, contratos SDK y ESLint finalizaron SUCCESS. Audit de dependencias e informe npm quedaron SKIPPED.
- Documentation quality PR #1504: run [50938062897](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50938062897) **SUCCESS** sobre el mismo head.
- Documentation quality post-merge: run [50938320021](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50938320021) **SUCCESS** sobre main `bc3fe7515e3d6893263aa8fdf273ebf686e3eb99`.
- Backend offline quality gates post-merge run [50938319948](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50938319948): **SUCCESS** sobre main `bc3fe7515e3d6893263aa8fdf273ebf686e3eb99`.
- Wix Automations: la lectura conectada del 2026-12-22 confirma siete automatizaciones ACTIVE PREINSTALLED y el workflow de control laboral `6e80b403-4903-4c5a-bfb7-d3b40ed014be` en INACTIVE. El detalle y límites están en [issue #520](https://github.com/nachoortegazgz/marianmadridz/issues/520).
- RELEASE permanece **NO-GO**. No se ha ejecutado E2E, pago, notificación, escritura CMS, cambio de permisos, activación de automatizaciones ni despliegue Wix.


## Addendum — CMS Sandbox / Live y corrección de clasificación Preview (2026-12-22)

### Integración de seguridad CMS
- PR #1507 [fix(qa): separate Wix Preview CMS Sandbox from Live app data](https://github.com/nachoortegazgz/marianmadridz/pull/1507) fusionada por squash; merge SHA / HEAD funcional verificado: `c974da46936a1afc6e4051f70c85820e88c86366`.
- Backend offline CI PR [50940834508](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50940834508): SUCCESS sobre SHA exacto `84934d50042ff5e4044a62dc523a8ea971aae168`.
- Documentation quality PR [50940834543](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50940834543): SUCCESS sobre el mismo SHA.
- Backend offline post-merge CI [50941076704](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50941076704): SUCCESS sobre main `c974da46936a1afc6e4051f70c85820e88c86366`.
- Documentation quality post-merge [50941076723](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50941076723): SUCCESS sobre el mismo SHA.
- PR #1506 [fix(cms): require durable scope for site owner hooks](https://github.com/nachoortegazgz/marianmadridz/pull/1506) fusionada por squash; merge SHA / HEAD main: `e61125eb6f082b9b10b098c30db9e475e16f084f`.
- Backend offline CI PR [50939083270](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50939083270): SUCCESS sobre SHA exacto `e48db2a287bc5190be9e7ec72e0d20d21b27d2ea`.
- Backend offline post-merge CI [50939532660](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50939532660): SUCCESS sobre main `e61125eb6f082b9b10b098c30db9e475e16f084f`.
- PR elimina el bypass de `siteOwner` sin scope server-side durable y actualiza el contrato/test de `CajaActual`. Runtime Wix y la prueba de vinculación de scope a Site ID/Draft siguen pendientes.

### Wix Editor Preview — aislamiento de datos
- GetSiteContext autenticado: Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`, Wix Editor clásico, Velo enabled, estado Draft.
- Get Site Data Usage con `consistentRead=true`: HTTP 200. Las 16 colecciones propias aparecen como `NATIVE`; LIVE 140 items / 215.687 bytes y SANDBOX 148 items / 222.294 bytes. La API no expone el estado actual del interruptor Sandbox; Wix conserva los datos sandbox hasta 7 días tras desactivarlo, por lo que la habilitación actual requiere comprobación visual en CMS Advanced Settings antes de cualquier escritura.
- Lecturas diferenciales especialmente relevantes: `ControlOperativo` LIVE 1 / SANDBOX 9; `CajaActual` LIVE 0 / SANDBOX 1. No se modificaron datos ni se sincronizó Sandbox → Live.
- Dictamen y desglose: [auditoría de aislamiento Wix Editor Preview Sandbox/Live](audits/2026-12-22-wix-editor-preview-sandbox-live-isolation.md).
- Wix documenta que Editor Preview usa Sandbox para colecciones CMS nativas cuando está habilitado. Las colecciones de Wix Apps solo tienen versión LIVE y sus cambios en Preview se reflejan en el sitio publicado. Por tanto, Sandbox CMS no aísla Orders, Bookings, Payments ni otras colecciones administradas por Apps.
- El workflow TPV usaba una URL `external_preview` del mismo Site ID, no un sitio Wix independiente. PR #1507 corrige el nombre del entorno, informa que Wix Apps permanecen LIVE y añade gates de atestación del interruptor Sandbox y reconocimiento explícito de escrituras E2E sobre Wix App collections LIVE. PR fusionada y CI PR/post-merge SUCCESS; ver detalle arriba.
- Siete automatizaciones preinstaladas permanecen ACTIVE según la lectura Wix del 2026-12-22; no se modificaron. La contención total de notificaciones/efectos sigue sin demostrarse.
- Runtime Preview con lectura/escritura controlada y read-back comparativo Sandbox/LIVE: NOT RUN. E2E con escrituras de Wix Apps: BLOCKED hasta demostrar contención de efectos externos y obtener las confirmaciones de riesgo requeridas.
- RELEASE permanece **NO-GO**. No ejecutar sync Sandbox → Live, publicar, activar automatizaciones, cobros reales, notificaciones ni escritores fiscales.

## Addendum — autorización y comprobación de capa externa (2026-12-22)

- HEAD real de `main` consultado mediante Branch API: `767b736e43161a931ddb619535dbdb2c8bcd4080` (merge PR #1509). La referencia anterior a `e61125eb` en el encabezado/addenda está supersedida por este HEAD.
- PR #1510 corrige el ámbito de `safeUrl`; CI Backend run `50957685479` terminó SUCCESS sobre commit `bf73d4de535a076dec3722372f7d55bde218d43e`. La PR sigue abierta y no está integrada. Preview Runtime autenticado y E2E TPV continúan sin verificar.
- Se verificaron las conexiones SharePoint `marian@` y `admin@`. `marian@` se utilizó para escritura documental; `admin@` para leer la matriz ACL. Ambas identidades tienen `write` en las ocho raíces y el subárbol RAW. No se cambiaron ACL porque no faltaba el permiso solicitado.
- Matriz y alcance por raíz, diez rutas RAW, particiones 2026/12, ausencia de 2027/01, resultado del intento de aprovisionamiento y límites de la prueba delegada quedan registrados en [auditoría de autenticación, ACL y rutas](audits/2026-12-22-CAPA-EXTERNA-AUTH-ACL-ROUTING.md).
- Se subió con `marian@` una copia de la evidencia a `MarianMadrid_RegistroFiscal/08_Auditoria_y_Trazabilidad/ADRs_Decisiones_Arquitectura/MM-CAPA-EXTERNA-AUTH-ACL-ROUTING-20261222.md`. El item fue creado por Marian Madrid y quedó en versión 1.0.
- La prueba delegada de archivo `PRUEBA-ROUNDTRIP-CAPA3-20261222-v2.json` mantiene SHA-256 coincidente tras read-back. No acredita el principal app-only de Wix.
- El writer Wix → Graph sigue bloqueado por ausencia del adaptador Outbox predeterminado; el wrapper fuerza `synthetic-qa` y los productores de negocio no inyectan el adaptador. No conectarlo a eventos reales hasta disponer de una vía de QA aislada que solo acepte fixtures `PRUEBA`.
- Las diez particiones 2026/12 existen. 2027/01 no existe en las rutas inspeccionadas. El intento de crear carpetas no tuvo éxito (NOT_FOUND al no poder seleccionar el Drive canónico con esa acción; última llamada 429). No se creó ninguna carpeta.
- No se modificaron colecciones Wix, datos transaccionales, secretos, permisos, automatizaciones ni flujos. No se desplegó código. RELEASE permanece **NO-GO**.
