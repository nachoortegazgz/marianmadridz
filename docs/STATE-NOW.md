# Estado vigente del proyecto — corte 2026-12-25, tras merge #1807

> Este documento sustituye los snapshots acumulados anteriores. Es una fotografía verificable del repositorio y de las evidencias disponibles en el corte indicado. Antes de ejecutar cualquier tarea, revalidar HEAD, PR, checks, issues y sistemas externos. No interpretar snapshots de tenant como lecturas actuales.


## Revalidación operativa — 2026-12-25, después del merge #1818

Esta sección supersede estados dinámicos anteriores de publicación Wix, PR abiertas y CI.

### Plataforma y rama principal
- `main` tras integrar #1818: `2cfe8bd599190761ea5cbe1b8e6e89f2719bad89`.
- Wix `GetSiteContext` para Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`: **Draft**, Wix Editor clásico, Velo habilitado; actualización indicada por Wix: 2026-12-25 09:32. No se publicó el sitio.
- Los runs `51777302601` y `51777621679` fallaron en el workflow Bookings simple/dual porque navegaban al dominio público `?rc=test-site` mientras Wix estaba Draft. `rc=test-site` es marcador de ruta, no aislamiento CMS.
- Tras integrar #1818, el push de `main` produjo solo los workflows de backend, documentación y guardas de plataforma (`51778933789`, `51778933750`, `51778933753`); no se disparó el workflow Bookings público. Esto verifica la retirada del trigger `push: main`; no demuestra el resultado de un dispatch manual.

### Pull requests y CI
- [#1815](https://github.com/nachoortegazgz/marianmadridz/pull/1815): **MERGED** como `ab9c0bf4cbb125b5e1743b1b5703c635dff577d0`. Poda exclusiva del helper interno `isMarianResource` sin consumidores; CI del SHA de rama: Backend `51776108650`, Documentation `51776108649`, Wix platform guards `51776108684`, los tres SUCCESS.
- [#1816](https://github.com/nachoortegazgz/marianmadridz/pull/1816): **MERGED** como `41d7e3ec95c572fce0b44446af99a1a07113936a`. Documentación de estado y corrección de evidencia CI; Backend `51777450578` y Documentation `51777450610`, SUCCESS.
- [#1818](https://github.com/nachoortegazgz/marianmadridz/pull/1818): **MERGED** como `2cfe8bd599190761ea5cbe1b8e6e89f2719bad89`. Draft-aware para smoke público, Bookings simple/dual y workflows legacy autenticados; batería Preview conserva TPV Editor external_preview y omite Bookings público en Draft. CI del SHA exacto de PR `f1f92cc99657e9a67ffce52c031891e266124f70`: Backend `51778742099`, Wix platform guards `51778742105` y Documentation quality `51778742089`, los tres SUCCESS.
- [#1813](https://github.com/nachoortegazgz/marianmadridz/pull/1813), [#1814](https://github.com/nachoortegazgz/marianmadridz/pull/1814) y [#1817](https://github.com/nachoortegazgz/marianmadridz/pull/1817): CLOSED / SUPERSEDED; contenido trasladado a las PR de sustitución.
- [#1810](https://github.com/nachoortegazgz/marianmadridz/pull/1810) y [#1782](https://github.com/nachoortegazgz/marianmadridz/pull/1782): abiertas en Draft; mantienen sus gates independientes de privacidad, trazabilidad y Runtime.

### Estado de los workflows con Wix Draft
- `wix-published-site-runtime.yml`: manual-only; `expected_site_state=draft` por defecto. En Draft no instala navegador ni hace crawling; registra `SKIPPED_SITE_DRAFT`.
- `wix-booking-preview-readonly-runtime.yml`: eliminado trigger `push: main`; manual-only, `expected_site_state=draft` por defecto. En Draft no instala navegador ni navega al dominio público.
- `wix-booking-preview-authenticated-readonly-runtime.yml` y `wix-preview-sandbox-tpv.yml`: los destinos legacy `?rc=test-site` omiten secret materialization y browser en Draft.
- `wix-preview-readonly-battery.yml`: con `expected_site_state=draft`, mantiene el job TPV autenticado/read-only contra Wix Editor `external_preview`; omite el job Bookings público. La batería no se ha despachado desde esta sesión.
- `SKIPPED_SITE_DRAFT` es una omisión intencional, nunca un PASS de Runtime. `rc=test-site` no aísla CMS LIVE.

### TPV y límites de ejecución
- **TPV RELEASE: NO-GO.** No se ejecutaron SESSION_OPEN, ventas/cobros, devoluciones, movimientos, arqueo X, cierre Z, escrituras CMS, pruebas autenticadas de roles, Graph upload, notificaciones, automatizaciones, jobs ni AEAT.
- No se ha ejecutado Wix Editor Preview ni E2E autenticado. La batería externa está preparada para TPV read-only, pero requiere dispatch manual desde GitHub Actions y secreto QA válido.
- No se ha habilitado hardware. No se ha publicado Wix. Writers fiscales y comunicaciones AEAT permanecen desactivados.

## Revalidación actual — 2026-12-25, tras merge #1812

Esta sección supersede cualquier estado dinámico anterior de SHA, checks, PR abiertas, publicación Wix, Runtime y TPV. Los snapshots previos se conservan como histórico.

### GitHub / CI
- Repositorio: `nachoortegazgz/marianmadridz`; `main@146c2bd13e580a1ae132d09f69c5bbeb434a3a13` (merge de PR #1812: accesibilidad de diálogo TPV).
- PR #1812 está integrada. La corrección incorpora nombre/descripción accesibles, foco inicial, confinamiento Tab/Shift+Tab, Escape y restauración del foco; el Escape queda bloqueado mientras la confirmación está ocupada.
- Checks del SHA exacto de main: Backend offline quality gates **SUCCESS**, run [51762182592](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51762182592): **187 suites / 1.560 tests PASS / 0 FAIL**, Layer 1, Layer 2, contratos Wix SDK TPV y ESLint SUCCESS. Wix platform guards **SUCCESS**, run [51762182590](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51762182590).
- Wix Published Site Test-Site Route — read-only **FAILURE**, run [51762182600](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51762182600). QA-010 falla `SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND`: HTTP 200, hosts HTML `#html1/#html2/#htmlWidgetCustomService=0`, `iframeElementCount=0`; no se intentó reservar ni hubo escrituras. QA-011 dual **NOT REACHED**. Este fallo corresponde a Bookings, no constituye una prueba de TPV.
- PR abiertas observadas: [#1810](https://github.com/nachoortegazgz/marianmadridz/pull/1810) (SharePoint, Draft) y [#1782](https://github.com/nachoortegazgz/marianmadridz/pull/1782) (execution traces, Draft). #1782 está divergida respecto a main (53 commits ahead / 6 behind en la comparación observada); no integrar sin reconciliar base, diff y CI del SHA final.
- No se ha modificado la protección de `main`, secretos, permisos ni configuración del sitio en este lote.

### Wix / Runtime
- Lectura directa más reciente de GetSiteContext del Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`: **Draft**, Wix Editor clásico, Velo habilitado. Esta lectura prevalece sobre snapshots anteriores que indicaban Published; no se ha intentado publicar.
- El propietario informa el 2026-12-25 que ha actualizado manualmente el código del componente TPV en Wix Editor. Se registra como cambio manual comunicado, no como read-back verificado: no se dispone del HTML efectivo guardado, hash/versionado del componente ni evidencia de Preview que lo vincule a `#htmlTPV.txt` en `main@146c2bd13e580a1ae132d09f69c5bbeb434a3a13`. La lectura GetSiteContext de esta sesión devuelve **Draft**, Editor clásico y Velo activo. No se ha ejecutado un test E2E TPV autenticado en Runtime en este lote.
- CMS propio es LIVE compartido; `?rc=test-site` no aísla escrituras de CMS ni efectos de Wix Apps. El propietario autorizó el 2026-12-25 una ventana QA controlada con datos sintéticos, cliente de prueba seguro y pagos simulados, al confirmar que el sitio no tiene actividad comercial real. La autorización no habilita cobros reales, notificaciones, automatizaciones, AEAT ni escritores externos.

### TPV — lectura tenant LIVE del 2026-12-25
Consultas Wix Data API REST, `consistentRead=true`, solo lectura:
- `CajaActual`: **0 registros**. No existe aún el singleton canónico de caja.
- `MovimientosCaja`: **1 registro** inequívocamente QA/sintético (`recordNature=qa-evidence`, `environment=synthetic`, `recordSource=qa`, `projectionStatus=not-projected`, `estadoEnvioAEAT=aislado-no-enviado`). No es un movimiento comercial y no se ha proyectado.
- `TransaccionesTPV`: **8 registros**, todos `status=simulated`, `sourceType=qa`, `recordNature=qa-evidence`, asociados al mismo `testRunId/sessionId=TPV-1797976047595`. No equivalen a ventas confirmadas.
- `HistoricoCierresZ`: **0 registros**.
- `ControlOperativo`: **63 registros** leídos de forma paginada; no se encontraron controles/locks `TPV_SESSION_LOCK`, `TPV_REFUND_LOCK` o `TPV_PHYSICAL_LEDGER_LOCK`.
- El código vigente mantiene `initializeTpvCaja()` como bootstrap de singleton cerrado y a cero; no representa ni registra efectivo. `abrirSesionCaja` requiere declaración explícita de fondo inicial. La UI pre-rellena **300,00 EUR editable** solo para `INITIAL_DECLARATION` (PR #1721 integrada); el fondo no se escribe hasta una apertura explícita autorizada.
- El lock fiscal compartido, fencing/TTL y read-back de CajaActual están implementados en código y cubiertos offline. La concurrencia real, read-back y recuperación Wix Runtime siguen pendientes (issue [#525](https://github.com/nachoortegazgz/marianmadridz/issues/525)).
- La autorización MEMBER/USER server-side está en main y sus 10 pruebas offline pasan en el CI exacto. `docs/PROJECT-CANON.md` registra que el propietario confirmó el UUID STAFF `a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc` el 2026-12-24 y que `STAFF MIEMBROS ROL` es título descriptivo; el backend autoriza STAFF por ID, no por título. Sigue pendiente la lectura independiente de la asignación efectiva en tenant y la prueba Runtime de MEMBER STAFF, MEMBER PROPIETARIO, MEMBER sin rol, USER colaborador y visitante; no cambiar el guard por una comparación de títulos (issue [#1616](https://github.com/nachoortegazgz/marianmadridz/issues/1616)).
- El estado del tenant no permite aceptar apertura, venta, movimiento, devolución ni cierre Z: no hay singleton ni histórico Z. No inicializar CajaActual manualmente ni invocar SESSION_OPEN en LIVE compartido.
- Relectura Wix CMS LIVE tras la autorización (25-12-2026): CajaActual 0; MovimientosCaja 1 evidencia QA sintética no proyectada; TransaccionesTPV 8 evidencias `simulated` del mismo testRun; HistoricoCierresZ 0; ControlOperativo 63. La lectura no detecta locks TPV activos. No se hicieron escrituras.
- La herramienta Wix disponible permite consultar CMS REST, pero no invocar desde esta sesión los WebMethods Velo de TPV con una identidad Wix autenticada. No se ejecutaron SESSION_OPEN, SALE_REGISTER/SALE_COLLECT_PAYMENT, REFUND, CASH_MOVEMENT, TICKET_X ni TICKET_Z; no sustituirlos por escrituras directas a CMS, que eludirían guards, locks, idempotencia y read-back.
- Brechas de alcance: la UI permite pagos parciales secuenciales (un parcial por operación), no varios medios en un único envío; devoluciones TPV solo para ventas originalmente pagadas con un único pago EFECTIVO; `TPV_RUNTIME_POLICY.HARDWARE_ENABLED=false` y no hay integración de cajón/periférico validada. El widget muestra `authenticatedOperatorId` y nombre cuando el backend los resuelve, pero falta verificación Runtime de login/roles. Accesibilidad modal de #1812 está cubierta por CI offline, no por una prueba de lector/teclado sobre el widget montado en Wix.

### Decisión de release y siguiente lote
- **RELEASE TPV: NO-GO.** No habilitar cobros/capturas reales, notificaciones, automatizaciones, jobs, writers fiscales/contables ni remisiones AEAT.
- P0: obtener aislamiento de escritura demostrado o ventana QA controlada; validar identidades STAFF/PROPIETARIO/no autorizado en Wix Runtime; ejecutar apertura con fondo declarado y read-back; validar ventas y pagos secuenciales; devoluciones en efectivo; movimientos; Ticket X; segundo recuento y Cierre Z; histórico de solo lectura y conciliación.
- Probar concurrencia, idempotencia, timeout incierto, lock expirado, liberación y recuperación mediante los WebMethods canónicos, nunca escribiendo directamente en CMS.
- Mantener `HistoricoCierresZ` como histórico de solo lectura y `tpvCierres.web.js` como único responsable del cierre Z.
- La corrección de accesibilidad #1812 está integrada y CI verde, pero requiere comprobación de teclado/lector de pantalla en el widget servido por Wix.
- No cerrar #525 ni declarar TPV desplegable hasta obtener evidencia Runtime sobre el SHA efectivamente sincronizado, persistencia, lectura posterior, concurrencia y conciliación.

## 1. Baseline GitHub y CI

- Repositorio: `nachoortegazgz/marianmadridz`; rama principal: `main`.
- HEAD de main observado: `b896228ab3098c4e6dafb923d7604d5db16effa8` (merge #1808; incorpora el snapshot reconciliado tras #1805 y #1807).
- HEAD funcional de referencia previo: `7d4ae228673f39851751e24cbdb775de96be02fb`. Los merges #1805/#1807 son documentales; no prueban cambios funcionales Wix.
- CI de referencia de `main@818630040240493dc2ce79f8a86f248d501a35ed` (head anterior al merge documental #1808):
  - Backend offline quality gates: **SUCCESS**, run [51757420049](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51757420049); Layer 1, Layer 2, suite offline completa, P0, SDK y ESLint SUCCESS.
  - Documentation quality: **SUCCESS**, run [51757420015](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51757420015).
  - Wix Published Site Test-Site Route — read-only availability: **FAILURE**, run [51757419968](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51757419968). QA-010 falla con `SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND`: HTTP 200, hosts `#html1/#html2/#htmlWidgetCustomService` = 0 e `iframeElementCount=0`; QA-011 dual NOT REACHED. No se intentó reservar ni se invocaron escrituras de negocio.
- Los gates offline/documentales están verdes; la validación Runtime read-only más reciente sigue pendiente. El fallo anterior del run [51737859029](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51737859029) queda supersedido como evidencia más reciente por el run 51757419968; ambos reproducen el mismo código de error.
- GitHub API indicó `protected=false` para `main` en la revalidación de las 08:20 CET. Riesgo de gobierno; issue [#210](https://github.com/nachoortegazgz/marianmadridz/issues/210) sigue abierta. No se modificó protección de rama.


## Baselines históricos y topología de datos — no confundir con estado actual

**Baseline funcional previo a barreras de seguridad verificado:** `b4c6b495c49b4bcf462686b06608d0c91e8d7220` (referencia histórica de funcionalidad, no SHA actual ni evidencia Runtime). La topología confirmada es la misma colección física `MovimientosCaja`. No hay dos colecciones físicas ni una caja unificada. Sandbox/Live no se deben inferir a partir del nombre de la colección: comprobar el data plane real.

Release comercial permanece **NO-GO**. La publicación del sitio no implica aceptación comercial ni autorización para cobros reales, escritores fiscales, sincronización externa o automatizaciones.

## 2. Estado Wix publicado y Runtime

- Wix Site ID: `188bed94-177c-4bc9-a9f0-35080d874f3e`.
- Lectura Wix registrada en [REALITY.md](../REALITY.md): sitio **Published**, Editor clásico, Velo activo; URL primaria [marianmadrid.es](https://www.marianmadrid.es/), 9 páginas estáticas y 2 dinámicas publicadas.
- La publicación del sitio está verificada; la sincronización del SHA Git con el código cargado en Wix Editor **NO está verificada**.
- Último run read-only de main: [51757419968](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51757419968). La ruta simple responde HTTP 200, pero QA-010 falla con `SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND`: hosts `#html1`, `#html2`, `#htmlWidgetCustomService` = 0; `iframeElementCount=0`; selectores internos del calendario = 0. QA-011 dual **NOT REACHED**. No hubo intento de reserva, requests de creación ni escrituras de negocio.
- Causa raíz exacta **no aislada**. No cambiar selectores para forzar PASS. La investigación debe comparar el host `#html1`, el contenido de `#html1.txt`, la configuración del Editor y el componente efectivamente servido/publicado.
- El workflow read-only no acredita por sí mismo el estado de workflows escritores ni la contención de efectos externos. No ejecutar workflows de escritura como alternativa.

## 3. Entorno y seguridad de pruebas

- Destino solicitado para comprobaciones: `https://www.marianmadrid.es/?rc=test-site`.
- CMS propio: solo LIVE; las colecciones se comparten con Published. `rc=test-site` **no es sandbox de escritura**.
- El propietario declaró Payments en TEST/simulado; no equivale a una verificación independiente del proveedor ni autoriza capturas/cobros reales.
- No hacer escrituras CMS, reservas, pagos, notificaciones, automatizaciones, jobs, writers externos, uploads Graph ni remisiones AEAT sin entorno aislado/contención demostrada, gates, autorización específica, trazabilidad, read-back y conciliación.
- No se ha realizado una nueva lectura autenticada de Wix CMS, Bookings, Members, Payments, Render o SharePoint en este corte. Los valores citados a continuación son snapshots fechados, no estado actual.

## 4. Reservas F1/F2

- Contrato de negocio: F1 es visible, comercializable y pagada por el flujo aprobado; F2 es auxiliar, no reservable por clientes, creada por backend tras F1, mismo recurso e inicio `F1.end + exposiciónDuracion`. No sustituir por Bookings multi-service.
- La página Calendario de reservas 2 referencia `#html1`; el repositorio contiene `#html1.txt` con los selectores esperados. La configuración/montaje real en Wix Editor no está acreditada.
- Disponibilidad simple/dual Runtime no aceptada. No se ha demostrado ciclo F1/F2, cancelación, reprogramación ni read-back en entorno aislado.
- Issues relacionadas: [#1792](https://github.com/nachoortegazgz/marianmadridz/issues/1792), [#523](https://github.com/nachoortegazgz/marianmadridz/issues/523), [#1204](https://github.com/nachoortegazgz/marianmadridz/issues/1204), [#1210](https://github.com/nachoortegazgz/marianmadridz/issues/1210), [#1212](https://github.com/nachoortegazgz/marianmadridz/issues/1212).

## 5. TPV, caja y conciliación

- MVP requerido: efectivo, tarjeta externa, Bizum, pagos mixtos secuenciales, devoluciones en efectivo, movimientos, arqueo X, cierre Z e histórico. Fondo de referencia de apertura: **300 EUR**.
- Roles: `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`; autorización en backend mediante el guard canónico. No añadir guards paralelos ni confiar en la visibilidad de página.
- Los WebMethods TPV usan `Permissions.Anyone` como transporte y guards backend para STAFF/manager; no describirlo como gating nativo SiteMember. La prueba Runtime Member/no-Member y la validación efectiva de roles siguen pendientes.
- `tpvCierres.web.js` es el único responsable de cierre Z; `HistoricoCierresZ` es histórico de solo lectura. En discrepancia de arqueo prevalece el segundo recuento. Movimientos contabilizados y cierres finalizados son append-only.
- Snapshot Wix read-only de 2026-12-24 (no reconsultado): `CajaActual=0`; `MovimientosCaja=1` (25 EUR sintético, `not-projected`); `TransaccionesTPV=8` simuladas; `HistoricoCierresZ=0`.
- Existen anomalías históricas pendientes de clasificación individual: 19 reservas nativas CANCELED/PAID sin proyección CitasF2; pedido POS #10018 por 204,50 EUR, PAID/APPROVED, Cash, sin fila correspondiente en TransaccionesTPV. No borrar, migrar, reembolsar, reproyectar ni crear asientos por heurística.
- Snapshot de webhooks: 2 claims `FAILED_RETRYABLE` (`BOOKING_CREATED` y `BOOKING_CANCELED`), attempts=1/version=2. No replayar sin logs correlacionados y análisis de efectos parciales.
- Issues relevantes: [#525](https://github.com/nachoortegazgz/marianmadridz/issues/525), [#416](https://github.com/nachoortegazgz/marianmadridz/issues/416), [#1616](https://github.com/nachoortegazgz/marianmadridz/issues/1616), [#290](https://github.com/nachoortegazgz/marianmadridz/issues/290), [#972](https://github.com/nachoortegazgz/marianmadridz/issues/972).

## 6. Trazabilidad QA / CMS

- En `main`, la transición a `TrazabilidadEjecuciones` sigue sin integrarse; está propuesta en PR #1782.
- Snapshot tenant anterior: `QAE2ESimulaciones` devolvió 404; `TrazabilidadEjecuciones` devolvió 11 registros (8 `LEGACY_UNVERIFIED`, 3 `SYNTHETIC_TEST`). No es lectura actual y no autoriza mutaciones.
- PR [#1782](https://github.com/nachoortegazgz/marianmadridz/pull/1782) permanece OPEN / DRAFT; head `09d40af35c5a0895132abf87e8ffed1c97c6b0e6`, 26 archivos (629 adiciones / 544 eliminaciones originales, más correcciones de validación). Modifica TPV UI/runner, DAL/policies, SharePoint y trazabilidad. Wix platform guards y Backend offline quality gates SUCCESS en runs [51759311140](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51759311140) y [51759311154](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51759311154); no existe evidencia Runtime del WebMethod ni read-back real. No integrar hasta revisar compatibilidad completa y completar prueba Runtime autorizada sin escrituras de negocio ni efectos externos.

## 7. Fiscalidad y Microsoft 365

- Veri*Factu/producción fiscal fuera del MVP. Mantener `TEST_EXTERNAL`; comunicaciones externas y escrituras fiscales deshabilitadas; producción no aprobada.
- Issue [#1792](https://github.com/nachoortegazgz/marianmadridz/issues/1792) mantiene decisiones pendientes: procedencia/naturaleza de factura original F2, motivo legal R1–R5, modalidad S/I y conciliación acumulada de devoluciones. No cambiar XSD, QR ni código oficial AEAT.
- SharePoint/Graph: sincronización deshabilitada; ACL, upload y read-back Graph no ejecutados en este corte. Wix/Graph es writer operativo aprobado por contrato; Power Automate se limita a alertas/conciliación. No activar writers/jobs.
- Issues relevantes: [#173](https://github.com/nachoortegazgz/marianmadridz/issues/173), [#223](https://github.com/nachoortegazgz/marianmadridz/issues/223), [#415](https://github.com/nachoortegazgz/marianmadridz/issues/415), [#441](https://github.com/nachoortegazgz/marianmadridz/issues/441).

## 8. Pull requests y merges verificados

| PR | Estado observado | Evidencia y decisión |
|---|---|---|
| [#1805](https://github.com/nachoortegazgz/marianmadridz/pull/1805) | MERGED | Consolidación documental; integrada antes de #1807. |
| [#1807](https://github.com/nachoortegazgz/marianmadridz/pull/1807) | MERGED | Guía de prompting; merge commit `818630040240493dc2ce79f8a86f248d501a35ed`. |
| [#1808](https://github.com/nachoortegazgz/marianmadridz/pull/1808) | MERGED | Reconciliación de `STATE-NOW.md`; merge commit `b896228ab3098c4e6dafb923d7604d5db16effa8`. |
| [#1809](https://github.com/nachoortegazgz/marianmadridz/pull/1809) | OPEN en este corte | Actualización del snapshot tras #1808 y revisión de #1782; este documento registra su contenido. |
| [#1799](https://github.com/nachoortegazgz/marianmadridz/pull/1799) | CLOSED / SUPERSEDED | Protocolo autocorrector incorporado en #1805. |
| [#1806](https://github.com/nachoortegazgz/marianmadridz/pull/1806) | CLOSED / SUPERSEDED | Contenido recreado y fusionado en #1807. |
| [#1782](https://github.com/nachoortegazgz/marianmadridz/pull/1782) | OPEN / DRAFT | PR funcional pendiente. Requiere validación Runtime/read-back; no fusionar todavía. |

La autorización de revisión y fusión se aplicó a las PR documentales con checks completos. No se ha desplegado Wix ni se han ejecutado escrituras de negocio o efectos externos.

## 9. Backlog prioritario derivado de evidencia

1. **P0 — Bookings:** inspeccionar Wix Editor y componente HTML `#html1`; comparar artefacto versionado/servido; corregir causa raíz y repetir el runner read-only simple/dual. No enviar reservas.
2. **P0 — Integridad financiera:** clasificar cada reserva CANCELED/PAID, pedido POS #10018 y claims fallidos con fuentes autoritativas; preservar datos y no ejecutar compensaciones/replays.
3. **P0 — Caja y autorización:** resolver serialización/CAS de CajaActual y probar guards por identidad en entorno aislado; no inicializar ni escribir LIVE durante esta fase.
4. **P0 — Fiscal:** cerrar decisiones y pruebas de issue #1792 manteniendo los writers y comunicaciones desactivados.
5. **P1 — Entorno de prueba:** conseguir entorno Wix realmente no productivo y contención de automatizaciones/notificaciones antes de cualquier E2E con escrituras.
6. **P1 — Trazabilidad:** completar revisión de PR #1782, resolver compatibilidad de consumidores y demostrar WebMethod/read-back en Runtime autorizado antes de retirar Draft o integrar.
7. **P1 — M365:** validar ACL, ruta y read-back Graph con aprobación específica; mantener sync OFF.
8. **P1 — Gobierno GitHub:** resolver issue #210 y establecer protección/checks obligatorios de main mediante autorización del propietario.

## 10. Criterio de release

**RELEASE: NO-GO.** El sitio está publicado y los gates offline/documentales pasan, pero el runtime read-only de reservas falla y no hay aceptación E2E de reservas, TPV/caja, conciliación financiera, roles Runtime, AEAT producción ni SharePoint Graph. No confundir publicación técnica con aceptación del producto.

## 11. Regla de actualización

Actualizar este documento solo tras revalidar fuente y SHA. Registrar para cada afirmación: sistema propietario, fecha/hora, referencia exacta, entorno y nivel de evidencia. Mover snapshots antiguos a histórico o conservarlos en Git; nunca apilar addenda contradictorios. Las lecturas antiguas de tenant deben conservar su fecha y no presentarse como estado actual.
