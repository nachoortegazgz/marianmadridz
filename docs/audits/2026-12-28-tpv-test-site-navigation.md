# Auditoría — navegación TPV Test Site

**Fecha:** 2026-12-28  
**Rama:** `fix/tpv-test-site-query-preservation-20261228`  
**Base:** `3146933201513a8d5bb2fcd9d55a48507d2a9282`

## Hallazgo

El runner aceptaba `WIX_TPV_TARGET=test-site` y validaba la URL inicial `https://www.marianmadrid.es/?rc=test-site`. Sin embargo, al construir la ruta TPV mediante `new URL("/tpv", startUrl)`, el path absoluto reemplazaba el path raíz y eliminaba la query. La navegación posterior podía terminar en `/tpv` sin `rc=test-site`.

Este defecto era verificable estáticamente. Puede explicar una respuesta 403 cuando el contexto Test Site es necesario, pero no demuestra que sea la única causa del fallo anterior: autenticación, cookies, permisos, gateway y redirecciones requieren evidencia propia.

## Cambio aplicado en la rama

- Añadido `buildTpvPageUrl` al helper de navegación.
- Preview no-editor y Test Site conservan `rc=test-site`.
- Published genera una URL limpia sin query de Preview.
- El runner verifica que la redirección Test Site no pierda el marcador.
- Añadidas regresiones unitarias para los tres destinos.

## Límites de seguridad

No se ha ejecutado E2E Runtime ni modo de escritura. Test Site comparte CMS LIVE y no es un sandbox de datos. El cambio no autoriza escrituras, pagos, notificaciones ni acciones fiscales. No se ha sincronizado el código al Editor Wix.

## Aceptación

- [ ] Backend offline quality gates SUCCESS sobre el SHA final de PR.
- [ ] Documentation quality SUCCESS sobre el SHA final de PR.
- [ ] Wix platform guards SUCCESS si el workflow se ejecuta en esta rama.
- [ ] Read-only Runtime autenticado con evidencia de URL final, status HTTP, identidad TPV y diagnóstico de sesión.
- [ ] No inferir aceptación de escritura/operativa a partir de estas pruebas.

**Dictamen:** corrección de código acotada; release general permanece **NO-GO**.
