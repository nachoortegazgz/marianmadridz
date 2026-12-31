# Revalidación GitHub y priorización posterior a Capa 1 — 2026-12-31

## Baseline

- Repositorio: `nachoortegazgz/marianmadridz`
- `main`: `855dee45b0151dfb150d1a435d7b697109989865`
- PR abiertas: 0.
- Issues abiertas: 32 en la búsqueda de issues del corte.
- Release: NO-GO.

## PRs y consolidación

- #2279 fusionada en `7953b32627ab17558e38f2d091b1a636ed1e1800`.
- #2282 fusionada en `961a029fa4cf6e558e4fc8cfe43bc66984e545cb`.
- #2285 fusionada en `855dee45b0151dfb150d1a435d7b697109989865`.
- #2284, #2286 y #2287 cerradas sin merge por duplicación/supersesión o conflicto; sus cambios pertinentes quedaron consolidados en #2285.
- #2283 cerrada como sincronización temporal de ramas, sin alcance funcional independiente.

## CI verificado sobre el HEAD exacto

| Workflow | Run | Resultado |
|---|---:|---|
| Backend offline quality gates — push main | 52889868278 | SUCCESS |
| Wix platform guards — push main | 52889868217 | SUCCESS |
| Documentation quality — push main | 52889868241 | SUCCESS |

Los tres check-runs del commit también aparecen completados con conclusión SUCCESS: Backend quality gates, platform-guards y Markdown local links.

## Revisión de código relevante

- `src/backend/internalConfig.js` declara `TPV_PAYMENT_METHOD_V1` con EFECTIVO, TARJETA y BIZUM.
- `src/backend/tpv/tpvValidation.js` usa esa lista como contrato V1 y rechaza los demás métodos.
- `src/backend/tpv/tpvMemberRolesCore.js` captura entradas/objetos de rol malformados y falla cerrado.
- `src/backend/events.js` no contiene los consumidores de inventario personalizado identificados históricamente en #237: `reserveOrderInventoryInternal`, `releaseOrderInventoryInternal`, `syncPaidOrderInventoryInternal`, `syncRestockedOrderInventoryInternal` ni import del módulo `inventario.web`. El controlador de la página de administración tampoco contiene las referencias `enableInventory` o `registerInventoryMovement`. Esto acredita solo la inspección de los archivos consultados; la aceptación de inventario nativo en Wix Runtime sigue pendiente en #237.
- No se ejecutaron pruebas que requieran efectos sobre el tenant, CMS, reservas, pagos o stock.

## Permisos de GitHub

La lectura de `GET /branches/main/protection` devolvió HTTP 403 `Resource not accessible by integration`. No se pudo verificar ni cambiar branch protection. Issue #210 permanece abierta. Los checks verdes no demuestran que estén configurados como obligatorios.

## Bloqueos prioritarios no resolubles con CI offline

- #416 y #525: conciliación histórica y CajaActual; no modificar compensaciones ni abrir/cerrar caja sin origen, recuento y read-back.
- #290: claims de webhooks; no reintentar eventos FAILED_RETRYABLE sin prueba de recuperación segura y entorno controlado.
- #1212, #1210 y #1204: falta una vía aceptada de checkout Bookings de prueba y lifecycle F2; no hacer pagos reales ni inferir confirmación de F2.
- #2255: requiere inspección del panel Wix Editor y comparación de HTML Components/Custom Embeds; no desconectar/reconectar GitHub Integration.
- #2254: requiere revisión manual de privacidad de perfiles en Wix Dashboard; no borrar campos maestros de Contacts ni datos de miembros.
- #1616 y #2236: requieren pruebas autenticadas de roles y My Bookings en Runtime.
- #210: requiere permisos de administración de GitHub para branch protection.

## Invariantes

- `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, `PRODUCTION_APPROVED=false`, `ALLOWED_ENVIRONMENTS=["TEST_EXTERNAL"]`.
- `SHAREPOINT_SYNC_CONFIG.ENABLED=false`, `EXECUTION_TRACES_SYNC_ENABLED=false`.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- No se publicaron cambios Wix ni se modificaron pagos, CMS, caja, automatizaciones, secretos, permisos, SharePoint o registros operativos.

## Decisión

La consolidación GitHub está limpia: cero PR abiertas y CI verde en main. El proyecto no está listo para release. La siguiente ejecución debe centrarse en conseguir entorno/permiso de Runtime controlado y cerrar los P0 con evidencia, sin convertir un PASS offline en aceptación operativa.
