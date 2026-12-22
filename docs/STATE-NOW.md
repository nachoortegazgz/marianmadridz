# STATE-NOW — estado operativo

## Addenda documental vigente — PR #1512 (2026-12-22)

- Esta addenda se aplica solo a la rama `docs/wix-cms-sharepoint-compliance-map-2026-12-22`; no modifica `main`. PR [#1512](https://github.com/nachoortegazgz/marianmadridz/pull/1512) continúa abierta, Draft y sin merge. Base funcional declarada: `767b736e43161a931ddb619535dbdb2c8bcd4080`.
- El registro `WIX-CMS-FIELD-TO-DESTINATION-REGISTER-2026-12-22.json` está en schemaVersion **1.4.0**. Inventario: 45 colecciones/1.230 campos. Se añadieron referencias estáticas por campo para siete colecciones críticas: 481 campos examinados, 357 con referencias literales y 124 sin referencia en los módulos inspeccionados; son ayudas de navegación, no pruebas AST ni de Runtime.
- Dominios examinados: `TransaccionesTPV` (27), `CajaActual` (87), `MovimientosCaja` (118), `HistoricoCierresZ` (67), `LibroAsientosContablesDetalle` (104), `RegistrosHorariosStaff` (48), `CitasF2` (30). El documento `WIX-CMS-PRODUCER-CONSUMER-FIELD-LINEAGE-2026-12-22.md` describe productores, consumidores, referencias por línea, limitaciones y pendientes.
- Correcciones de verdad del modelo: Z v3 se escribe en `MovimientosCaja` y proyecta `CajaActual`; `HistoricoCierresZ` es legado consultado, sin writer activo encontrado. `accountingLedger.appendAccountingEntry` tiene primitive writer pero no caller de negocio localizado. `RegistrosHorariosStaff` mantiene writer deshabilitado y no genera jornada diaria completa. `CitasF2` es proyección, Bookings V2 es autoridad. RAW/outbox conserva callsites heredados con dispatch best-effort no durable; retirada sigue pendiente de PR técnica.
- SharePoint: se sustituyó `SHAREPOINT-REAL-ARCHITECTURE.md` por referencia de ocho raíces físicas verificadas y árbol objetivo, y se archivó el snapshot previo. Los runbooks RAW/QA/PA antiguos están marcados como retirados/no ejecutar, sin borrar evidencia histórica.
- HEAD actual de PR #1512 al último sondeo: `4b9df46c820819575bf2c92d8ffa212a10b88494`. Para este SHA, Documentation quality run `50979928090` estaba **queued**; no se encontró aún run Backend offline asociado a este SHA. Los runs sobre `57de0a9d...`, `1b3d8e1c...` o `1e3136d5...` no validan el HEAD actual.
- No se ejecutó código funcional, tests locales, Runtime Wix, Graph write/read-back, PA tenant ni E2E. No se modificaron CMS, datos, ACL, secretos, flujos, jobs ni publicación. RELEASE NO-GO.

## Fin de addenda documental vigente

**Corte de reconciliación documental:** 2026-12-22  
**Repo:** `nachoortegazgz/marianmadridz` · **rama:** `main`  
**HEAD devuelto por GitHub API refs/heads/main (relectura 2026-12-22):** `767b736e43161a931ddb619535dbdb2c8bcd4080`. El contenido de este documento conserva una afirmación previa de `e61125eb...` tras PR #1506; la ref efectiva y esa afirmación documental discrepan. Hasta resolver la discrepancia, no presentar e611 como HEAD actual.  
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
- Snapshot histórico de PR #1498: ya no es la PR documental vigente. La reconciliación externa continúa en [PR #1512](https://github.com/nachoortegazgz/marianmadridz/pull/1512), abierta en Draft y sin merge; consultar HEAD/checks directamente.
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
- Gates: PA-01..PA-05 del diseño RAW histórico no deben reactivarse. Los cuatro PA-01…PA-04 del nuevo contrato están OFF por diseño y no se declaran configurados. Sin conectores HTTP/Premium asumidos. No se autoriza ni infiere activación, notificaciones, writer externo ni efecto fiscal. RELEASE: NO-GO.

### Parámetros operativos canónicos
- Provision-SharePointMonthlyPartitions.ps1: -Mode Audit|Apply -TenantId <GUID> -Periods @('2027/01').
- Define-SharePointRoles.ps1: -SiteUrl <canonical> -ClientId <APP-REGISTRATION-GUID> -Tenant marianmadrid.onmicrosoft.com -LibraryName MarianMadrid_RegistroFiscal; -Apply solo tras revisar preflight. El script configura Integrantes Read y versionado/NoCrawl, pero no crea el rol Wix append-only.

> **HISTÓRICO SUPERSEDIDO — no ejecutar:** los contratos PA-01/PA-04 y el manifiesto descritos a continuación pertenecían al diseño RAW anterior. No son los flujos auxiliares vigentes. Prevalecen el contrato Wix–SharePoint 2026-12-22 y el playbook PA-01…PA-04 observacional; no reactivar estos manifiestos ni sus rutas RAW.

### Contratos PA-01 / PA-04
Los contratos cerrados y el manifiesto están en PA-01-PA-04-APPLY-MANIFEST.json, PA-01-MM-Raw-Ingest-Monitor.md y PA-04-MM-Raw-DeadLetter.md. PA-01 admite diez rutas canónicas y periodos explícitos 2026/12 o 2027/01; valida ruta relativa y segmentos exactos. PA-04 valida allowlist cerrada, minimiza datos y deduplica. Son artefactos preparados para aplicación, no prueba de que los flows estén importados o guardados en el tenant.

## Verificación posterior de reconciliación — 2026-12-22

- PR #1504 integrada por squash; merge commit y HEAD de main: `bc3fe7515e3d6893263aa8fdf273ebf686e3eb99`. La PR solo modificó documentación; no cambió Wix, M365, flows, permisos, datos ni gates.
- Backend offline quality gates PR #1504: run [50938062799](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50938062799) **SUCCESS** sobre head `7282bc5289637fe34153ed52cba8f91b948b9bd3`; Layer 1, Layer 2, suite offline completa, tests P0 cambiados, contratos SDK y ESLint finalizaron SUCCESS. Audit de dependencias e informe npm quedaron SKIPPED.
- Documentation quality PR #1504: run [50938062897](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50938062897) **SUCCESS** sobre el mismo head.
- Documentation quality post-merge: run [50938320021](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50938320021) **SUCCESS** sobre main `bc3fe7515e3d6893263aa8fdf273ebf686e3eb99`.
- Backend offline quality gates post-merge run `50938319948`: estaba **IN_PROGRESS** en la última lectura; no se declara PASS hasta lectura terminal.
- Wix Automations: la lectura conectada del 2026-12-22 confirma siete automatizaciones ACTIVE PREINSTALLED y el workflow de control laboral `6e80b403-4903-4c5a-bfb7-d3b40ed014be` en INACTIVE. El detalle y límites están en [issue #520](https://github.com/nachoortegazgz/marianmadridz/issues/520).
- RELEASE permanece **NO-GO**. No se ha ejecutado E2E, pago, notificación, escritura CMS, cambio de permisos, activación de automatizaciones ni despliegue Wix.


## Addendum — CMS Sandbox / Live y corrección de clasificación Preview (2026-12-22)

### Integración de seguridad CMS
- Registro histórico: PR #1506 fue reportada como fusionada por squash con SHA `e61125eb6f082b9b10b098c30db9e475e16f084f`; sin embargo, la relectura actual de refs/heads/main devuelve `767b736e...`. Resolver la divergencia de refs/branch history; no reutilizar e611 como HEAD actual.
- Backend offline CI PR [50939083270](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50939083270): SUCCESS sobre SHA exacto `e48db2a287bc5190be9e7ec72e0d20d21b27d2ea`.
- Backend offline post-merge CI [50939532660](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50939532660): SUCCESS sobre el commit histórico e61125eb...; no acredita el SHA que actualmente devuelve refs/heads/main.
- PR elimina el bypass de `siteOwner` sin scope server-side durable y actualiza el contrato/test de `CajaActual`. Runtime Wix y la prueba de vinculación de scope a Site ID/Draft siguen pendientes.

### Wix Editor Preview — aislamiento de datos
- GetSiteContext autenticado: Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`, Wix Editor clásico, Velo enabled, estado Draft.
- Get Site Data Usage con `consistentRead=true`: HTTP 200. Las 16 colecciones propias aparecen como `NATIVE`; LIVE 140 items / 215.687 bytes y SANDBOX 148 items / 222.294 bytes. La API no expone el estado actual del interruptor Sandbox; Wix conserva los datos sandbox hasta 7 días tras desactivarlo, por lo que la habilitación actual requiere comprobación visual en CMS Advanced Settings antes de cualquier escritura.
- Lecturas diferenciales especialmente relevantes: `ControlOperativo` LIVE 1 / SANDBOX 9; `CajaActual` LIVE 0 / SANDBOX 1. No se modificaron datos ni se sincronizó Sandbox → Live.
- Dictamen y desglose: [auditoría de aislamiento Wix Editor Preview Sandbox/Live](audits/2026-12-22-wix-editor-preview-sandbox-live-isolation.md).
- Wix documenta que Editor Preview usa Sandbox para colecciones CMS nativas cuando está habilitado. Las colecciones de Wix Apps solo tienen versión LIVE y sus cambios en Preview se reflejan en el sitio publicado. Por tanto, Sandbox CMS no aísla Orders, Bookings, Payments ni otras colecciones administradas por Apps.
- El workflow TPV usaba una URL `external_preview` del mismo Site ID, no un sitio Wix independiente. La rama `fix/editor-preview-cms-sandbox-boundary` corrige el nombre del entorno, informa que Wix Apps permanecen LIVE y añade gates de atestación del interruptor Sandbox y reconocimiento explícito de escrituras E2E sobre Wix App collections LIVE. PR y CI de esta corrección aún pendientes; no afirmar integración.
- Siete automatizaciones preinstaladas permanecen ACTIVE según la lectura Wix del 2026-12-22; no se modificaron. La contención total de notificaciones/efectos sigue sin demostrarse.
- Runtime Preview con lectura/escritura controlada y read-back comparativo Sandbox/LIVE: NOT RUN. E2E con escrituras de Wix Apps: BLOCKED hasta demostrar contención de efectos externos y obtener las confirmaciones de riesgo requeridas.
- RELEASE permanece **NO-GO**. No ejecutar sync Sandbox → Live, publicar, activar automatizaciones, cobros reales, notificaciones ni escritores fiscales.


## Reconciliación Wix CMS → SharePoint — 2026-12-22

- Se añadió `docs/architecture/WIX-CMS-SHAREPOINT-COMPLIANCE-MAP-2026-12-22.md` en la rama `docs/wix-cms-sharepoint-compliance-map-2026-12-22`.
- Lectura Wix paginada: 45 colecciones (16 NATIVE, 29 WIX_APP); inventario versionado: 1.230 campos (756 NATIVE y 474 WIX_APP). Las revisiones live comparadas coinciden con el snapshot 2026-12-17.
- Consulta de registros por colección: recuentos y muestra limitada hasta tres elementos; los ledgers NATIVE de TPV/caja/Z/contabilidad/fichajes están a cero en el corte, sin que esto pruebe ausencia histórica.
- La matriz existente cubre los 756 campos NATIVE hacia envelopes/rutas, pero no define columnas Excel/hojas AEAT/PGC ni los 474 campos WIX_APP. El nuevo documento registra la brecha y el diseño de destino.
- SharePoint: se verificaron las ocho raíces y subcarpetas principales; los libros AEAT y paquetes gestoría inspeccionados están vacíos; no se observó un XLSX en las rutas examinadas.
- No se modificaron CMS, código Velo, registros, SharePoint, permisos, flujos, jobs ni publicación. Power Automate y el read-back E2E siguen sin verificar.
- Normativa revisada: formatos AEAT 2025-2026 v18.02.2026, RD 1619/2012, Código de Comercio art. 25, PGC RD 1514/2007 y ET art. 34.9.

## Addendum — perfil IRPF, expedientes individuales TPV y ventana Z (2026-12-22)

- Propietario confirma que Marian Madrid tributa como persona física en IRPF; negocio: peluquería de barrio con propietaria y dos personas de staff. No se ha confirmado modalidad IRPF (estimación directa simplificada/normal o módulos) ni régimen de IVA; requiere confirmación de gestoría. No inferir PGC completo como obligación sin esa calificación.
- AEAT oficial consultada: actividades empresariales en estimación directa simplificada llevan libros de ventas/ingresos, compras/gastos y bienes de inversión; régimen simplificado IVA tiene obligaciones específicas de facturas recibidas y activos fijos, y las expedidas dependen de actividad. Fuentes: https://www3.agenciatributaria.gob.es/Sede/irpf/empresarios-individuales-profesionales/obligaciones-contables-registrales/actividades-empresariales-no-mercantiles-estimacion-normal.html y https://sede.agenciatributaria.gob.es/Sede/iva/regimenes-tributacion-iva/regimen-simplificado/obligaciones-contables-registrales_.html.
- Requisito de propietario: un expediente/carpeta individual por cada ticket TPV de venta, con ticket original si existe, JSON fuente íntegro, detalle de líneas, impuestos, pagos, referencias, devoluciones/rectificativas enlazadas y manifiesto de hashes/IDs. Ticket X/Z se custodia además como informe de caja separado.
- SharePoint: se creó la carpeta MarianMadrid_RegistroFiscal/01_Facturacion_Emitida/2026/12/Tickets_TPV_Individuales con Marian (Graph); read-back de creación confirmó carpeta vacía. También se creó 2026/10/Tickets_TPV_Individuales durante la revisión de la estructura histórica. No hay ficheros ni flujo de carga.
- Ventana Z requerida: [día anterior 23:30, día actual 23:30) en Europe/Madrid, límite inicial inclusivo y final exclusivo; persistir instantes UTC + zona, calcular por calendario local para DST, y evitar huecos/solapamientos.
- Código tpvCierres.web.js leído en main 767b736e43161a931ddb619535dbdb2c8bcd4080: generarCierreZ requiere recuento por medio de pago, cashWithdrawn, sessionId e idempotencyKey; bloquea ventas/devoluciones pendientes y requiere segundo recuento/motivo si no cuadra. No es actualmente un cierre autónomo ni se acreditó un job 23:30. No fabricar recuento físico; automatizar preparación/alerta a 23:30 y finalizar tras recuento autorizado. Un cierre completamente automático sin recuento requiere aprobación y validación contable/operativa separada.
- No se modificó código Wix, CMS, jobs ni automatizaciones. Actualizada PR #1512 en rama docs/wix-cms-sharepoint-compliance-map-2026-12-22; cambios documentales aún no fusionados.


## Dossier de implementación Wix → SharePoint — 2026-12-22 (rama de PR)

- Se añadió `docs/architecture/WIX-SHAREPOINT-IMPLEMENTATION-PLAYBOOK-2026-12-22.md`: comparación A/B/C de arquitecturas, elección Wix-first asíncrona, contratos por dominio, diseño PA-01…PA-06 histórico, límites de Excel Online, runbooks, pruebas, lotes y fuentes oficiales.
- Se añadió `docs/architecture/WIX-CMS-FIELD-TO-DESTINATION-REGISTER-2026-12-22.json`: 1.230 filas campo a campo derivadas del inventario versionado (45 colecciones, 16 NATIVE/756 campos, 29 WIX_APP/474 campos). La matriz previa cubre los 756 campos NATIVE solo a nivel envelope/ruta; el mapping legal exacto libro/hoja/columna sigue en 0 y se marca explícitamente como pendiente. No se inventan columnas.
- Se actualizó `docs/INDEX.md` y se enlazó el dossier desde el plan rector.
- Diseño anterior supersedido: la propuesta de extracción por Power Automate queda retirada. Arquitectura vigente: Wix persiste primero; backend Wix/Graph extrae y escribe documentos/libros; Power Automate solo observa, alerta y concilia manifests. No se configura ningún flujo ni se modifica CMS.
- Normativa oficial consultada: AEAT libros IRPF estimación directa/módulos y libros IVA; RD 1619/2012; Ley 37/1992 art.164; RDL 43/2026 y nota AEAT sobre SIF; ET art.34.9; RGPD; documentación Wix SDK/Data API/Web Modules; Microsoft Excel Online/Power Automate limits.
- Validación del diseño: revisión estática documental y conteo programático de 1.230 campos; CI de esta ampliación pendiente hasta ejecutar sobre el SHA final. No se ha ejecutado Runtime Wix, tenant PA, SharePoint write/read-back ni E2E.
- No se modificaron `main`, código funcional, CMS, registros, ACL, flujos, jobs, pagos, SIF/AEAT ni publicación. RELEASE continúa NO-GO.


## Rectificación de arquitectura externa y documentación — 2026-12-22

**Rama de trabajo:** `docs/wix-cms-sharepoint-compliance-map-2026-12-22`  
**SHA del último cambio documentado en esta rama al abrir esta addenda:** `72dd04e7beb7e4cb6cd1af3816a5849d1ea0671e` (los cambios de esta addenda generan SHA posteriores; consultar PR #1512 para el HEAD actual).  
**PR:** [#1512](https://github.com/nachoortegazgz/marianmadridz/pull/1512), pendiente de revisión/merge; no modificar main.

- Se añadió `WIX-SHAREPOINT-ARCHITECTURE-AND-IMPLEMENTATION-CONTRACT-2026-12-22.md` como contrato rector: Wix SSOT; backend Wix/Graph writer único de documentos/libros; Power Automate solo observación, alertas y conciliación; SharePoint custodia; Excel derivado.
- Se corrigió el plan rector y el playbook para que PA no extraiga, no cree documentos ni actualice libros. El playbook reemplaza el catálogo PA-01…PA-06 de writers por PA-01…PA-04 auxiliares OFF.
- Se actualizó el mapa CMS y el índice para distinguir contrato vigente de especificaciones RAW/outbox históricas. README apunta al contrato actual y etiqueta la pausa RAW como evidencia histórica.
- El inventario JSON fue parseado correctamente: 1.230 filas, 45 colecciones, 756 campos NATIVE con mapeo legacy envelope/ruta pero sin columna legal aprobada, 358 campos pendientes de API/finalidad y 116 metadatos de sistema pendientes. Resumen declara 0 columnas legales Excel aprobadas y 0 campos WIX_APP aprobados.
- Los workflows del SHA anterior `c1287e2b46a14196c734f97d549a654d5b8af2b1` terminaron SUCCESS (Documentation quality y Backend offline quality). No se extrapola ese resultado a los commits posteriores. En la primera consulta al SHA `72dd04e7beb7e4cb6cd1af3816a5849d1ea0671e` aún no aparecían runs asociados; consultar checks del SHA final.
- No se configuró Power Automate, no se modificó Wix CMS, datos, Graph, SharePoint, ACL, jobs, secretos ni publicación. Runtime, tenant write/read-back y E2E no ejecutados. RELEASE NO-GO.
- Los documentos antiguos de RAW/outbox y Power Automate quedan preservados como evidencia histórica; no se borran contratos ni evidencias sin un análisis separado de consumidores y dependencias.

## Addendum de auditoría documental y correcciones — 2026-12-22

- Auditoría de refs: la API GitHub para refs/heads/main y la base de PR #1512 devuelven 767b736e43161a931ddb619535dbdb2c8bcd4080. El contenido de STATE-NOW en main afirma e61125eb6f082b9b10b098c30db9e475e16f084f tras PR #1506. La contradicción entre ref efectiva y documento queda abierta; prevalece la ref API para el HEAD y no se debe afirmar e611 como HEAD actual hasta resolverla.
- Corregido README: literal \\n entre enlaces sustituido por salto Markdown real.
- Corregido WIX-CMS-SHAREPOINT-COMPLIANCE-MAP: dos párrafos que asignaban a Power Automate extracción/escritura se cambiaron a backend Wix/Graph; PA queda solo como observador/alertas/conciliación.
- Añadido WIX-CMS-COLLECTION-DOMAIN-CATALOG-2026-12-22.md: catálogo derivado de las 45 colecciones con tipo, revisión, número de campos, rol, política y destino candidato. El JSON field register sigue siendo fuente exacta de campos/tipos.
- Snapshot histórico de registro v1.2.0 (superseded). El registro vigente en esta rama es schemaVersion 1.4.0: 1.230 filas, referencias estáticas por campo para siete dominios críticos y placeholders QA no aprobatorios. Consultar el JSON y el documento de linaje antes de afirmar estado por campo.
- Añadido al contrato el procedimiento detallado F0–F11, separado de las fases funcionales L0–L11/P0–P11.
- Corrección técnica Microsoft Graph: Excel Workbook REST API createSession documenta Application: Not supported. El writer Wix app-only no debe depender de workbook sessions/CRUD; debe generar XLSX binario en backend con paquete npm compatible/auditado o producir CSV intermedio y cargar el archivo mediante driveItem content/upload session. Compatibilidad runtime, paquete y round-trip siguen NOT RUN.
- Corrección normativa RDL 43/2026: régimen IVA anual desde 01-01-2027 es voluntario, requiere opción, umbral de volumen de operaciones ≤85.000 EUR y tiene exclusiones expresas (incluido régimen simplificado y criterio de caja, entre otras); si se opta, periodo anual y tres pagos a cuenta. También modifica pagos fraccionados IRPF. No asumir elegibilidad; gestoría debe confirmar.
- Actualización normativa adicional: RD 238/2026 y Orden HAC/1028/2026 regulan factura electrónica B2B; plazos de emisión/recepción desde 06-10-2026: 06-10-2027 para volumen anterior >8 M EUR y 06-10-2028 para el resto, sujeto a ámbito/exclusiones. Para personas físicas/entidades atribución IRPF con volumen ≤8 M EUR, la DT tercera concede hasta 12 meses adicionales desde aplicación efectiva para comunicar estados/pagos (previsión 06-10-2029 si la obligación principal comienza 06-10-2028). No convertir tickets B2C en factura B2B; conservar original en sintaxis admitida, copia fiel UBL/acuse si plataforma privada y estados/pagos.
- AEAT libros IVA/IRPF V.18.02.2026: XLSX Pre303/Renta WEB ≤4 MB, hojas exactas y libros acumulados YTD sin división trimestral. El paquete de gestoría trimestral no fragmenta el libro legal.
- Graph: create-only para originales mediante createUploadSession con item.conflictBehavior=fail; simple PUT /content es upload-or-replace y no documenta conflictBehavior query. Permisos app por endpoint: PUT content requiere Files.ReadWrite.All; upload session requiere Sites.ReadWrite.All según tablas consultadas. La compatibilidad con permisos seleccionados debe probarse; si no se admite, writer app-only queda bloqueado hasta decisión de privilegio/riesgo.
- No se ejecutó Wix Runtime, Graph write, SharePoint read-back ni E2E. CI del SHA final pendiente; no declarar PASS.
- No se alteró main, código funcional, CMS, datos, biblioteca, ACL, secretos, flujos ni publicación. RELEASE NO-GO.
- Inspección estática del código funcional base 767b736e43161a931ddb619535dbdb2c8bcd4080: siguen presentes callsites RAW en events.js, bookingSaga.js, tpvVentas.web.js, tpvCierres.web.js y horario.web.js. El wrapper por defecto no inyecta el adaptador atómico requerido; rawSourceWriterCore.js falla con RAW_OUTBOX_ATOMIC_ADAPTER_REQUIRED y el dispatcher best-effort absorbe el error. jobs.config mantiene recoverRawSourceOutboxJob cada dos horas, sin evidencia de ejecución Runtime. No es una ruta durable. Retirada en PR técnica separada antes de habilitar Wix/Graph; conservar funciones C3 de sharePointGraph.js.
- Añadida matriz de permisos objetivo por identidad/rol y advertencia de verificar soporte endpoint-specific para Sites.Selected/selected permissions; no se han certificado ACL de las ocho raíces ni identidad Graph app-only.
- Añadido al playbook el diseño horario de preparación Z: dos posibles ejecuciones UTC 21:30/22:30 con guard local Europe/Madrid para 23:30, sin cierre sin recuento físico; es diseño pendiente, no job creado ni activado.
- Añadido inventario de scripts M365: Provision-MarianaMadridFiscalFolders.ps1 puede crear raíces y usa Sites.ReadWrite.All; Define-SharePointRoles.ps1 solo lee por defecto pero -Apply modifica ACL; Export-PowerAutomateInventory.ps1 es inventario read-only con login interactivo; Provision-SharePointMonthlyPartitions.ps1 es RAW legacy; Provision-MarianaMadridRawQaTree.ps1 y preflight workflow están retirados/no-op; Remove-ObsoleteDocumentsLibrary.ps1 es destructivo y no se ejecutó.
## Continuidad de auditoría documental — 2026-12-22 (lote final)

- Se revisaron contrato arquitectónico, plan rector, playbook, catálogo CMS, compliance map, índice, AI-CONTEXT, estado y diseños históricos de Power Automate/SharePoint.
- JSON field register v1.2.0 validado programáticamente: JSON parseable, 1.230 filas, 45 colecciones, 19 tipos Wix, 1.230 referencias QA únicas y plantilla presente para cada tipo. Todos los 1.230 campos siguen NOT_APPROVED y QA_PENDING; no se autoriza ninguna exportación por el hecho de existir placeholder. Los tipos complejos y referencias requieren fixtures Wix aislados y validación de schema; no insertar placeholders en CMS LIVE.
- Se corrigió el resumen B2B del compliance map según RD 238/2026 y Orden HAC/1028/2026: ámbito doméstico B2B, exclusión general de facturas simplificadas con excepción del art. 7.2, plazos escalonados, transición adicional para comunicación de estados de personas físicas/atribución IRPF ≤8 M EUR, código único y copia fiel UBL cuando corresponda. Fuentes oficiales: https://www.boe.es/eli/es/rd/2026/03/25/238/con y https://www.boe.es/eli/es/o/2026/10/02/hac1028/con. No se determina aún si el negocio realiza operaciones B2B sujetas ni qué modalidad de facturación elegirá.
- Marcado POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md como histórico/no implementar; la especificación vigente es el playbook. Se corrigió la secuencia de lectura en AI-CONTEXT y se añadieron plan/playbook como lectura obligatoria.
- Último SHA observado antes de registrar esta addenda: bc771a6d1fc21bcbe67405cc436901c42f94b123; consultar PR #1512 para HEAD y checks definitivos, ya que este mismo cambio crea otro commit.
- CI para SHA 034dec31c5232e9d4a617628425fcd3b0ddf3043: Documentation quality SUCCESS (run 50975821290; changed Markdown links SUCCESS; comprobación global de Markdown SKIPPED por condición del workflow). Backend offline quality gates SUCCESS (run 50975821201; Layer 1, Layer 2, suite offline completa, P0 changed tests, SDK checks y ESLint SUCCESS; dependency audit SKIPPED). Estos resultados no se extrapolan a los commits posteriores.
- No se ejecutó ni configuró Power Automate, Graph write, SharePoint write/read-back, Wix Runtime, CMS write, E2E, publicación o remisión AEAT. No se modificaron main, permisos, ACL, secretos, datos ni flujos. RELEASE NO-GO.
- Continuación final: JSON v1.2.0 añade qaFixtureEnvelope obligatorio (qa=true, environment=QA, concept/reference/correlationId QA-, exportEligible=false, sourceSystem WIX_QA_FIXTURE, purpose CONTRACT_TEST_ONLY); el playbook explica que QA se marca en envelope/reference sin romper los tipos nativos NUMBER/DATE/BOOLEAN.
- Verificación adicional del catálogo: 45 filas de colección en la tabla (45 únicas), coinciden con 45 colecciones del JSON; 1.230 referencias QA únicas; todas las filas tienen template para su wixType; 1.230/1.230 permanecen NOT_APPROVED y QA_PENDING, con workbook/hoja/columna todavía null. Esto es deliberado: no se inventan columnas legales ni se habilita exportación.
- B2B compliance map rectificado con referencia BOE: RD 238/2026 arts. 3–4 y DF cuarta, DT tercera; Orden HAC/1028/2026 arts. 3–6. Fuentes consultadas el 22-12-2026: BOE-A-2026-7295 y BOE-A-2026-20587. La excepción de estados/pagos para persona física/atribución IRPF ≤8 M EUR es 12 meses adicionales tras la fecha de aplicación efectiva; el 06-10-2029 es fecha estimada derivada del inicio 06-10-2028, no fecha autónoma fijada literalmente por la norma.
- Marcado el diseño PA histórico POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN como no implementar; AI-CONTEXT ya enlaza plan único, playbook y catálogo y tiene secuencia de lectura renumerada.
- SHA `034dec31c5232e9d4a617628425fcd3b0ddf3043` CI: Documentation quality y Backend offline quality gates SUCCESS (runs 50975821290 y 50975821201); el último commit posterior de envelope/playbook es `99359ab7a918f2a2ca8cbe8590ae9b8e3c957aa8`, con CI encolado (runs 50976416654 y 50976416754). No atribuirle los resultados del SHA anterior.
