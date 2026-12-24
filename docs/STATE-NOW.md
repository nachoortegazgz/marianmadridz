# Estado vigente — corte verificado 2026-12-24 06:12 (Europe/Madrid)


## Corte GitHub y PR activas — 2026-12-24 06:12

- **HEAD verificado:** `main@5c6742de8250ea4ee4a23aa6419c8b9de28038b4`.
- **CI de ese SHA:** Backend quality gates SUCCESS (run [51513898088](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51513898088)) y Wix platform guards SUCCESS (run [51513898100](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51513898100)). Esto acredita CI del SHA, no Runtime Wix, sincronización del Editor ni aceptación E2E.
- **PR abiertas verificadas:** #1691, #1692, #1696, #1699 y #1700. #1690, #1693, #1694, #1695 y #1698 están cerradas sin merge; #1694 fue sustituida por #1696, #1695 por #1698 y #1698 por #1699.
- **#1690 — recuperación de proyección EventLog/CajaActual:** CERRADA sin merge. HEAD `d01400791f3e4eb97c6cfd1ae2175cbd8eb65e9a`; Backend quality gates FAILURE y platform-guards SUCCESS. Su propuesta se continúa en #1693; no se integró #1690.
- **#1693 — recuperación EventLog:** CERRADA sin merge tras Backend quality gates FAILURE. Su reemplazo es #1695.
- **#1695 — recuperación EventLog:** CERRADA sin merge; el HEAD que reportó el PR no incluía los últimos commits de la rama. Su contenido actualizado se trasladó a #1698.
- **#1698 — recuperación EventLog:** CERRADA sin merge; su último CI detectó que el reconciliador podía consultar movimientos TPV y dos anclas P0 obsoletas. Su corrección se trasladó a #1699.
- **#1699 — reconciliación EventLog/CajaActual:** HEAD `dfcf8b7933fab8d199d8c7a5a9d2858bc352adcc`; Backend quality gates SUCCESS (run `51517696144`) y platform-guards SUCCESS (run `51517696136`). Añade exclusión `recordSource != TPV_LEDGER_SOURCE` a la consulta de pendientes y actualiza contratos P0. Mantiene CAS `PENDIENTE→OK`, proyección idempotente y hashes históricos separados. Runtime/E2E NOT RUN.
- **#1700 — EventLog + unificación de hash:** HEAD `889ec025d181d61c875c6655b8131ee9bf797e95`; Backend quality gates IN_PROGRESS y platform-guards SUCCESS. Revisión bloqueante: elimina el payload hash legacy PRESENCIAL y no excluye `TPV_LEDGER_SOURCE` de la consulta de reconciliación. Comentario de revisión publicado; no aceptar sin restaurar ambas protecciones.
- **#1691 — aviso de pagos TPV:** HEAD `3ff29364432db49fe5d8e920d4379fb2ffc183ff`; Backend quality gates SUCCESS. Cambio de texto para aclarar un medio por envío, devoluciones TPV solo en efectivo y confirmación externa del proveedor. No modifica la lógica transaccional.
- **#1692 — SharePoint eCommerce/C3:** HEAD `16193d8433545d7af2bcf0b52efaf9601c199025`; Backend offline quality gates SUCCESS (run `51516474893`) y platform-guards SUCCESS (run `51516474855`). Se corrigieron fixture de carpeta trimestral y escape de salto de línea. Esto acredita CI offline del SHA, no Graph Runtime ni upload/read-back. Sync continúa deshabilitado; sin upload, avance de cursor, lock ni notificación.
- **#1696 — consolidación documental y RBAC:** HEAD `4ff267d42a55d05c4f63842070cd2e35d65449a6`; Documentation quality SUCCESS (run `51517950886`) y platform-guards SUCCESS (run `51517951006`); Backend offline quality gates IN_PROGRESS (run `51517950861`). No fusionada.
- **Release:** NO-GO. No hay evidencia nueva de Wix Runtime, E2E, Payments TEST efectivo, Graph upload/read-back ni aceptación fiscal. No se modificó Wix, tenant, datos productivos, secretos ni automatizaciones en este corte.

### RBAC TPV — nombre canónico reconciliado

- El código vigente en `src/backend/tpv/tpvMemberRolesCore.js` usa el ID STAFF `a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc` y la etiqueta visible `STAFF MIEMBROS ROL`. El propietario confirmó la correspondencia del ID y nombre.
- La autorización backend compara el ID, no el texto del título. `ROL MIEMBROS STAFF` era una denominación documental antigua; se corrigieron los contratos, README TPV, traceability, directivas, guía Wix y comentario HTML. El test de bootstrap se alineó al nombre visible.
- Esto no acredita una lectura independiente del tenant ni Runtime autenticado.

## Directiva de entorno Wix — 2026-12-24 (confirmación del propietario)

- **Destino de pruebas:** Test Site de Wix, identificado por https://www.marianmadrid.es/?rc=test-site. No usar Editor Preview como destino de los E2E solicitados.
- **CMS:** el propietario confirma que el modo Sandbox ha sido eliminado y que las colecciones CMS de este sitio existen/operan únicamente en LIVE. No crear ni esperar colecciones Sandbox, no pedir atestación del interruptor Sandbox y no usar el recuento histórico LIVE/SANDBOX del 2026-12-22 como estado actual.
- **Pagos:** el propietario declara el sitio en modo TEST con Payments simulado. Esta declaración no equivale por sí sola a evidencia Runtime de que cada flujo/credencial/proveedor esté en test ni autoriza capturas reales.
- **Seguridad:** “LIVE seguro” es la configuración/objetivo declarado por el propietario; antes de ejecutar escrituras se deben verificar las barreras reales: test mode de Payments, ausencia de captura/transferencia real, notificaciones y automatizaciones contenidas, datos QA identificados, idempotencia, read-back y conciliación. Las colecciones CMS se tratan como LIVE y compartidas; no se atribuye aislamiento a rc=test-site.
- **TPV autenticado — workflow alineado, Runtime pendiente:** PR #1655 integra `.github/workflows/wix-preview-sandbox-tpv.yml` como ejecución manual read-only fija contra `https://www.marianmadrid.es/?rc=test-site`; elimina el modo de escritura del workflow, las atestaciones Sandbox y los secretos de cliente QA. Conserva sesiones privadas MEMBER STAFF y no-STAFF para QA-001, con borrado del storage state temporal. CI del SHA PR `136e1e32e1f431a64b920f8b4f3893d7b0f87e51`: backend quality gates y Wix platform guards PASS. El workflow no se ha despachado; no hay evidencia Runtime ni de disponibilidad del Test Site. El runner de Bookings read-only ya valida `rc=test-site`, aunque mantiene nomenclatura Preview; el workflow `wix-booking-preview-runtime.yml` de escritura quedó deshabilitado fail-closed por PR #1663. PR #1668 añade `WIX_TPV_TARGET=test-site` explícito al runner TPV y conserva read-only; CI PASS en el SHA `f075d3696e648d3a1b054b8135de32ca9439eec3`. CMS LIVE compartido, Wix Apps con efectos potenciales y Payments TEST aún no verificado.
- **Evidencia y alcance:** confirmación del propietario recibida en conversación el 2026-12-24. No se ha realizado en esta intervención una mutación tenant ni una prueba Runtime de pago o escritura CMS. Mantener el release comercial/publicación NO-GO hasta completar gates y aceptación.


## TPV — eventos Wix nativos, bridge y QA Test Site (integrado por PR #1671)

- **Integración:** PR [#1671](https://github.com/nachoortegazgz/marianmadridz/pull/1671) está MERGED. Su HEAD histórico fue `92acf4857d8d472aceab3d345ec9d11117306918`; no confundirlo con el SHA actual de main. Incluyó normalización de pedidos eCommerce Velo desde `event.data.order`, `event.entity` o `event.order`; fallback de IDs nativos; handlers Velo sin depender de sobres HTTP `actionEvent`; eliminación de validaciones duplicadas del listener HTML conservando bridgeId, messageId/requestId, nonce, origen/source y correlación.
- **Limpieza:** PR [#1672](https://github.com/nachoortegazgz/marianmadridz/pull/1672) está MERGED. HEAD histórico `f76ddb3dba6e2c4bc9cbb254c220c03d986bd52d`; eliminó 663 líneas y añadió 163 en 37 archivos según metadatos GitHub. No equivale a validación Runtime ni a aceptación funcional de CajaActual.
- **Documentación de entorno:** PR [#1674](https://github.com/nachoortegazgz/marianmadridz/pull/1674) está MERGED. HEAD `513b19526b1bd34adceffd835601e12917edbb43`; Documentation quality SUCCESS en run [51493107642](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51493107642).
- **Runtime:** NOT RUN en la evidencia consultada. El workflow TPV Test Site es manual/read-only; no hay evidencia de despacho autenticado, de disponibilidad efectiva del Test Site ni de comportamiento real de CajaActual, Ticket X, cierre Z o eventos Wix.
- **Tenant:** la lectura documentada del 2026-12-24 identificó Editor clásico, Velo activo, estado Draft, moneda EUR, zona Europe/Madrid, Wix Bookings y Stores Catalog V3. No acredita sincronización del SHA GitHub con Wix ni disponibilidad de Test Site.
- **Seguridad:** no se han acreditado escrituras CMS E2E, cobros reales, notificaciones, automatizaciones, remisiones AEAT ni publicación/despliegue. AEAT/SIF/Veri*Factu continúa fuera del MVP y producción fiscal bloqueada.
- **Siguiente paso:** mantener Runtime read-only hasta verificar precondiciones Wix y contención de efectos; no ejecutar escrituras en CMS LIVE compartido por asumir aislamiento del Test Site.

## Acceso TPV — autorización Wix (código integrado; tenant pendiente)
- El código integrado configura como ID STAFF `a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc` y compara exclusivamente ese dato de `currentMember.getRoles()`. El nombre del rol esperado es `STAFF MIEMBROS ROL`. **El propietario ha confirmado expresamente el UUID completo y su correspondencia con `STAFF MIEMBROS ROL`.** El valor coincide con el configurado en código. Esta confirmación satisface la fuente de autoridad del requisito; no equivale a una lectura independiente del tenant ni a una prueba Runtime de asignación efectiva.
- La identidad de token `USER` identifica al usuario Wix, pero no concede autorización por sí sola. `currentMember.getRoles()` debe confirmar STAFF (ID exacto), PROPIETARIO o Admin; fallo de consulta o ausencia de rol permitido deniega acceso. Bookings Staff es atribución opcional, no autorización. USER sin rol `Admin` no obtiene operaciones manager-only.
- `VISITOR`, `APP`, `UNKNOWN`, token inactivo y MEMBER sin el ID/rol de propietario siguen denegados.
- CI offline de la autorización está PASS en el SHA integrado de PR #1646; la confirmación del ID por el propietario está registrada; la lectura independiente del tenant y el acceso Runtime por identidad siguen NOT RUN/BLOCKED.

## Estado de aceptación y release
- PR #1647 integrada en `main`: commit `ce03e3871121941d4b02db92594187a6f4b9cc62`; CI backend y platform guards PASS en el head PR `17bac616664f82f81d8cfe77fd94511ede589557`. PR #1648 integrada en `main`: commit `20333875745d114c23cd7c65ef601d1ea08b060a`; backend y documentación PASS en el head PR `241ed89e1613e2ccfd142ebdb281fc1fa964d7ad`. PR #1655 integrada en `main`: commit `467251c630f9887aa442a3198abd70ecd1a5b494`; backend quality gates y Wix platform guards PASS en el head `136e1e32e1f431a64b920f8b4f3893d7b0f87e51`. PR #1668 integrada en `main`: commit `339e61a9b422064d74da5c0d28b55df3d9bf01c6`; backend quality gates, Wix platform guards y Documentation quality PASS en el head `f075d3696e648d3a1b054b8135de32ca9439eec3` (Layer 1, Layer 2, suite offline completa, P0 tests, SDK checks y ESLint). PR #1669 integrada en `main`: commit `17d2a53f5025de84b95c83cc362797c9944ed2b1`; Backend quality gates y Documentation quality PASS en el head `4fbc7d1ec7eeebad6632d22726b169a368684965`.
- `#htmlTPV.txt` en `main` ya no contiene `contextEstablished`; conserva `applyNativeWixContext(context)`. La prueba contractual impide reintroducir la variable. Esto acredita GitHub/CI, no la versión pegada en Wix ni el handshake Runtime.
- Wix Site Context consultado el 2026-12-24: Editor clásico, Velo activo, sitio en estado Draft. El estado Draft no demuestra si el sitio se publicó alguna vez. La documentación oficial Wix indica que los backend events del Test Site no se ejecutan hasta que la versión de producción se haya publicado al menos una vez ([About Test Sites](https://dev.wix.com/docs/develop-websites-sdk/test-your-site/work-with-test-sites/about-test-sites), [Test Site Considerations](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/testing-monitoring/test-sites/test-site-considerations)). No se verificó esa precondición ni la disponibilidad de `?rc=test-site`; tampoco se ejecutó el workflow manual.
- Release comercial y publicación: **NO-GO**. No se ha acreditado Runtime autenticado de TPV, reservas F1/F2, disponibilidad del Test Site, modo efectivo de Payments TEST, automatizaciones/notificaciones contenidas ni conciliación Graph upload/read-back. CMS propio se considera LIVE compartido; no existe aislamiento por `rc=test-site`.
- Caja y TPV: contratos y CI offline PASS; `CajaActual` está vacía en tenant; bootstrap, apertura 300 EUR, concurrencia, read-back y recuperación en Wix Runtime siguen pendientes.
- Reservas: lectura incremental nativa actualizada a Bookings Reader V2; el ciclo comercial dual F1/F2 continúa pendiente de aceptación Runtime.
- Anotaciones QA: el bridge Velo y las protecciones de evidencias están integrados. No se ha ejecutado escritura E2E ni read-back en Runtime.
- SharePoint: `SHAREPOINT_SYNC_CONFIG.ENABLED=false` y `QA_ANNOTATIONS_SYNC_ENABLED=false`; no se ejecutaron uploads ni se avanzaron cursores. La ruta contractual QA_Annotations no estaba provisionada en el preflight documentado.
- Automatizaciones: no se activaron workflows ni se ejecutaron notificaciones; las automatizaciones preinstaladas protegidas por Wix no se alteraron.
- Evidencias QA: se preservan `QAE2ESimulaciones` (10), `TransaccionesTPV` (8) y `MovimientosCaja` (1) observados en la lectura read-only; no se borraron ni modificaron.
- AEAT/SIF/Veri*Factu: fuera del MVP; producción fiscal y remisiones permanecen bloqueadas. Sin cambios ni comunicaciones fiscales.
- Sin cobros reales, reservas reales, publicaciones, despliegues ni escrituras tenant en estas integraciones.

## Evidencias canónicas
- [Auditoría PR #1641](audits/2026-12-23-pr-1641-documentation-reconciliation.md).
- [Auditoría de protección QA Runtime](audits/2026-12-23-TPV-QA-RUNTIME-PROTECTION.md).
- [Auditoría bridge de anotaciones QA](audits/2026-12-23-tpv-qa-annotation-runtime-bridge.md).
- Este documento es el estado operativo; las auditorías fechadas conservan el alcance histórico y no sustituyen la comprobación dinámica de GitHub/Wix.

## Snapshot histórico anterior
El contenido que sigue se conserva como referencia histórica del estado anterior a las PR #1642 y #1643. No debe utilizarse como baseline, SHA, estado de PR ni evidencia de Runtime vigente.


**Corte verificado:** 2026-12-23 · Europe/Madrid  
**Repositorio:** `nachoortegazgz/marianmadridz` · **Rama:** `main` · **HEAD:** `4b4b6c3013cd3f357fde81d01c8fdfc2e43d165c` (merge PR #1638)  
**Plataforma:** Wix Editor clásico · Velo · JavaScript SDK V2, con excepción limitada para leer roles Wix en backend mediante `wix-members-backend.currentMember.getRoles()`.  
**Sitio:** Marian Madrid · Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e` · https://www.marianmadrid.es

> Release comercial permanece **NO-GO**. También está bloqueada la publicación, la operación comercial, los cobros reales, los escritores fiscales, la sincronización externa y la activación de automatizaciones. Los cambios de código recientes están integrados en GitHub. No se ha demostrado el flujo completo en Wix Runtime ni se ha publicado esta revisión.

## 1. Repositorio y evidencia

| Elemento | Estado comprobado |
|---|---|
| HEAD main | `4b4b6c3013cd3f357fde81d01c8fdfc2e43d165c` |
| PR #1637 | MERGED; integración funcional `2a90e642b62fb6ff51247cd896934d6d24792b7e` |
| PR #1638 | MERGED; integración documental `4b4b6c3013cd3f357fde81d01c8fdfc2e43d165c` |
| PR abiertas en main antes de esta entrega | 0; la consolidación documental de este corte está propuesta en PR #1639 (abierta, sin merge) |
| Issues abiertas | 31 |
| Checks del HEAD actual | Backend quality gates SUCCESS; Markdown local links SUCCESS |
| Checks del head exacto PR #1637 `531838142dcdc788e0b215611c8295ef9b49080e` | Backend quality gates, Wix platform guards y Documentation quality SUCCESS |
| Pruebas del head de PR #1637 | Layer 1: 61 suites / 758 PASS; Layer 2: 45 suites / 397 PASS; suite completa: 189 suites / 1.525 PASS; 0 fallos |
| Despliegue Wix de este SHA | NO ACREDITADO |
| Wix Runtime / E2E autenticado | NOT RUN |

Los checks del SHA actual acreditan solo los workflows que ejecutaron. Los recuentos de Layer 1/2 y suite completa corresponden al head exacto de PR #1637, no a una nueva ejecución local del SHA de merge #1638. GitHub no acredita qué revisión está instalada en Wix.

## 2. Arquitectura y decisiones de negocio vigentes

1. **Autoridad:** Wix Apps gobierna sus entidades nativas; Wix CMS, las entidades y proyecciones propias. GitHub gobierna el código versionado. SharePoint conserva documentos/evidencias derivadas; no es ledger, autoridad transaccional ni canal de escritura de vuelta a Wix.
2. **Reservas duales:** F1 es visible, comercializable y pagada. F2 es auxiliar, no reservable por clientes y se crea desde backend después de F1. Ambas usan el mismo recurso; F2 empieza exactamente en `F1.end + exposiciónDuracion`. F1/F2 son una unidad lógica indivisible. No sustituir por Bookings multi-service ni segundo checkout.
3. **TPV MVP:** efectivo, tarjeta externa, Bizum, pagos mixtos secuenciales, devoluciones en efectivo, movimientos, arqueo X, cierre Z e histórico. Tarjeta/Bizum son confirmaciones externas anotadas por el operador; no son captura PSP ejecutada por Wix.
4. **Caja:** apertura de referencia 300 EUR. `tpvCierres.web.js` es el único responsable del cierre Z. `HistoricoCierresZ` es histórico de solo lectura. Ante discrepancia, el segundo recuento completo prevalece; si persiste, exige motivo.
5. **Acceso TPV:** visibilidad de página con roles nativos Wix `STAFF MIEMBROS ROL` y `ROL MIEMBROS PROPIETARIO`. Los WebMethods usan `Permissions.Anyone` solo como transporte y la autorización de negocio se resuelve en un guard backend central. MEMBER y USER consultan roles Wix server-side; STAFF se identifica por ID exacto y no obtiene operaciones manager-only. No aceptar roles del navegador ni duplicar listas de autorización.
6. **Fiscalidad:** Veri*Factu/SIF queda fuera del MVP operativo. Solo `TEST_EXTERNAL` bajo sus gates. Producción fiscal, firma, writers externos y remisiones AEAT permanecen bloqueados.
7. **Capa externa:** Wix backend → Microsoft Graph v1.0 → SharePoint es el único writer previsto. Power Automate se limita a alertas y conciliación auxiliar. No recrear RawSourceOutbox ni el pipeline RAW retirado.

**Baseline funcional previo a barreras de seguridad verificado:** `b4c6b495c49b4bcf462686b06608d0c91e8d7220` (referencia histórica de funcionalidad, no SHA actual ni evidencia Runtime). La topología confirmada es la misma colección física `MovimientosCaja`. No hay dos colecciones físicas ni una caja unificada. Sandbox/Live no se deben inferir a partir del nombre de la colección: comprobar el data plane real.

## 3. Implementación de código revisada

| Dominio | Implementación localizada en main | Aceptación |
|---|---|---|
| TPV RBAC | `security.js`, `tpvMemberRolesCore.js`; MEMBER compara subject/token con miembro actual y consulta `currentMember.getRoles()`; USER requiere rol Wix permitido; Bookings Staff solo atribuye; manager-only exige PROPIETARIO/Admin | Cambio propuesto en PR #1646; CI offline PASS en SHA `eb4c56a7da37c46f2483690088427097e49df93d`. Runtime por identidad: NOT RUN |
| Anotaciones QA CMS | `qaE2eAnnotations.web.js`, `qaE2eAnnotationsCore.js`, scope CMS durable limitado a `QAE2ESimulaciones` | Código integrado y CI offline PASS. Insert/read-back, lectura y cleanup owner-only Runtime: NOT RUN |
| Pareja F1/F2 | `bookingSaga.js`, `bookingCore.js`, `citasManager.web.js`, journal y reconciliación dual | Reprogramación individual rechazada; operación dual exige exactamente dos bookings y recurso común. CI PASS. Writer V2 create F2/reschedule/cancelación Runtime: NOT RUN |
| Minimización Graph | `exports/sharePointSync.js`: eliminado `rawPayload`; dominios negocio emiten metadatos técnicos + SHA-256 opaco; `qaAnnotations` usa proyección allowlisted | Código y pruebas offline integrados. Ruta/ACL/upload/read-back Runtime: NOT RUN |
| Sync general SharePoint | Motor y cron existen; `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; worker cerrado. Dry-run lee fuentes y verifica Graph GET/hash sin upload, lock ni cursor | Código parcial; activación no autorizada; Runtime NOT RUN |
| TPV / caja | WebMethods, ledger, proyecciones, pagos offline secuenciales, devoluciones efectivo, arqueos y cierre Z presentes | CI offline PASS; venta/pago/read-back/conciliación/cierre E2E Runtime: NOT RUN |
| CMS Draft | Allowlist y scopes server-side durables; hooks mantienen restricciones por colección | Runtime, ciclo Draft/Published y matriz CRUD efectiva: NOT ACCEPTED |
| AEAT / C3 | Separación fiscal conservada; PR #1637 no modificó módulos AEAT ni writer fiscal C3 | Aislado y bloqueado para producción; no certificado fiscalmente |

La revisión de código de este lote se centró en PR #1637, sus productores/consumidores inmediatos y los contratos TPV/Bookings/QA/Graph. No se declara una auditoría exhaustiva de cada archivo del repositorio ni ausencia total de código muerto.

## 4. Wix y CMS — último estado tenant documentado

La última lectura documentada el 2026-12-23 identificó Wix Editor clásico, Velo activo y sitio en contexto Draft. Es evidencia fechada; no se ha repetido desde esta intervención.

- Política Bookings `bac104b4-3723-4217-a2ef-e6a9d3fe500e`: asignación documentada 48/48; F1 online 24/24; F2 oculta y `onlineBooking.enabled=false` 24/24; reprogramación nativa deshabilitada y cancelación 24h conservada. Read-back de configuración PASS; no demuestra ciclo de vida Runtime.
- Snapshot CMS histórico del 2026-12-22 (no vigente): `CajaActual=0`, `ControlOperativo=1`, `MovimientosCaja=1`, `HistoricoCierresZ=0`, `LibroAsientosContablesDetalle=0`, `AeatFiscalLedger=0`, `AeatFiscalOutbox=0`, `QAE2ESimulaciones=8`.
- **Consulta Wix Data API read-only + consistentRead del 2026-12-24:** 45 colecciones; `CajaActual` NATIVE/ADMIN-only con **0 items** (sin `CAJA_PRINCIPAL`); `MovimientosCaja` 1 registro `qa-evidence` sintético de 25 EUR, `projectionStatus=not-projected`, sin enlaces de apertura/arqueo/auditoría; `TransaccionesTPV` 8 registros `qa-evidence`, `status=simulated`, `sourceType=qa`, `requiresReconciliation=false`, EUR y un único `sessionId`; `QAE2ESimulaciones` 10 registros (2 `SYNTHETIC_TEST`, 8 `qa-evidence`); `ControlOperativo` 3 registros, 2 `RATE_LIMIT` de `TPV_READ`, sin lock TPV/FISCAL_LEDGER. No se consultaron campos PII, no se escribió ni borró nada.
- Los registros QA/sintéticos se conservan íntegros. El movimiento `not-projected` no se corrige ni elimina automáticamente. El bootstrap canónico está en código y se ejecuta dentro del flujo backend `abrirSesionCaja` tras autorización/validación; no se ha invocado Runtime, por lo que `CajaActual` continúa vacía y no existe evidencia de apertura de 300 EUR.
- Última lectura Automations V2 documentada: siete automatizaciones PREINSTALLED ACTIVE con cambio de estado bloqueado por Wix. No se han disparado ni neutralizado. Issue #520 abierta.
- No se ha verificado en esta intervención la revisión instalada, permisos efectivos, automatizaciones, ACL Graph ni estado Published.

**Snapshot histórico de aislamiento (2026-12-22):** Site Data Usage mostró entonces 16 colecciones NATIVE, 140 items LIVE / 148 SANDBOX. Este recuento está supersedido por la confirmación del propietario del 2026-12-24: CMS Sandbox eliminado y colecciones propias solo LIVE. Test Site comparte CMS con Published; las colecciones Wix App (Bookings, Orders, Payments y otras) también pueden producir efectos sobre el sitio publicado. No atribuir aislamiento a `rc=test-site`. Las escrituras E2E están BLOCKED: CMS Sandbox fue eliminado y no se debe pedir atestación de ese interruptor. La habilitación futura requiere entorno no productivo aislado o contención demostrada de datos LIVE compartidos, Wix Apps, automatizaciones/notificaciones y Payments TEST, más autorización específica. El contrato de anotaciones usa la colección NATIVE real `QAE2ESimulaciones`; no crear colecciones QA paralelas. El propietario designa la biblioteca SharePoint canónica para anotaciones y su reset controlado antes del despliegue real; ruta, ACL, upload/read-back y estado de esa biblioteca no se revalidaron en este corte.

## 5. Bloqueos de aceptación

| Prioridad | Issue | Trabajo pendiente |
|---|---:|---|
| P0 | #520 | Clasificar y contener efectos de automatizaciones Wix antes de pruebas que puedan dispararlas; no sortear bloqueos Wix |
| P0 | #525 | Probar concurrencia real de escritores `CajaActual`, recuperación y read-back Runtime |
| P0 | #1204 | Demostrar expiración Cart V2 y rechazo de pago tardío antes de cancelar una pareja |
| P0 | #1210 | Demostrar ciclo de vida nativo F2 tras pago único F1; no usar métodos de confirmación prohibidos para checkout eCommerce |
| P0 | #1212 | Obtener entorno no productivo válido para checkout Bookings con pago simulado y aislamiento real |
| P0 | #1403 | Aceptar mantenimiento CMS Draft con scopes/roles y matriz de operaciones por colección en Runtime |
| P1 | #1616 | Ejecutar pruebas Runtime de RBAC TPV tras integrar autorización por roles Wix |
| P1 | #471 / #435 | Demostrar aislamiento efectivo Sandbox/Live de CajaActual, MovimientosCaja y ControlOperativo; no asumir que Preview acredita el data plane |
| P1 | #188 | Validar área privada de cliente y acciones individuales/duales F1/F2 en Wix autenticado |
| P1 | #211 | Ejecutar campaña E2E de Bookings, Payments y agentes externos una vez satisfechas las precondiciones y sin efectos reales |
| P1 | #173 | Verificar carpeta física/ACL Graph y upload/read-back QA; después conciliar y resetear biblioteca QA |
| P1 | #523 / #522 | Reconciliar CitasF2 y flags de pago con Bookings V2 mediante lectura y eventos trazables |
| P0 futuro | #209 / #415 / #441 | Trabajo fiscal separado, fuera del MVP; producción y remisiones bloqueadas |

Los issues pueden conservar diagnósticos históricos ya corregidos. Prevalecen el código de `4b4b6c3013cd3f357fde81d01c8fdfc2e43d165c`, esta matriz y la evidencia más reciente. Issue abierta no significa que su descripción inicial siga describiendo el código actual.

## 6. Plan único de implementación y aceptación

1. **Precondiciones Runtime:** revalidar contexto Wix, identidad, roles y automatizaciones. No disparar eventos con posibles efectos externos sin contención soportada.
2. **TPV RBAC:** probar MEMBER STAFF, MEMBER PROPIETARIO, MEMBER sin rol, USER colaborador, USER Admin y anónimo. Verificar operaciones normales y manager-only.
3. **Anotaciones QA CMS:** Sandbox CMS fue eliminado; `rc=test-site` comparte CMS LIVE y no aísla escrituras. No ejecutar escrituras CMS desde Test Site por asumir aislamiento. Mantenerlas bloqueadas hasta disponer de entorno no productivo realmente aislado o contención demostrada de datos LIVE compartidos, Wix Apps, automatizaciones/notificaciones y Payments, más autorización específica. Cuando esos gates existan, usar `testRunId` UUID y marcador QA explícito en la colección NATIVE real `QAE2ESimulaciones`; no escribir Wix App collections desde una prueba de CMS. Conservar evidencias y verificar read-back/conciliación; no tocar ledgers ni filas heredadas.
4. **Entorno Bookings:** obtener y documentar un entorno no productivo que admita checkout Bookings sin fondos reales ni efectos sobre clientes. Test Purchase Flow de Stores no sustituye Bookings.
5. **F1/F2:** comprobar creación nativa, mismo recurso, GAP exacto, pago único F1, estado nativo F2, disponibilidad, reprogramación dual, cancelación emparejada, expiración y pago tardío. Ante ambigüedad, mantener pareja bloqueada y reconciliar; no rollback especulativo.
6. **TPV/caja:** venta, pagos mixtos secuenciales, devolución efectivo, ledger, apertura referencia 300 EUR, arqueo X, segundo recuento, cierre Z único, histórico read-only, concurrencia, idempotencia y read-back. Sin cargos reales.
7. **Graph QA:** usar la biblioteca SharePoint canónica (sin biblioteca QA paralela); preflight de ruta/ACL, upload de una anotación sintética allowlisted, read-back/checksum y conciliación. Mantener `QA_ANNOTATIONS_SYNC_ENABLED=false` hasta superar preflight y recibir autorización expresa. Identificar exactamente los testRunId que se resetearán antes del despliegue real. Sync general y cron siguen deshabilitados.
8. **CMS e históricos:** verificar scopes Draft en Runtime y clasificar filas heredadas sin inferir por fecha. Cualquier reset requiere identificación exacta, read-back y procedimiento aprobado.
9. **Fiscalidad:** mantener Veri*Factu, SIF productivo, C3 fiscal, certificados y remisiones AEAT fuera de este MVP.
10. **Documentación:** actualizar esta fuente única con SHA, entorno, identidad, pruebas, persistencia/read-back y bloqueadores. Actualizar contratos solo si cambia el contrato; no duplicar el estado.

## 7. Criterio de salida

No declarar GO ni publicar hasta demostrar los gates aplicables de seguridad, TPV, reservas, datos, automatizaciones, Graph, fiscalidad, operación y aceptación del propietario. CI verde, configuración tenant leída o código implementado no sustituyen E2E con persistencia y conciliación.

## 8. Documentos rectores

- [Canon](PROJECT-CANON.md) · [Directrices](PROJECT-DIRECTIVES.md) · [Contrato operativo](AI-OPERATING-CONTRACT.md)
- [Contrato TPV](TPV-UNIFIED-FLOW.md) · [Aceptación por dominio](AI-DOMAIN-ACCEPTANCE.md) · [Trazabilidad](REQUIREMENT-TRACEABILITY.md)
- [Arquitectura Wix→M365](architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md) · [Contrato QA CMS](architecture/QA-E2E-CMS-COLLECTION-CONTRACT.md)
- [Runbook Runtime](../tests/runtime/RUNTIME-TEST-PLAN.md) · [Matriz QA](../tests/runtime/QA-EXECUTION-MATRIX.md)


## 9. Corte anterior — 2026-12-24 (supersedido por el corte GitHub 06:12)

- **Baseline GitHub verificada:** `main@721815978c87aae72091c791b6948f70ab62233e`. En ese SHA, GitHub Actions `Backend offline quality gates — push — main` y `Wix platform guards` figuran `completed/success`. Esto acredita CI de ese commit, no Runtime Wix ni sincronización del Editor.
- **PR #1674:** en este corte anterior se describió abierta; GitHub confirma ahora que está MERGED. Su HEAD `513b19526b1bd34adceffd835601e12917edbb43` obtuvo Documentation quality SUCCESS en run `51493107642`. El estado vigente se recoge arriba.
- **P0 CajaActual — código en main:** `obtenerEstadoCaja/CASHIER_STATE` es read-only y no crea el singleton. `SESSION_OPEN` ejecuta primero reconciliación estructural y, solo ante `TPV_CASH_REGISTER_NOT_PRESEEDED`, llama a `initializeTpvCaja(traceId)`; el inicializador usa lock de proyección, inserción del singleton canónico y read-back fuerte antes de informar éxito. Contrato documentado en `docs/TPV-UNIFIED-FLOW.md`. No se debe añadir un bootstrap silencioso a la lectura ni insertar directamente en CMS.
- **P0 CajaActual — tenant:** la última consulta Wix read-only documentada el 2026-12-24 encontró `CajaActual=0`, un registro sintético de 25 EUR en `MovimientosCaja` con `projectionStatus=not-projected` y ocho transacciones simuladas en `TransaccionesTPV`. No se han vuelto a leer los datos en este corte; se conserva como evidencia fechada, no como lectura nueva. No se modificaron ni borraron registros.
- **Aceptación pendiente:** ejecutar el flujo backend autorizado `SESSION_OPEN` con identidad STAFF válida, apertura de referencia de 300 EUR, segundo read-back de `CajaActual`, movimiento y auditoría correlacionados; probar replay e intentos concurrentes y conciliar el movimiento heredado sin proyectarlo automáticamente. No ejecutar en el Test Site compartido sin gates de efectos externos y autorización específica de escritura. Sin esa prueba, CajaActual continúa BLOCKED/NOT RUN en Runtime.
- **Límite del lote:** no se publicó Wix, no se cambió tenant/configuración, permisos, pagos, automatizaciones, notificaciones, colecciones ni datos productivos; no se invocó `SESSION_OPEN`.
