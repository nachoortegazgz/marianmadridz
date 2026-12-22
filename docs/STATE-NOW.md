## Addendum final — 2026-12-22, verificación de merges

**HEAD main al abrir este addendum:** `2252799a715efb2d401a95cf817e9e3a98a7bbda`.

- #1540 UBL 2.1 R1–R5/XSD offline, #1546 RAW ventas, #1547 RAW cierre Z, #1549 consistencia/pagos y #1553 widgets: **MERGED**.
- #1548 integró el gate pre-cutover, diseño CMS Test/Live, diseño Graph y triage; #1552 integró Pages/Stores.
- #1530: máquina diaria de fichaje, netWorkedMinutes con CET/CEST y neutralización CSV están en main. Push CI sobre `081c9785`: 195 suites / 1.627 PASS; CLOCK-10 y CLOCK-12 PASS; 12 tests de clocking policy.
- Merge real de TPV: #1522/#1546 → #1526/#1553 → #1523/#1547 → #1525/#1549. #1553 era independiente; se integró antes de cierre Z y consistencia, sin solapamiento de archivos.
- #1529 fue sustituida por #1552. El operador confirma que Wix Test Site usa `ZONA MARIAN.t7n5u.js` y `Politica de cookies.a4j7m.js` con `wixWindowFrontend`; el export Git conserva `ZONA MARIAN.gn7mx.js` y no contiene `.a4j7m.js`. No se renombra ni inventa código hasta sincronizar el export.
- `widgetBridge.js` ya apunta a `/politica-privacidad-texto`; no se cambió una ruta verificada.
- Los módulos RAW compartidos siguen teniendo consumidores Bookings, E-commerce y Laboral; no se ha hecho retirada global.
- Runtime Wix Preview, OAuth app-only Wix→Graph, SharePoint upload/read-back, publicación, automatizaciones y aceptación fiscal no están certificados.

**RELEASE: NO-GO.** CI offline PASS no equivale a Runtime PASS.

---

## Addendum de estado — 2026-12-22, continuación

**HEAD documental:** `1978bba0d73f78a1d9036e3ae6700a66b8da4c9b`.

- PR #1553 fusionada: `e1c9da5e428c2a59f3976a22156d5a73e93d3c02`. Backend quality gates y platform-guards SUCCESS sobre su HEAD.
- #1547 y #1549 siguen abiertas. Sus fallos previos de Layer 2 se originan en una expectativa obsoleta que exigía el productor RAW de cierre Z eliminado. La prueba de productor vivo ya no debe exigir `MARIAN_CASH` en `tpvCierres.web.js`; el schema/fixture sintético de cash se conserva.
- Último corte de #1547: backend quality gates IN_PROGRESS, platform-guards SUCCESS. Último corte de #1549: nuevo HEAD, mergeable=true, todavía sin checks nuevos visibles. No integrar hasta CI verde en los HEAD vigentes.
- Informe ampliado: [PR-CONSOLIDATION-2026-12-22](audits/PR-CONSOLIDATION-2026-12-22.md).

**Release NO-GO.** No se ha certificado Wix Runtime, M365/Graph app-only, SharePoint read-back ni ejecución fiscal AEAT.

---

# STATE-NOW — estado operativo

**Corte verificado:** 2026-12-22 08:09 UTC  
**Repo:** `nachoortegazgz/marianmadridz` · **rama:** `main` · **Base funcional verificada antes de este lote documental:** `efce65bf1e1a2c74423d143929d4a9de839c933c`  
**Release:** **NO-GO**. No autoriza publicación Wix, producción fiscal, cobros reales, notificaciones, escritores externos, jobs ni cambios de tenant.

## Integraciones verificadas en GitHub

| PR | Commit de integración | Alcance y límite |
|---|---|---|
| #1527 | `d6426728` | Borradores legales internos; no publicados ni aprobados jurídicamente. |
| #1536 | `081c9785` | Primera corrección laboral; no fue suficiente para arreglar la regex CSV. |
| #1520 | `bfcfa377` | Documentación Wix Backend Events / restricciones Velo. |
| #1521 | `d64876ef` | Inventario estático de 1.230 campos; no aprueba mappings. |
| #1542 | `6eee9112` | Regex CSV corregida; Layer 1/2, suite offline completa, pruebas P0, SDK, ESLint y Wix guards PASS en HEAD. |
| #1513 | `2c86c5aa` | Linaje estático de 7 dominios; evidencia documental, no Runtime. |
| #1548 | `d1753ca1` | Consolidación de estado y límites de release. |
| #1551 | `053b6e1c` | Roadmap atómico MVP, planificación sin autorización de efectos. |
| #1552 | `beefbfc0` | Inventario Pages/Stores; separa evidencia Git de observaciones Test Site. |
| #1550 | `cbf18f18` | Linaje CMS productor/consumidor; registro estático. |
| #1540 | `edbd18bd` | Bundle UBL 2.1 / CreditNote y soporte R1–R5; requiere mantener límites fiscales. |
| #1554 | `577f8a3a` | Rebase UBL sobre main corregido; backend offline quality PASS en HEAD. |
| #1546 | `b6eb116b` | Retirada del sidecar RAW no durable de ventas TPV; se conserva transacción CMS y ledger. |
| #1547 | `36e784ec` | Retirada del sidecar RAW no durable del cierre Z; se conservan Ticket Z, movimiento y auditoría nativos. |
| #1549 | `efce65bf` | Lecturas fuertes en flujos críticos, intents de pago diferenciados, y cierre de sidecars no durables; Layer 1/2, suite offline y Wix guards PASS en HEAD. |
| #1553 | `e1c9da5e` | Dirección de cita corregida, identidad fija retirada del widget admin y panel dev TPV permanentemente oculto. |

Los commits de integración no prueban Wix Runtime, Preview/Published ni estado del tenant. Para PRs cuyo workflow de push fue cancelado, la evidencia se limita a los checks de PR del HEAD correspondiente.

## TPV y captura de hechos

- Las ventas y cierres Z ya no emiten sidecars RAW best-effort. La fuente de verdad permanece en colecciones nativas Wix: `TransaccionesTPV`, movimientos de caja, Ticket Z e histórico/auditoría.
- No se ha implementado todavía el writer durable Wix → Graph → SharePoint. La retirada de sidecars no equivale a exportación externa; el backlog de exportación permanece abierto.
- #1549 aplica consistencia fuerte a lecturas críticas y distingue `paymentIntentId` por línea de pago. La suite offline pasó.
- El catálogo público de reservas conserva rate limit para anónimos usando el bucket compartido existente. Es un límite conocido: no se desactiva hasta disponer de una identidad por cliente fiable en el contexto de webMethod.
- No activar pagos/capturas reales. El TPV Runtime y la conciliación E2E siguen pendientes.

## Fiscalidad y UBL

- Veri*Factu sigue fuera del MVP; solo `TEST_EXTERNAL`. Producción fiscal bloqueada.
- UBL 2.1 builder y XSD bundle están integrados como base aislada. XSD solo acredita estructura XML; no equivale a Schematron EN 16931, validación contable/jurídica ni conformidad fiscal española.
- No hay firma, certificados, envío AEAT ni writer fiscal productivo autorizado.
- Los borradores legales siguen sin identidad jurídica completa ni revisión legal final.

## Documentación y PRs

- Lote documental #1556: consolida README, índice, AI-CONTEXT, checklist supersedida y este estado. Verificar su estado de integración directamente en GitHub; su contenido no cambia el baseline funcional descrito arriba.
- Las PR antiguas #1514/#1539/#1524/#1515 y duplicados TPV/fiscales se cerraron o sustituyeron por PRs integradas. Consultar GitHub para historial.
- #1556 incorpora un backlog documental con corte histórico; su sección de PRs no debe tratarse como estado vivo.

## Arquitectura externa y límites

- Wix continúa como SSOT de operaciones y datos transaccionales.
- Microsoft 365/SharePoint es la capa externa de custodia y consulta prevista; esta tanda no modificó tenant, permisos, ACL ni contenido.
- No hay evidencia nueva de OAuth app-only desde Wix Runtime, carga/read-back SHA-256 ni evento `C3_PACKAGE_VERIFIED`.
- No se publicaron cambios Wix ni se activaron cron/jobs.
- UBL/XSD offline no significa Schematron EN 16931 completo, firma XAdES, aceptación AEAT ni remisión fiscal.
- Los inventarios y mapas de linaje son evidencia estática; no prueban Runtime ni sincronización del Test Site con Git.

**Prioridades:** rebasar #1547/#1549; corregir el fallo platform-guards de #1553; completar verificación OAuth Wix→Graph y E2E SharePoint read-back; mantener RELEASE NO-GO hasta satisfacer los gates.

---

> El contenido histórico que sigue se conserva para trazabilidad, pero sus SHA, listas de PR abiertas, prioridades y estados anteriores están supersedidos por este encabezado y por el informe de consolidación enlazado.

# STATE-NOW — estado operativo

**Corte verificado:** 2026-12-22 07:51 UTC  
**Repo:** `nachoortegazgz/marianmadridz` · **rama:** `main` · **SHA:** `6eee91127b335e50dba03b7541d906e5a15b7abf`  
**Release:** **NO-GO**. No autoriza publicación Wix, producción fiscal, cobros reales, notificaciones, escritores externos, jobs ni cambios de tenant.

## Estado de integración verificado

PR fusionadas en esta secuencia (solo GitHub; no implica Runtime ni despliegue Wix):
- #1527 — borradores legales internos y checklist; commit `d64267280ebdd68768075b336411c93cad1db34c`. No publicados; requieren revisión jurídica y datos societarios.
- #1536 — corrección inicial de política laboral; commit `081c97851e3656942965a8c7d647043ef212e940`. La CI posterior mostró que la regex CSV aún era inválida; no considerar este commit como corrección definitiva.
- #1520 — documentación de entrega de Wix Backend Events y restricciones npm/Velo; commit `bfcfa3771c281ca7595aacfbbca0f0e583277276`.
- #1521 — inventario estático de 1.230 campos CMS y contrato de placeholders; commit `d64876efd7fd76530d12b994a7c394ff0c017151`. No aprueba mappings legales ni columnas destino.
- #1542 — corrección definitiva de la regex CSV, commit `6eee91127b335e50dba03b7541d906e5a15b7abf`. PR CI: Layer 1, Layer 2, suite offline completa, pruebas P0, SDK checks, ESLint y Wix platform guards SUCCESS en HEAD `ae4cca2f4391b9038a1bfabd2c4a7da78734915c`. La fuente en main contiene `/^[\\s]*[=+@-]/`. El workflow push posterior a merge aún no tiene evidencia de ejecución final en esta lectura.

## Arquitectura externa — diseño vs implementación

- **Autoridad:** Wix Apps/CMS son SSOT de los hechos operativos por dominio. SharePoint es custodia documental/evidencial; Excel es derivado reconstruible, no ledger.
- **Diseño objetivo:** backend Wix como writer externo único mediante Microsoft Graph v1.0; Power Automate auxiliar para alertas y conciliación. No se autoriza un writer Power Automate alternativo.
- **No implementado/verificado:** Graph app-only desde Wix Runtime, generación XLSX compatible con Velo, carga/read-back/hash en SharePoint y E2E completo.
- **Legado aún presente:** RawSourceOutbox, dispatch/callsites y jobs RAW siguen en el repositorio. No eliminar ni desconectar hasta implementar y verificar el sustituto durable; no afirmar que el nuevo writer ya existe.
- **Biblioteca documental:** `MarianMadrid_RegistroFiscal` es la referencia de diseño documentada; su configuración, ACL y estado tenant deben revalidarse mediante lectura actual antes de cualquier operación.

## Inventario y linaje

- Snapshot CMS versionado: 45 colecciones (16 NATIVE, 29 WIX_APP), 1.230 campos; corte 2026-12-17. No es lectura live actual.
- Registro canónico #1521: todos los campos siguen `INVENTORIADO_NOT_MAPPED`, sin columna destino ni mapping legal aprobado.
- Linaje estático #1513/#1550: 7 colecciones/481 campos; 357 con referencias literales y 124 sin coincidencia en módulos inspeccionados; 749 restantes no inspeccionados. Las 9.758 coincidencias textuales no prueban semántica, ejecución ni Runtime.

## PRs abiertas y bloqueos observados

- #1556: documentación Wix-first y retirada de la checklist PA antigua; checks pendientes en su HEAD.
- No hay otras PR abiertas en la última consulta de GitHub.
- Pendiente crítico: implementar y probar writer externo durable desde Wix backend a SharePoint Graph, con idempotencia, read-back, hash, reconciliación y controles de errores.
- Pendiente: verificar Wix Editor/Runtime, roles TPV, reservas F1/F2, pagos, cierres Z, colecciones y permisos efectivos en el tenant.
- Pendiente: completar mappings de Excel con fuente Wix demostrada y validación contable/fiscal/laboral.
- Pendiente: validar UBL con Schematron EN 16931 y normativa española antes de cualquier uso no sintético.

## Gates permanentes

- Reservas duales F1/F2 conservan Bookings V2 y la saga; no sustituir por multi-service.
- TPV: efectivo, tarjeta externa, Bizum, mixtos secuenciales, devoluciones, movimientos, arqueo X, cierre Z e histórico; segundo recuento prevalece. `tpvCierres.web.js` es único responsable del cierre Z; histórico solo lectura.
- Acceso TPV: roles Wix `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`; no duplicar autorización.
- Veri*Factu fuera del MVP; solo `TEST_EXTERNAL`. Producción fiscal bloqueada.
- No ejecutar cobros/capturas reales, notificaciones, automatizaciones/jobs, writers externos, remisiones AEAT, cambios ACL/secretos ni publicación sin autorización y gates.
- CI/offline no demuestra Wix Runtime, tenant, Preview/Published, permisos efectivos, E2E, SharePoint read-back ni release.

**Siguiente prioridad:** mantener main con CI íntegra; completar #1513/#1539/#1514 tras CI; revisar #1540 como componente aislado; corregir PRs TPV sin pérdida de captura; consolidar documentación canónica y actualizar este archivo con SHA/checks exactos.

---

## Historial documental anterior (conservar como evidencia, no como estado vigente)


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


## Addendum — integración TPV #1547 y #1549 (2026-12-22)

- PR #1547 **MERGED** a las 08:07:24Z. Merge commit `36e784ec7aed2d2c9388aa4cdbc1df3914e546ac`; retirado el sidecar RAW no durable de cierre Z. El commit pasó a ser la nueva base de `main`.
- PR #1549 **MERGED** a las 08:08:02Z. Merge commit `efce65bf1e1a2c74423d143929d4a9de839c933c`; padres verificados: `36e784ec7aed2d2c9388aa4cdbc1df3914e546ac` (main con #1547) y `955e48d22e36985ec0117cc4d0bcb0fb8ced8b29` (HEAD validado de #1549).
- Checks sobre el HEAD exacto de #1549: Backend quality gates **SUCCESS** y platform-guards **SUCCESS**. GitHub confirmó `mergeable=true`, `mergeable_state=clean` antes de la integración concurrente.
- El diff del merge final de #1549 contiene únicamente consistencia fuerte, payment intents y contratos/rate-limit asociados; no reintroduce `tpvCierres.web.js` ni el sidecar RAW retirado por #1547.
- `main` verificado tras ambas integraciones: `efce65bf1e1a2c74423d143929d4a9de839c933c`.
- Estas integraciones son cambios de código/contratos con CI offline. No acreditan pruebas Runtime Wix, publicación, pagos reales, ni certificación OAuth app-only Wix → Graph → SharePoint.
- La certificación Wix–Graph–SharePoint permanece **PENDIENTE**. No se modificaron secretos, ACL, datos CMS, automatizaciones ni publicación Wix. RELEASE permanece **NO-GO**.
