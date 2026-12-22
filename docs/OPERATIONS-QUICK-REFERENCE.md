# Guía operativa rápida — Marian Madrid

**Última reconciliación:** 2026-12-22 16:23 UTC+1. **Estado rector:** [STATE-NOW](STATE-NOW.md). Esta guía resume los controles operativos; no autoriza mutaciones ni sustituye los contratos.

## Estado de GitHub

- main: `dd8991cc3b773d261da623c5aec02bf79e27cf2d`.
- PR #1600 — consolidación documental: MERGED en d8282f6ffc4a4a540ad2c07a3a0c05666d5474ab; CI PR Documentation quality y Backend offline SUCCESS.
- PR #1601 — guard Test Site read-only: MERGED en 73bfc8e40bc0edd669974ab1a0aeb1d7aec695a3; CI PR Backend offline y Wix platform guards SUCCESS.
- PR #1603 — Bookings read-only discovery: MERGED en `dd8991cc3b773d261da623c5aec02bf79e27cf2d`; Backend offline PR run `51107696781` SUCCESS.
- CI post-merge de main: Backend offline run `51108115373` SUCCESS. No implica Runtime Wix.
- PR abiertas: 0 en el corte consultado. GitHub main no acredita despliegue Wix.

## Autoridad y arquitectura

- Wix Apps/CMS son SSOT de reservas, pedidos, pagos, TPV, caja, fichajes y entidades propias.
- SharePoint `MarianMadrid_RegistroFiscal` es custodia documental; Graph writer desde backend Wix. No usar la biblioteca `Documentos` ni el sitio QA externo revocado.
- Power Automate queda limitado a alertas internas y conciliación auxiliar; no lee Wix ni escribe archivos/libros.
- `RawSourceOutbox` y su circuito de captura, dispatcher, recovery y parity fueron retirados (PR #1584); CMS devolvió DELETE 200 y GET 404 WDE0025. No recrear. `rawSharePointRouting.js` permanece como resolver puro.

## F1-T5 — sincronización SharePoint

- El motor incremental y `runSharePointSyncDryRun` están integrados para ocho dominios. El worker normal usa `_updatedDate`, solapamiento/retraso de seguridad, paginación, lock CAS en `ControlOperativo` y cursor CAS.
- `SHAREPOINT_SYNC_CONFIG.ENABLED=false`. El cron `syncSharePointRegistryJob` está declarado en modo fail-closed; mientras el flag siga cerrado el worker devuelve `SKIPPED`. No forzar el flag ni ejecutar el camino normal.
- El dry-run lee fuentes Wix, calcula SHA-256 y verifica carpetas canónicas con Graph GET. No escribe en Wix CMS/`ControlOperativo`, no adquiere locks, no sube archivos, no avanza cursores ni emite alertas; es read-only respecto a Wix y SharePoint.
- El payload actual es JSON con `rawPayload`; no es un libro Excel legal. Mapping campo→columna, finalidad/base jurídica/retención y aprobación profesional siguen pendientes.
- Runtime Wix/Graph, upload/read-back desde Wix y conciliación E2E: NOT RUN. CI offline no acredita estos niveles.

## Wix Preview y QA

- El sitio en alcance es Marian Madrid, Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`, Editor clásico + Velo.
- Test Site con `?rc=test-site` comparte CMS con Published. Editor Preview usa Sandbox CMS solo si el interruptor está activado; debe comprobarse visualmente antes de cualquier escritura. Las colecciones Wix Apps permanecen LIVE incluso desde Preview.
- Las escrituras E2E requieren autorización expresa, destino/identidad/alcance comprobados, contención de efectos externos y datos identificados `PRUEBA`. `QA_RECORD_MARKERS_ENABLED=false` no debe alterarse.
- Los runners read-only no prueban autorización de escritura, persistencia, pagos ni notificaciones. No enviar reservas, pagos, devoluciones ni notificaciones reales.

## Bookings Preview — batería Read-Only

- `wix-preview-readonly-battery.yml` requiere `workflow_dispatch` y ejecuta TPV y Bookings en jobs independientes/paralelos; no depende del resultado del otro job.
- El crawler inspecciona todos los frames y prioriza `/catalogo`, `/service-page/` y `/booking-calendar/`.
- Una sesión expirada o un bloqueo Wix (hosts `users.wix.com` / `manage.wix.com`, HTTP 401/403 o texto de acceso denegado/login) debe reportar `PREVIEW_AUTH_REQUIRED`, no `SIMPLE_BOOKING_ROUTE_NOT_DISCOVERED`.
- `wix-booking-preview-runtime.yml` es manual (`workflow_dispatch`) y separado de la batería; no tiene trigger `push` y conserva las aprobaciones explícitas para sandbox-write.
- Test Site comparte CMS con Published: no usarlo para escrituras. La batería solo inspecciona disponibilidad y no crea reservas.
- Runs históricos `51098283412`, `51098282080`, `51098283976`: HTTP 404; estado final/logs no recuperables. Batería post-merge NOT RUN; no declarar Runtime PASS.

## Gates invariables

- `RELEASE: NO-GO`; no publicar Wix, desplegar, activar jobs/writers, enviar remisiones AEAT ni habilitar Veri*Factu productivo.
- AEAT bloqueado: `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false`, `PRODUCTION_APPROVED=false`; solo `TEST_EXTERNAL` permitido y transporte SOAP mTLS no disponible.
- No modificar secretos, grants, ACL, permisos, automatizaciones, datos transaccionales ni configuración sensible sin autorización específica.
- No editar ledgers, movimientos, históricos ni cierres finalizados; correcciones append-only y trazables.
- No ejecutar cron jobs manualmente como test ni interpretar un cron declarado como prueba de ejecución Runtime.

## Siguiente secuencia

1. Ejecutar preflight F1-T5 read-only en Wix Runtime con identidad Admin/Marian Manager y dominios acotados; no requiere lock ni escritura CMS.
2. Verificar resumen, rutas, SHA-256, cero escrituras CMS, cero uploads y cero cursores avanzados.
3. Completar pruebas de late-arrival, replay, duplicados, paginación, concurrencia y timeout por origen.
4. Aprobar mapping legal campo→destino y después validar upload/read-back/hash con datos `PRUEBA`.
5. Conciliar end-to-end y obtener aceptación profesional antes de cambiar cualquier gate de release.
