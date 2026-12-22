## Addendum de continuación — 2026-12-22

### Nueva integración verificada

- PR #1553 `fix(widgets): correct TPV address and hide developer/admin UI` fusionada por squash.
- Commit de merge: `e1c9da5e428c2a59f3976a22156d5a73e93d3c02`.
- Checks sobre HEAD `2aaebfee4421390e08da8a973e38fbfbe9d48bd9`: Backend quality gates SUCCESS y platform-guards SUCCESS.
- Cambios integrados: dirección del negocio corregida en ticket/calendario; panel de desarrollo oculto por defecto; se elimina la afirmación de identidad/rol fijo; listener duplicado eliminado; prueba contractual añadida.

### Diagnóstico de #1547 y #1549

- Se inspeccionaron los logs de los runs previos `51006343164` (#1547) y `51006451853` (#1549).
- Ambos fallaron en Layer 2 por una expectativa obsoleta en `rawSourceDomainSchemas.contract.test.mjs`: la prueba exigía que `tpvCierres.web.js` siguiera declarando `sourceSystem: MARIAN_CASH`.
- El contrato de #1549 ya retira esa exigencia del conjunto de productores vivos, manteniendo el schema de `cash` y los fixtures sintéticos. La rama #1547 también refleja ya esa lista de productores sin el cierre Z.
- Tras las actualizaciones se lanzaron nuevos workflows. En el último corte, #1547 HEAD `f8557405c6088807301d075bdc885af10479e776` tenía Backend quality gates IN_PROGRESS y platform-guards SUCCESS; #1549 HEAD `955e48d22e36985ec0117cc4d0bcb0fb8ced8b29` estaba mergeable pero todavía sin checks asociados visibles.
- No integrar #1547 ni #1549 hasta que los checks completos del HEAD vigente terminen SUCCESS y GitHub confirme mergeability.

### Estado de main

- HEAD tras fusionar #1553: `e1c9da5e428c2a59f3976a22156d5a73e93d3c02`.
- Abiertas en este corte: #1547 y #1549. #1553 deja de figurar como abierta.
- El release permanece NO-GO; los merges no acreditan Runtime Wix, SharePoint/Graph, pagos reales ni aceptación fiscal.

# Consolidación de PR y estado de integración — 2026-12-22

## Corte verificado

- Repositorio: `nachoortegazgz/marianmadridz`
- `main` observado: `b58ae0997e31f8760db69d04fd3265ad9732ea5a`
- No quedan abiertas las PRs de esta secuencia; otras PRs fuera de alcance se consultan directamente en GitHub.
- Esta consolidación registra estados GitHub/Actions observados; no equivale a certificación de Runtime Wix, SharePoint, Microsoft Graph ni AEAT.

## PRs integradas en main

| PR | Resultado | Commit de merge | Alcance |
|---|---|---|---|
| #1532 | MERGED | `4be6defa11a2238537182fba373e4f3c9ca0295b` | Guardas de consentimiento Wix y consistencia fuerte. |
| #1534 | MERGED | `75304f02ec4059f8e8ea0f1fcc4f9d4969cfb2a4` | Gate pre-cutover, diseño CMS Test/Live, diseño Graph y triage. |
| #1527 | MERGED | `d64267280ebdd68768075b336411c93cad1db34c` | Borradores legales internos; no publicados/aprobados. |
| #1520 | MERGED | `bfcfa3771c281ca7595aacfbbca0f0e583277276` | Restricciones Wix Backend Events y Velo packages. |
| #1521 | MERGED | `d64876efd7fd76530d12b994a7c394ff0c017151` | Registro estático de 1.230 campos CMS. |
| #1542 | MERGED | `6eee91127b335e50dba03b7541d906e5a15b7abf` | Corrección final de regex CSV y validación laboral pura. |
| #1556 | MERGED | `b58ae0997e31f8760db69d04fd3265ad9732ea5a` | Índice Wix-first, checklist PA histórica y backlog documental. |
| #1552 | MERGED | `beefbfc0d472ce84b1195ec7ae11d32d56939351` | Inventario Pages/Stores y distinción Git frente a Test Site externo. |
| #1551 | MERGED | `053b6e1c61a1bd8ee320ec67b3c43d39b2b7ad57` | Hoja de ruta de cierre seguro del ecosistema MVP. |
| #1548 | MERGED | `d1753ca17565be1333ac575d1aec056728616aeb` | STATE-NOW/AI-CONTEXT y gates de release documentales. |
| #1546 | MERGED | `b6eb116b58ec0da95a4918628ad6be3abcb5b7aa` | Retirada del sidecar RAW no durable de ventas TPV; conserva ledger nativo. |
| #1553 | MERGED | `e1c9da5e428c2a59f3976a22156d5a73e93d3c02` | Correcciones widgets: dirección, panel dev oculto, listener y etiqueta fija eliminados. |
| #1547 | MERGED | `36e784ec7aed2d2c9388aa4cdbc1df3914e546ac` | Retirada del sidecar RAW de cierre Z; conserva Ticket Z y auditoría nativa. |
| #1549 | MERGED | `efce65bf1e1a2c74423d143929d4a9de839c933c` | Consistencia fuerte, paymentIntentId por índice; conserva el bucket anónimo compartido fail-closed. |
| #1540 | MERGED | `edbd18bdf9502f76634d264e39640fe1260b55bb` | UBL 2.1: notas de crédito R1–R5 y validación XSD offline. |
| #1550 | MERGED | `cbf18f1829906f2e72d61e270d5b1c2643e2f616` | Linaje estático de siete dominios CMS. |
| #1554 | MERGED | `577f8a3a4b8364145808c95d8c1aea8814159ebe` | GitHub registra PR integrada; diff final de 0 archivos y 0 adiciones/eliminaciones, por lo que no se contabiliza como cambio funcional adicional. |

### Evidencia CI observada antes de integración

- #1552: Backend quality gates y Markdown local links — SUCCESS.
- #1551: Backend quality gates y Markdown local links — SUCCESS.
- #1548: Backend quality gates y Markdown local links — SUCCESS.
- #1546: Backend quality gates y platform-guards — SUCCESS.
- #1540: Backend quality gates, platform-guards, Markdown local links y validator-and-gateway-tests — SUCCESS.
- #1550: Backend quality gates y Markdown local links — SUCCESS.
- #1554: mismos checks de backend, platform guards, links y validator/gateway — SUCCESS; PR sin diff final.

## PRs cerradas sin merge por sustitución

Se cerraron conservando la trazabilidad y añadiendo el motivo en el cuerpo de cada PR:

- #1539 → sustituida por #1552.
- #1514 → sustituida por #1551.
- #1513 → sustituida por #1550.
- #1524 → sustituida por #1548.
- #1522 → sustituida por #1546.
- #1523 → sustituida por #1547.
- #1525 → sustituida por #1549.
- #1526 → sustituida por #1553.
- #1531 → sustituida por #1540.
- #1515, #1516, #1517, #1518 y #1519 → consolidación documental en #1548.
- #1541 → sustituida por #1552.

## Estado de PRs recientes

- #1559 MERGED; commit `0781c4fac0bf1866df61c8569234209d75475f39`.
- #1564 CLOSED WITHOUT MERGE; red-phase completada, suite detectó el fallback de identidad esperado.
- #1565 MERGED; commit `b58ae0997e31f8760db69d04fd3265ad9732ea5a` (reconciliación documental, ahora supersedida por este addendum).

## Preflight SharePoint app-only — estado tras merge #1559

El módulo admin-only `runSharePointAppOnlyPreflight` usa `wix-secrets-backend.v2` y `wix-auth` elevate; conserva las cinco claves canónicas `MM_GRAPH_*`. Hace token exchange OAuth y solo GET de recursos Graph; no realiza mutaciones SharePoint ni devuelve valores secretos. CI PASS en el HEAD de PR. **No se ha invocado en Wix Preview/Runtime**, no se ha leído Secrets Manager ni se ha validado el grant `Sites.Selected`/Read en el tenant. La ejecución manual requiere autorización del propietario y confirmación de Draft/Preview.

## Resultado técnico consolidado

1. Se retiró de la ruta de ventas TPV el despacho RAW best-effort que no era durable. Se conserva la persistencia nativa TPV.
2. Se integró soporte UBL 2.1 para rectificativas R1–R5 con validación XSD local/offline. Esto no acredita conformidad Schematron EN 16931 completa, aceptación AEAT, firma XAdES ni envío fiscal real.
3. Se integró documentación de inventario, linaje estático y roadmap. Los informes estáticos no prueban ejecución Runtime ni sincronización del Test Site con Git.
4. Se retiraron los sidecars RAW de ventas TPV y cierre Z; siguen vivos los productores Bookings, E-commerce y Laboral.
5. Los fixes P0 de consistencia/pagos/rate-limit están integrados en #1549.
6. Las correcciones de widgets están integradas en #1553; widgetBridge.js ya usa /politica-privacidad-texto.

## Límites externos y release

- Wix sigue siendo SSOT para operaciones y datos transaccionales.
- Microsoft 365/SharePoint es la capa externa prevista; esta consolidación no ejecuta escrituras ni cambios de ACL.
- No se ejecutó ni se certificó OAuth app-only Wix → Graph, carga/read-back SHA-256, ni evento `C3_PACKAGE_VERIFIED`.
- No se publicó Wix, no se activaron cron/jobs, no se modificaron secretos ni permisos de Entra/SharePoint.
- No hubo envío real a AEAT ni manipulación de certificados.
- RELEASE permanece **NO-GO** hasta completar gates Runtime, seguridad, fiscalidad y aceptación operativa aplicables.

## Próximos pasos

1. Continuar el inventario de productores RAW vivos de Bookings, E-commerce y Laboral; retirar primero sus call sites y solo después los módulos compartidos sin consumidores.
2. Ejecutar Wix Preview read-only Runtime en los workflows existentes; no hacer writes hasta confirmar contención de efectos externos.
3. Verificar OAuth app-only Wix→Graph, upload/read-back SHA-256 y evento C3_PACKAGE_VERIFIED en QA aislado.
4. Mantener separado CI offline del despliegue, Runtime Wix, SharePoint y aceptación fiscal.


## Addendum final — reconciliación e integración #1547 / #1549 (2026-12-22)

### #1547 — retirada del sidecar RAW de cierre Z
- Estado final GitHub: **MERGED** (08:07:24Z).
- HEAD de la rama: `f8557405c6088807301d075bdc885af10479e776`.
- Merge commit: `36e784ec7aed2d2c9388aa4cdbc1df3914e546ac`.
- Este commit se convirtió en la base actualizada de `main`. No fue necesario reescribir la rama ya integrada ni descartar sus checks.

### #1549 — consistencia fuerte y payment intents
- HEAD final validado: `955e48d22e36985ec0117cc4d0bcb0fb8ced8b29`.
- Checks sobre ese SHA: Backend quality gates **SUCCESS** (run [51006837668](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51006837668)) y platform-guards **SUCCESS**** (run [51006837767](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51006837767)).
- GitHub informó `mergeable=true` y `mergeable_state=clean`. La integración ocurrió concurrentemente mientras se preparaba la operación; se detectó el cierre/merge externo y no se repitió la mutación.
- Estado final: **MERGED** (08:08:02Z), commit `efce65bf1e1a2c74423d143929d4a9de839c933c`.
- Verificación de padres del merge: #1547/main `36e784ec7aed2d2c9388aa4cdbc1df3914e546ac` + HEAD #1549 `955e48d22e36985ec0117cc4d0bcb0fb8ced8b29`.
- El diff efectivo del merge contiene seis archivos de consistencia, payment intents y tests. No incluye `src/backend/tpv/tpvCierres.web.js`, por lo que no reintroduce el sidecar retirado por #1547.

### Estado consolidado
- `main` verificado: `efce65bf1e1a2c74423d143929d4a9de839c933c`.
- #1547 y #1549 ya no están abiertas; cambios integrados sin forzar refs ni repetir merges.
- No se ejecutó ni se certificó Runtime Wix, OAuth app-only desde Wix, Graph upload/read-back, evento `C3_PACKAGE_VERIFIED`, publicación Wix ni activación de automatizaciones.
- Certificación Wix–Graph–SharePoint: **PENDIENTE**. RELEASE: **NO-GO**.


## Addendum final — orden real de integración (2026-12-22)

| Orden real | PR | HEAD validado | Merge commit | CI y tests exactos |
|---:|---|---|---|---|
| 1 | #1546 (sustituye #1522) | `59b0b2418e4942840f6e7380a3b6435fbf0ba886` | `b6eb116b58ec0da95a4918628ad6be3abcb5b7aa` | Backend 196 suites / 1.631 PASS; platform-guards PASS. |
| 2 | #1553 (sustituye #1526) | `2aaebfee4421390e08da8a973e38fbfbe9d48bd9` | `e1c9da5e428c2a59f3976a22156d5a73e93d3c02` | Backend 199 suites / 1.647 PASS; platform-guards PASS. |
| 3 | #1547 (sustituye #1523) | `f8557405c6088807301d075bdc885af10479e776` | `36e784ec7aed2d2c9388aa4cdbc1df3914e546ac` | Backend 198 suites / 1.644 PASS; platform-guards PASS. |
| 4 | #1549 (sustituye #1525) | `955e48d22e36985ec0117cc4d0bcb0fb8ced8b29` | `efce65bf1e1a2c74423d143929d4a9de839c933c` | Backend 200 suites / 1.651 PASS; platform-guards PASS. |

La secuencia efectiva fue #1522 → #1526 → #1523 → #1525. #1525 conserva el bucket anónimo compartido hasta disponer de identidad por cliente fiable. #1526 era independiente y se integró antes de #1523/#1525; no compartía archivos con esos cambios. No se afirma que se siguiera literalmente el orden solicitado #1522 → #1523 → #1525 → #1526.

## Resultado final

- #1540 UBL: HEAD `2d3c7f37ec6bd0088343c6f63a7a647f7a056ec3`, Backend 198 suites / 1.644 PASS; validator/gateway PASS; `UBL_XSD_BUNDLE_PASS files=15 schemas=2 network=disabled`; Python 18 + 21 tests PASS; merge `edbd18bdf9502f76634d264e39640fe1260b55bb`.
- #1530 quedó cerrada sin merge. La corrección laboral efectivamente integrada fue #1542 (`6eee9112`); el push CI posterior de main en `efce65bf` pasó 200 suites / 1.651 tests, con CLOCK-10 y CLOCK-12 PASS.
- #1534: pre-cutover gate (3 tests PASS), diseño CMS Test/Live y diseño Graph integrados. #1532: guardas de consentimiento/consistencia. #1548: estado documental Wix-first. #1552: inventario Pages/Stores.
- widgetBridge.js conserva /politica-privacidad-texto; no se cambió una ruta que ya estaba cubierta por contrato.
- RAW compartido restante: productores bookingSaga.js, rawBookingLifecycle.js, rawSourceEcomProducers.js, horario.web.js; dispatcher/envelope, writer/outbox, recovery, crons.js job 17, jobs.config, http-functions.js, internalConfig.js y dataAccessPolicy.js siguen vivos por esos consumidores. No existe aún retirada global segura.
- main verificado al crear este addendum: `b58ae0997e31f8760db69d04fd3265ad9732ea5a`. RELEASE NO-GO; Runtime Wix/M365/AEAT no ejecutado.
