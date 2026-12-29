# CHAT-HANDOFF — continuidad Marian Madrid

**Corte:** 2026-12-29. STATE-NOW es la única fuente del estado operativo global.

## Reentrada verificada
- Repositorio: `nachoortegazgz/marianmadridz`.
- Rama base: `main`.
- HEAD: `416ee33582729568f4aa01e8e8ed55d612a59b8a`.
- Backend offline quality gates SUCCESS (`52480965646`); Wix platform guards SUCCESS (`52480965609`); Documentation quality SUCCESS (`52480965615`).
- Branch protection: `main.protected=false`; issue #210 abierta.
- RELEASE: **NO-GO**.

## Cambios de código presentes
- PR2/PR3 TPV: Bizum, fuente canónica de cierres Z, reader físico de `MovimientosCaja`, paginación de trazas y CSV administrativo/libro de facturas.
- #2182: SharePoint writer default-off y fail-closed; #2195 añade contratos de origen de cierres Z y exclusión de histórico.
- #2204: generación de marcadores QA aislada en `scripts/qaRecordMarker.js`; runtime solo acepta marcador explícito.
- HEAD actual: retirados objetos agregados `__test__` en `eventLog.js` y `fiscalAggregator.web.js`; imports de tests por namespace y comentario huérfano retirado de `security.js`.
- Los cinco embeds `#html1.txt`, `#html2.txt`, `#htmlTPV.txt`, `#htmlAdmin.txt`, `#htmlWidgetCustomService.txt` están en main con Avenir Light/mayúsculas. #html1 mantiene estilo con ajustes de simetría/proporción.
- Auditoría: [consolidación vigente](audits/2026-12-29-current-repo-consolidation.md).

## Decisiones de negocio que no deben reabrirse por inferencia
- F1 visible/comercializable/pagada; F2 auxiliar, no reservable por clientes, creada por backend con mismo recurso e inicio `F1.end + exposiciónDuracion`. No Bookings multi-service.
- Hasta 100 EUR inclusive: pago presencial por defecto. Más de 100 EUR: depósito online 30%; saldo en TPV. La configuración actual de Bookings no fue revalidada en este corte.
- TPV MVP: efectivo, tarjeta externa, Bizum, mixtos secuenciales, devoluciones efectivo, movimientos, arqueo X, cierre Z e histórico.
- Apertura referencia 300 EUR; no inicializar caja sin recuento físico.
- `tpvCierres.web.js` único responsable de Z; `MovimientosCaja` fuente de movimientos; `HistoricoCierresZ` read-only; prevalece segundo recuento.
- Roles TPV Wix: `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`, autorización server-side.
- Test Site `?rc=test-site` comparte CMS LIVE; no es sandbox. Marcador sintético explícito `PRUEBA-AAAAMMDD-XXXXXXX`; no autogenerar.
- SharePoint writer OFF por defecto; Power Automate solo alertas/conciliación aprobadas.
- Veri*Factu fuera del MVP; `TEST_EXTERNAL` solo y producción fiscal bloqueada.
- No activar pagos/capturas reales, notificaciones, jobs, writers externos, remisiones AEAT ni publicar sin autorización/gates.

## PR e issues
- Única PR abierta: #2176, OPEN no-Draft. Head `60e05042e12c06a80344d42d669a009b608e2d54`, base antigua `ae13d30033ad1a02d01d34c7ac7cef2b3ae27763`, `mergeable=false`, `mergeable_state=dirty`. CI del head PR SUCCESS (Backend `52467537661`, Wix guards `52467537654`), pero está desactualizada y añade cron horario + writer de recuperación TPV. No fusionar: existe restricción específica vigente que exige autorización para jobs y escrituras financieras automáticas.
- 30 issues abiertas; lista/criterios en auditoría vigente. No cerrar issues con aceptación Runtime/tenant/seguridad no demostrada.
- #525 tiene parte de código cubierta por #528, pero Runtime sigue pendiente.
- #520 automatizaciones Wix debe seguir bloqueando E2E con efectos externos.
- #1931 actualización SDK selectiva pendiente; #1640 es índice de release NO-GO; #209 fiscal fuera del MVP.

## Wix y aceptación
- Los cinco HTML embeds no están acreditados como sincronizados en Wix Editor ni validados visualmente en Runtime.
- No se ejecutó Wix Runtime/E2E, cobros, reservas de prueba, escritura CMS, SharePoint/Graph, jobs ni publicación en esta intervención.
- CajaActual requiere lectura actual y recuento físico; no inicializar desde el valor de referencia.
- Configuración de depósitos Bookings no revalidada en este corte; la política comercial 30% no demuestra su configuración efectiva.

## Siguiente lote
1. Resolver incidencias P0 de integridad TPV/automatizaciones mediante cambios offline focalizados y PRs, sin activar jobs.
2. Preparar batería Runtime autenticada cuando los efectos externos estén contenidos y el tenant/gates autorizados.
3. Mantener #2176 sin merge hasta autorización específica y CI actualizado sobre SHA final.
4. No repetir auditorías de código ya cubiertas; seguir desde el HEAD actual y el inventario vivo.
