# Ejecución y reconciliación de Hitos 1, 2 y 3

**Fecha:** 2026-12-01 (Europe/Madrid)  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Main inspeccionado:** `44e03ad80226159b0efb43e84954232e37891de9`  
**Rama de este informe:** `ops/hitos-1-3-execution-status-2026-12-01-v2`  
**Resultado global:** implementación de código y gobierno mayoritariamente integrada; los tres hitos NO pueden declararse cerrados porque faltan ejecuciones Wix Runtime/Preview y evidencias operativas.

## 1. Estado de entorno confirmado en esta ejecución

**[Ejecutado en Wix GetSiteContext]**
- Sitio: Marian Madrid, ID `188bed94-177c-4bc9-a9f0-35080d874f3e`.
- Estado: **Published**.
- Editor clásico, Velo habilitado, EUR / Europe-Madrid, región ES.
- Aplicaciones: Wix Bookings, Stores Catalog V3, Gift Cards, Invoices V1, Payments, Members Area, Forms & Payments, Blog y Promote SEO.

Esta lectura actual prevalece sobre anotaciones antiguas de Draft en documentos históricos. No se publicó ni despublicó el sitio durante esta ejecución.

**Implicación:** no se ejecuta una batería que cree Orders/Bookings, pagos, movimientos de caja o eventos con efectos externos sin verificar primero aislamiento y contención. El modo read-only de Hito 1 es el siguiente paso seguro, pero requiere sesión Preview autenticada.

## 2. Hito 1 — runner Preview y puente TPV

### Trabajo implementado

- **[Verificado en GitHub] PR #748 MERGED**: generador Playwright de storage state autenticado; valida el Site ID, navega al Preview TPV, exige `#connLabel = Conectado` y captura IndexedDB. Merge SHA `4d49922a84585d15aabbc5bf852e2fbbd4f65337`.
- **[Verificado en GitHub] PR #783 MERGED**: alinea el bridge `PAYMENT_SIMULATE`, el ticket/total y los contratos estáticos del simulador. Merge SHA `32e5f000f5dfdcddfc749a58dc34b6142ca918e7`.
- **[Verificado en código]** `simularPasarelaPago` valida operador y delega en un simulador determinista puro. El simulador declara explícitamente `providerCalled=false`, `realPayment=false`, `persisted=false` y `externalSideEffects=false`. No crea pagos, pedidos ni movimientos.

### Pendiente de aceptación

- [ ] Comprobar el HTML Component realmente guardado en Wix Editor frente a `#htmlTPV.txt`.
- [ ] Capturar sesión autenticada del Preview con el generador local.
- [ ] Confirmar existencia y vigencia de `WIX_STORAGE_STATE_B64`; la integración GitHub disponible no permite leer secretos y no se presume que exista.
- [ ] Ejecutar `.github/workflows/wix-tpv-preview.yml` en modo `read-only`, revisar el JSON y obtener `PASS_READ_ONLY`.
- [ ] Correlacionar resultado con SHA de código y origen del frame.

**[No ejecutado en esta intervención]** No se ha abierto una sesión de navegador Wix autenticada, no se ha generado storage state y no se ha ejecutado el workflow. No se declara Runtime PASS.

**Estado Hito 1: PARCIAL — código de soporte integrado; aceptación Preview pendiente.**

## 3. Hito 2 — Bookings, proyecciones y recuperación fiscal

### Trabajo integrado

- **[Verificado en GitHub] PR #784 MERGED** (`524828c54032739576d651c9422bbd2eaf9932cd`): reconciliador de proyecciones CitasF2 para bookings nativos cancelados. Actualiza proyecciones existentes y trazabilidad; no cancela reservas hermanas ni inventa proyecciones.
- **[Verificado en GitHub] PR #785 MERGED** (`84dc6b1cdefd4171a4234b4b1e8557b5f0d86a7f`): en cancelaciones SIMPLE pagadas sin ledger fuente único, encola recuperación manual antes de marcar el webhook; no inventa importe, impuestos, método, movimiento ni refund.
- **[Verificado en GitHub] PR #786 MERGED** (`4e4779b3829d4a5fbb0594f86767d452c6125004`): contrato de la fase F2 oculta, con F1 sometida al gate público y F2 enviada como OFFLINE con importe proyectado cero.
- **[Verificado en GitHub] PR #783 MERGED**: simulador TPV integrado, sin PSP ni persistencia.

### Pendiente de aceptación

- [ ] **#523 Runtime:** confirmar carga/delivery de `events.js`, ejecutar el reconciliador en entorno controlado y verificar read-back de las proyecciones afectadas. No se ejecutó el cron durante esta intervención.
- [ ] **#416 financiero:** reconciliar las tres compensaciones pendientes con pedidos, pagos, refund y ledger fuente. No reintentar compensaciones ni fabricar movimientos/asientos.
- [ ] **#188 Runtime:** probar Writer F1/F2, ownership por `memberId`, Mis reservas/Mis pedidos y comportamiento de acciones nativas con identidad QA.
- [ ] Correlacionar las evidencias Runtime con el SHA exacto.

**[Verificado en GitHub]** PRs #784, #785 y #786 están integradas.  
**[No comprobado en Runtime]** La entrega real de eventos, el cron, las escrituras de proyección y la visibilidad autenticada en Members Area no se han probado en esta ejecución.

**Estado Hito 2: PARCIAL — correcciones Capa 0 integradas; Runtime y conciliación financiera pendientes.**

## 4. Hito 3 — Gobierno, permisos y webhooks

### Trabajo completado o integrado

- **#210 — [Verificado en documentación integrada de PR #790] CERRADO.** Ruleset `main-branch-protection`, ID `28436678`, enforcement ACTIVE, aplicado a la rama por defecto; exige PR, checks `Backend quality gates` y `Gitleaks full-history scan`, bloquea borrado/force-push, no tiene bypass y no exige aprobación humana. No se ha repetido aquí una lectura administrativa independiente.
- **#261 — [Verificado en documentación integrada de STATE-NOW] restricción de inserción aplicada.** El registro más reciente indica `HistoricoCierresZ.itemInsert=PRIVILEGED`; las otras colecciones ledger ya tenían permisos restrictivos. Sigue faltando demostrar con identidad CMS_EDITOR que la inserción se deniega y que el writer backend elevado continúa funcionando. La documentación de auditoría antigua contiene valores previos; prevalece la actualización posterior de STATE-NOW, pero conviene repetir read-back en Runtime.
- **#290 — [Verificado en código]** claims deterministas, lease, CAS/fencing y wrapper en ocho handlers Bookings/eCommerce están integrados. Los tests offline cubren concurrencia, replay, expiración, fencing y retry. La claim no constituye garantía universal exactly-once.
- **#520 — [Verificado en documentación Wix integrada]** inventario de siete automatizaciones PREINSTALLED ACTIVE, protegidas por `disableStatusChange=true`; dos son readonly. La automatización de aplicación de control laboral figura INACTIVE, revisión 5.

### Pendiente de aceptación

- [ ] **#261 Runtime:** denegación de inserción CMS_EDITOR y aceptación del writer elevado.
- [ ] **#290 Runtime:** insert determinista, CAS/fencing y replay contra Wix CMS con los efectos externos neutralizados.
- [ ] **#520:** inspeccionar run log/estadísticas y definición de tarea en Automations Builder; no se ha obtenido historial verificable. No sortear protecciones nativas de automatizaciones.
- [x] **#210:** ruleset configurado y documentado como activo.

**Estado Hito 3: PARCIAL — gobierno GitHub completado; controles CMS y webhook requieren aceptación Runtime; auditoría de ejecuciones de automatizaciones incompleta.**

## 5. Ejecución realizada en esta intervención

1. Releído el HEAD de `main` y el estado de PRs #748, #783, #784, #785, #786, #790 y #792.
2. Confirmado que #748, #783, #784, #785, #786 y #790 están MERGED; #792 pertenece al Hito 4 y sigue fuera del alcance.
3. Inspeccionado el simulador TPV y `webhookEventClaims.js` en `main`.
4. Consultado Wix GetSiteContext y corregido el baseline del sitio a **Published**.
5. Revisado el contrato del runner autenticado: requiere `WIX_PREVIEW_URL`, `WIX_STORAGE_STATE_B64` y ejecución manual desde GitHub Actions.
6. Comprobado que la integración GitHub disponible no expone lectura de secretos ni despacho manual de workflows. La consulta de workflow runs asociada al commit documental `fce16db8...` no devolvió ejecuciones.
7. No se han ejecutado tests offline en un runner local ni Runtime/Preview en esta intervención. No se reportan PASS nuevos.

## 6. Operaciones no realizadas

No se modificaron bookings, orders, payments, refunds, CMS, caja, ledgers, automatizaciones, publicación del sitio ni configuración de Wix. No se generaron notificaciones ni efectos económicos.

## 7. Decisión y siguiente ejecución mínima

No cerrar Hitos 1–3 por inferencia. Para desbloquear el siguiente paso hace falta una sesión Wix Preview autenticada y su storage state cargado como secreto `WIX_STORAGE_STATE_B64`; el secreto nunca debe compartirse en el chat. Con eso, ejecutar primero el workflow read-only. Después, separar y autorizar explícitamente cada prueba de escritura Runtime de H2/H3, verificando antes el aislamiento y los efectos sobre las aplicaciones Wix.

**Conclusión:** se han consolidado las tareas de código y gobierno que ya estaban integradas; no se ha acreditado Runtime. Los Hitos 1, 2 y 3 permanecen PARCIALES hasta superar sus criterios de aceptación reales.


## 8. Gates transversales que siguen abiertos

- **#435 — aislamiento Sandbox/Live:** falta demostrar en Preview que las colecciones propias TPV escriben en Sandbox y que los datos Live permanecen intactos. El sitio Published no permite inferir ese aislamiento; las colecciones de aplicaciones Wix pueden seguir teniendo efectos Live.
- **#525 — concurrencia CajaActual:** la serialización/CAS está integrada por PR #528 según el historial de la issue; falta ejecutar concurrencia en Wix Runtime y acreditar el SHA instalado.
- **#434 — release gate:** mantener NO-GO mientras sigan abiertos #416, #435, #520 y las aceptaciones Runtime de caja, reservas, claims y permisos.

Estos gates no se sustituyen con la suite offline ni con el simulador PSP puro.
