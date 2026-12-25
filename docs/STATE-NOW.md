# Estado vigente del proyecto — corte 2026-12-25, tras merge #1807

> Este documento sustituye los snapshots acumulados anteriores. Es una fotografía verificable del repositorio y de las evidencias disponibles en el corte indicado. Antes de ejecutar cualquier tarea, revalidar HEAD, PR, checks, issues y sistemas externos. No interpretar snapshots de tenant como lecturas actuales.

 
## Revalidación actual — 2026-12-25 10:15 Europe/Madrid

Esta sección supersede cualquier estado dinámico anterior de SHA, checks, PR abiertas, publicación Wix y Runtime.

### GitHub / CI
- Repositorio: `nachoortegazgz/marianmadridz`; `main@6bf05aad5027080c5f0721fc7983c6ef6c889646` (commit `docs(state): record latest main and trace review evidence`).
- `main` continúa sin protección: GitHub API devolvió `protected=false`, sin required status checks. Issue [#210](https://github.com/nachoortegazgz/marianmadridz/issues/210) sigue abierta. No se modificó protección.
- Checks del SHA exacto de main: Backend offline quality gates **SUCCESS**, run [51759715297](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51759715297); Documentation quality **SUCCESS**, run [51759715236](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51759715236).
- Wix Published Site Test-Site Route — read-only **FAILURE**, run [51759715256](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51759715256). QA-010 falla `SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND`: HTTP 200, `#html1/#html2/#htmlWidgetCustomService=0`, `iframeElementCount=0`, un único frame principal y selectores internos del widget a cero. No se intentó reservar, no hubo requests de creación ni escrituras de negocio. QA-011 dual **NOT REACHED**.
- Única PR abierta observada en el listado actual: [#1810](https://github.com/nachoortegazgz/marianmadridz/pull/1810), Draft, head `e9b45e4869deddfdac5badca0a18bdc66f9a5641`. Backend quality gates **FAILURE**, run [51761235512](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51761235512): 20/21 pruebas pasan; falla `sharePointSync.test.mjs` porque el test espera `mm-sp-sync/v3` y el builder produce `mm-sp-sync/v4`. `platform-guards` **SUCCESS**, run [51761235381](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51761235381). La corrección del test no desbloquea el hallazgo de privacidad/mapping.
- Revisión estática de #1810 detecta un bloqueo de privacidad/contrato previo a merge: el allowlist exporta campos personales/laborales y fiscales (entre otros `staffName`, `employeeNumber`, `memberId`, `deviceIpAddress`, `NIFDestinatario`, `recipientLegalName`, `recipientAddress`, `createdByUserId`) y sus tests afirman que NIF, nombre y domicilio se incluyen en el payload. Esto contradice la arquitectura rectora que prohíbe exportar perfiles completos/PII sin minimización y mapping/finalidad aprobados. No fusionar ni activar sincronización hasta aprobar campo a campo finalidad, base jurídica, retención, ACL y minimización. `SHAREPOINT_SYNC_CONFIG.ENABLED` sigue cerrado; no se ejecutó Graph upload ni read-back.
 
### Wix / Runtime
- Lectura actual de GetSiteContext para Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`: **Published**, Wix Editor clásico, Velo habilitado, dominio `https://www.marianmadrid.es/`. Esto supersede referencias históricas que indicaban Draft.
- La publicación del sitio no acredita que el código del repositorio esté sincronizado con Wix Editor ni que el componente HTML esté montado en la página publicada.
- El fallo read-only de QA-010 confirma que la ruta pública inspeccionada no contiene los hosts/iframes esperados. La causa raíz de montaje/configuración en Wix Editor no está aislada. El contenido versionado de `#html1.txt` por sí solo no prueba la configuración del elemento HTML Component en Editor ni el contenido servido.
- CMS propio sigue documentado como LIVE compartido; `?rc=test-site` no es aislamiento de escritura. No se realizaron nuevas lecturas de CMS, Bookings, Members, Payments ni SharePoint en esta revalidación.

### Decisión de release y siguiente lote
- **RELEASE: NO-GO.** No habilitar cobros, notificaciones, escritores fiscales, jobs ni sincronización Graph.
- **P0 reservas:** inspección visual en Wix Editor de la página dinámica y del elemento HTML Component `#html1` (ID, visibilidad, contenido conectado y publicación); comparar Preview frente a URL publicada. Corregir el montaje, no los selectores del runner, y repetir solo el runner read-only.
- **P0 privacidad M365:** corregir el mapping de #1810 para fallar cerrado ante campos personales/fiscales no aprobados; no incluir nombres, identificadores de miembro/empleado, IP, NIF, domicilios ni tokens de correlación en el payload general sin contrato específico aprobado.
- **P0 gobierno GitHub:** resolver #210 mediante autorización explícita y comprobar por API `protected=true` + checks requeridos.
- Mantener abiertos los gates de aceptación Runtime de TPV/caja, roles, concurrencia/CAS, conciliación y decisiones fiscales; los checks offline no los sustituyen.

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
