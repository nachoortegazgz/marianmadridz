# Guía operativa rápida — Marian Madrid

**Última reconciliación:** 2026-12-22. **Estado rector:** [STATE-NOW](STATE-NOW.md). Esta guía resume los controles operativos; no autoriza mutaciones ni sustituye los contratos.

## Estado de GitHub

- `main`: `f1168c5d30e2d399ebec744bfd20137b3abc81ed` (merge de PR #1597).
- PR #1597 — F1-T5: integrada; Backend offline y Wix platform guards SUCCESS en PR y post-merge.
- PR #1598 — consolidación documental: abierta; consultar head/checks vivos en GitHub. No atribuir cambios de esa rama a `main` hasta merge autorizado.
- GitHub `main` no acredita sincronización ni publicación del código en Wix.

## Autoridad y arquitectura

- Wix Apps/CMS son SSOT de reservas, pedidos, pagos, TPV, caja, fichajes y entidades propias.
- SharePoint `MarianMadrid_RegistroFiscal` es custodia documental; Graph writer desde backend Wix. No usar la biblioteca `Documentos` ni el sitio QA externo revocado.
- Power Automate queda limitado a alertas internas y conciliación auxiliar; no lee Wix ni escribe archivos/libros.
- `RawSourceOutbox` y su circuito de captura, dispatcher, recovery y parity fueron retirados (PR #1584); CMS devolvió DELETE 200 y GET 404 WDE0025. No recrear. `rawSharePointRouting.js` permanece como resolver puro.

## F1-T5 — sincronización SharePoint

- El motor incremental y `runSharePointSyncDryRun` están integrados para ocho dominios. Usa `_updatedDate`, solapamiento/retraso de seguridad, paginación, lock en `ControlOperativo` y cursor CAS.
- `SHAREPOINT_SYNC_CONFIG.ENABLED=false`. El cron `syncSharePointRegistryJob` está declarado en modo fail-closed; mientras el flag siga cerrado el worker devuelve `SKIPPED`. No forzar el flag ni ejecutar el camino normal.
- El dry-run lee fuentes Wix, calcula SHA-256 y verifica carpetas canónicas con Graph GET. No sube archivos ni avanza cursores, pero crea/libera un lock en `ControlOperativo`: no es estrictamente read-only y requiere autorización específica antes de Runtime.
- El payload actual es JSON con `rawPayload`; no es un libro Excel legal. Mapping campo→columna, finalidad/base jurídica/retención y aprobación profesional siguen pendientes.
- Runtime Wix/Graph, upload/read-back desde Wix y conciliación E2E: NOT RUN. CI offline no acredita estos niveles.

## Wix Preview y QA

- El sitio en alcance es Marian Madrid, Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`, Editor clásico + Velo.
- Test Site con `?rc=test-site` comparte CMS con Published. Editor Preview usa Sandbox CMS solo si el interruptor está activado; debe comprobarse visualmente antes de cualquier escritura. Las colecciones Wix Apps permanecen LIVE incluso desde Preview.
- Las escrituras E2E requieren autorización expresa, destino/identidad/alcance comprobados, contención de efectos externos y datos identificados `PRUEBA`. `QA_RECORD_MARKERS_ENABLED=false` no debe alterarse.
- Los runners read-only no prueban autorización de escritura, persistencia, pagos ni notificaciones. No enviar reservas, pagos, devoluciones ni notificaciones reales.

## Gates invariables

- `RELEASE: NO-GO`; no publicar Wix, desplegar, activar jobs/writers, enviar remisiones AEAT ni habilitar Veri*Factu productivo.
- No modificar secretos, grants, ACL, permisos, automatizaciones, datos transaccionales ni configuración sensible sin autorización específica.
- No editar ledgers, movimientos, históricos ni cierres finalizados; correcciones append-only y trazables.
- No ejecutar cron jobs manualmente como test ni interpretar un cron declarado como prueba de ejecución Runtime.

## Siguiente secuencia

1. Obtener autorización explícita para la lectura de fuentes y la escritura transitoria del lock necesaria para el dry-run F1-T5.
2. Ejecutar preflight en Wix Runtime y verificar resumen, rutas, hash, lock liberado, cero uploads y cero cursores avanzados.
3. Completar pruebas de late-arrival, replay, duplicados, paginación, concurrencia y timeout por origen.
4. Aprobar mapping legal campo→destino y después validar upload/read-back/hash con datos `PRUEBA`.
5. Conciliar end-to-end y obtener aceptación profesional antes de cambiar cualquier gate de release.
