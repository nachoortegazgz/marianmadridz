# Auditoría de poda de código y campaña Runtime — 2026-12-28

## Baseline y alcance

- Código de aplicación: main `66bc2dceb2cbc0e9152d2072e3e896cb9ec0ae4a` (PR #1971 Add-On DTO, PR #1972 retirada ControlOperativo CAS/read-back y PR #1979 actualización documental integradas).
- Alcance: poda de símbolos obsoletos, handlers Wix V1 deprecados, módulos `.jsw`, llamadas `suppressAuth`, contratos de regresión y viabilidad de la campaña autenticada Runtime.
- No se ejecutan cambios en Wix Editor, publicación, datos CMS, reservas, pagos, notificaciones, automatizaciones, jobs, SharePoint ni AEAT.

## Poda de código

**Resultado:** no se ha encontrado otro símbolo de código activo cuya eliminación pueda demostrarse segura. Se conserva la poda anterior de `staff.js::isMarianResource`, ya retirada y documentada en [auditoría multipasada del 25-12](2026-12-25-code-pruning-multipass.md).

Comprobaciones sobre el código actual:

- Búsquedas de `wixBookings_onBookingConfirmed`, `wixBookings_onBookingCanceled` y `wixBookings_onBookingScheduleUpdated`: coincidencias únicamente en documentación histórica/auditorías. No se encontró exportación de handlers Bookings V1 deprecados en código activo.
- Búsqueda de `.jsw`: referencias en documentación y en el test de plataforma que prohíbe esos módulos; no se encontró módulo runtime `.jsw`.
- Búsqueda de `suppressAuth`: coincidencias en comentarios, documentación y pruebas de guard; no se encontró llamada ejecutable en código activo.
- `isMarianResource`: coincidencia en el informe histórico de poda, no en implementación.
- Las pruebas negativas que mencionan writers legacy se conservan: impiden reintroducir contratos retirados. No son código de negocio muerto.
- Los stubs duplicados de `src/pages/` no se eliminan: son código de página vinculado a IDs Wix; igualdad de contenido no demuestra que la página o app esté retirada.
- No se eliminan `auth.elevate`, hooks Velo, WebMethods, eventos, jobs, utilidades manuales ni dependencias por nombre/antigüedad. Requieren mapa de consumidores, configuración Wix y validación de build/Runtime.

**Límite:** las búsquedas del repositorio y el inventario histórico son evidencia estática, no un grafo AST/imports ejecutado sobre un checkout local ni un inventario completo del Editor Wix. No se afirma que el repositorio entero esté libre de código muerto; solo que no hay otro candidato probado para borrar en esta pasada.

## Remediaciones integradas relevantes

- PR #1958: CAS condicional para reconciliación legacy de `CajaActual`; read-back del trace y estado canónico. Prueba de carrera offline.
- PR #1959: concilia la composición de pagos del pedido antes de atribuir el tender fiscal; pagos offline/mixtos/no conciliados pasan a revisión manual.
- PR #1962: recupera intents pendientes de saldo Bookings desde auditoría append-only; conserva el mismo `paymentIntentId`, importe, método, referencia y confirmación tras recarga.
- PR #1963: resuelve alertas de pedidos mediante CAS únicamente tras confirmar marcador y read-back.
- PR #1968: USER y MEMBER requieren rol Wix permitido obtenido en backend; Bookings Staff es atribución, nunca autorización.
- PR #1971: DTO público de Add-On Groups conserva campos necesarios con validación estricta. Wix informó 94 servicios publicados y ninguno con grupos/add-ons; no se crearon ni editaron servicios.
- PR #1972: `removeById` restringido a retirada allowlisted de `ControlOperativo`, condición y read-back STRONG.
- PR #1978: precedencia de autorización TPV `ADMIN > PROPIETARIO > STAFF` cuando Wix devuelve varios roles. Bookings Staff no autoriza.
- PR #1985: elimina el endpoint E2E sintético de SharePoint que escribía en la biblioteca canónica sin reset demostrado; conserva el writer operativo, preflight y dry-run.
- PR #1978: precedencia de autorización TPV `ADMIN > PROPIETARIO > STAFF` cuando Wix devuelve varios roles. Bookings Staff no autoriza.
- PR #1985: elimina el endpoint E2E sintético de SharePoint que escribía en la biblioteca canónica sin reset demostrado; conserva el writer operativo, preflight y dry-run.

### Evidencia CI

- PR #1971 head `31cd962855120adb32d75d2d60855f8931374383`: Backend offline quality gates SUCCESS (run `52284612852`), Wix platform guards SUCCESS (run `52284612774`) y Documentation quality SUCCESS (run `52284612763`).
- PR #1972 head `c060dfd5537b338087e9ae693afb13f74eff807f`: Backend offline quality gates SUCCESS (run `52283864161`) y Wix platform guards SUCCESS (run `52283864215`) antes del merge. El run backend post-merge `52284131610` terminó CANCELLED; no se declara post-merge backend PASS.

PR #1971 post-merge (`18b150a51ccb7cd81e2ddecda9147bfe42d559ec`): Layer 1 62 suites / 828 PASS / 0 FAIL; Layer 2 43 suites / 419 PASS / 0 FAIL; suite completa 198 suites / 1.676 PASS / 0 FAIL; npm audit, SDK checks y ESLint SUCCESS. Run `52284907939`.
- PR #1979 (`33a3fbdb4fbb7ecf3fb8f4336b106e2f5e69b99f`): Documentation quality y Backend offline quality gates SUCCESS (run `52285295728`).

PR #1978 head `54f4f0df735fe4be0cf4a0dcde28911400674e8b`: Backend offline quality gates SUCCESS (run `52285228648`), Wix platform guards SUCCESS (run `52285228652`) y Documentation quality SUCCESS (run `52285228673`).
- PR #1985 head `0756a98f76b38eeb6b05d2db77797ba9da87de18`: Backend offline quality gates SUCCESS (run `52286223370`) y Wix platform guards SUCCESS (run `52286223369`).

PR #1978 head `54f4f0df735fe4be0cf4a0dcde28911400674e8b`: Backend offline quality gates SUCCESS (run `52285228648`), Wix platform guards SUCCESS (run `52285228652`) y Documentation quality SUCCESS (run `52285228673`). Post-merge: backend/docs CANCELLED, platform guards SUCCESS.
- PR #1985 head `0756a98f76b38eeb6b05d2db77797ba9da87de18`: Backend offline quality gates SUCCESS (run `52286223370`) y Wix platform guards SUCCESS (run `52286223369`). Post-merge main@a9f969a4: Backend offline quality gates SUCCESS (run `52286492429`) y Wix platform guards SUCCESS (run `52286492445`).

CI offline no acredita comportamiento Runtime ni sincronización del SHA con Wix Editor.

## Campaña autenticada Runtime — resultado

**Estado: BLOCKED / NOT RUN.**

### Contexto Wix comprobado

GetSiteContext confirma sitio Marian Madrid `188bed94-177c-4bc9-a9f0-35080d874f3e`: Published, Wix Editor clásico, Velo habilitado, zona horaria Europe/Madrid y moneda EUR. Están instalados Wix Bookings, Members Area, Wix Payments, Wix Stores Catalog V3 e Invoices V1.

### Motivo del bloqueo

- El runbook autenticado `.github/workflows/wix-preview-readonly-battery.yml` requiere `WIX_TPV_STORAGE_STATE_JSON` y utiliza el Wix Editor external Preview. No se ha comprobado el secreto ni se ha podido despachar el workflow desde las herramientas GitHub disponibles en esta intervención.
- El CMS propio permanece LIVE compartido con Published; `?rc=test-site` es un selector de ruta y no una frontera de datos.
- Una anotación `PRUEBA` no aísla los efectos de Bookings, Orders, Payments, automatizaciones o notificaciones.
- No se ha demostrado una instalación del SHA actual en Wix Editor ni una frontera no productiva con reset seguro.

No se crearon ni modificaron reservas, sesiones TPV, ventas, movimientos, pagos, devoluciones, cierres X/Z, anotaciones CMS ni registros SharePoint. No se enviaron notificaciones ni se activaron automatizaciones/jobs. No hubo remisiones AEAT.

### Aceptación pendiente

1. Ejecutar batería autenticada read-only en Wix Editor Preview y verificar identidad, widget y respuestas directas de WebMethods.
2. Obtener/confirmar un entorno de escritura no productivo soportado, aislado de CMS LIVE y de efectos Wix Apps.
3. Ejecutar F1/F2 y TPV con datos `PRUEBA`, lectura posterior, concurrencia, idempotencia y conciliación únicamente después de verificar el aislamiento y los gates.
4. Mantener RELEASE NO-GO hasta obtener evidencia Runtime/E2E vinculada al SHA instalado.

## Conclusión

Código: remediaciones #1958–#1972 integradas y verificadas offline, incluyendo RBAC Wix y CAS/read-back. PR #1971 añade la corrección del DTO de complementos; el catálogo no tiene grupos configurados. Poda: un helper huérfano ya eliminado; no se ha borrado ningún otro elemento sin evidencia de que carezca de consumidores Wix. Runtime: no ejecutado por falta de un canal autenticado y entorno de escritura aislado verificables. RELEASE permanece NO-GO.
