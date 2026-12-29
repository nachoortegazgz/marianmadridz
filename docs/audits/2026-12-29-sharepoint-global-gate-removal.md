# Retirada del gate global de sincronización SharePoint

**Fecha:** 2026-12-29  
**Rama:** `refactor/remove-sharepoint-global-sync-gate`  
**Baseline main antes del cambio:** `d14dbdfdf6fecd722e106292db689f89e790c8ce`.
**Merge:** PR #2223 integrada en `main@7073ab7fbf8a7b6c3a3cffd7b4cd55ee5ef7460c`.
**CI post-merge:** Backend quality gates SUCCESS (`52490134134`), Markdown local links SUCCESS (`52490134072`), platform-guards SUCCESS (`52490134091`).

## Instrucción y alcance

El propietario solicita eliminar el interruptor global `SHARE_SYNC_ENABLED` / `SHAREPOINT_SYNC_CONFIG.ENABLED` y el guard `SHAREPOINT_SYNC_DISABLED`.

## Cambios propuestos

- `src/backend/internalConfig.js`: elimina `ENABLED: false`; conserva límites, presupuesto, paginación y TTL del lock.
- `src/backend/exports/sharePointSync.js`: elimina el guard global antes de lock, lectura de Wix, upload Graph y avance de cursores.
- `src/backend/tests/sharePointSync.test.mjs`: sustituye el test default-off por un contrato estático que prohíbe reintroducir el latch; mantiene pruebas con adaptadores inyectados.
- `docs/STATE-NOW.md` y `docs/INDEX.md`: registran el cambio y su efecto operativo.

## Efecto al integrar y publicar

`syncSharePointRegistryJob` está programado por hora y llama a `runSharePointSync()`. Sin el latch global, la ejecución publicada podrá sincronizar los dominios por defecto: `bookings`, `orders`, `payments`, `refunds`, `tpv`, `cash`, `closures`, `invoices` e `inventory`.

Esta consecuencia es intencional respecto a la retirada del latch, pero no equivale a evidencia de que el writer esté correctamente autorizado o validado en el tenant.

## Controles preservados

- `EXECUTION_TRACES_SYNC_ENABLED=false` sigue bloqueando el dominio `executionTraces` en escritura normal.
- Se mantienen validaciones y proyecciones por dominio, reglas de privacidad, lock/cursor CAS, límites de tiempo/lote y errores operativos.
- El método manual de trazas conserva su autorización de manager.
- No se cambia configuración de Graph, secretos, permisos, ACL ni datos SharePoint.

## Validación y límites

- CI SUCCESS sobre el head `bb38a15b15614b19f0099758d72aed55bb842ce9`: Backend quality gates (Layer 1 62 suites/844 PASS; Layer 2 42 suites/429 PASS; suite offline, P0 tests y ESLint SUCCESS), Markdown local links y Wix platform guards.
- No se ejecutó el cron ni `runSharePointSync` en Runtime.
- No hubo upload Graph, cursor/lock CMS, modificación SharePoint ni read-back.
- Identidad app-only, `Sites.Selected`, ACL efectiva, rutas canónicas y read-back SHA-256 desde Wix Runtime siguen sin acreditarse.
- No se ha sincronizado ni publicado en Wix.
- La integración del código no acredita que el cron se haya ejecutado en Wix Runtime ni que exista un grant Graph válido.

La fusión/publicación no debe confundirse con aceptación operativa de la capa externa.
