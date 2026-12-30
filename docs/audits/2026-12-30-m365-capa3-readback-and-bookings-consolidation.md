# Auditoría Capa 3 M365, política Bookings y estado de cierre MVP

**Fecha de corte:** 2026-12-30  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**HEAD base observado:** `64fcbc9fde0465a68a0be1b1573658c0b1a35fcb`  
**Estado release:** **NO-GO**

## 1. Criterio de evidencia

Este informe separa inspección de código, consultas GitHub/M365 y declaraciones del operador. No convierte una evidencia aportada por el operador en una consulta API ejecutada por ChatGPT. No contiene secretos, tokens ni datos personales de clientes.

## 2. Capa 3 — identidad, permisos y preflight

- **[OPERADOR — evidencia externa aportada]** Aplicación Entra `7f2fe5bf-b5b2-483a-bafd-d3479e11ffef`, tenant `f1524d4e-8509-4e25-b280-dc69d338c1f5`, rol de aplicación único `Sites.Selected`; grant de sitio `write` verificado mediante `Verify-SiteGrant.ps1`, con `SiteWriteGrantVerified=true`.
- **[OPERADOR — evidencia externa aportada]** `runSharePointAppOnlyPreflight()` en Wix Runtime devolvió `identityValid=true`, `reachable=true` y HTTP 200 al leer la raíz de `MarianMadrid_RegistroFiscal`, Drive canónico `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.
- ChatGPT no dispone de acceso al portal Entra ni a los JSON originales de los scripts de grant/preflight. Los resultados anteriores se conservan como atestación del operador, no como [VERIFICADO EN API M365] independiente.

## 3. Particiones mensuales y read-back

- **[OPERADOR — evidencia externa aportada]** `Provision-SharePointMonthlyPartitions.ps1 -Mode Apply`, PowerShell 5.1, creó `03_Cierres_Z_Diarios/2026/12` y `2027/01`; el informe del operador declara 28 particiones PRESENT para ambos periodos, incluidas rutas de Ejecuciones y Facturas.
- **[VERIFICADO EN API M365 — lecturas previas]** Graph devolvió ambas carpetas de cierres Z como existentes y legibles; ambas carpetas `07_Facturas/2026/12` y `07_Facturas/2027/01` también existen y son legibles. Facturas diciembre contenía `QA-RAW-ROUTE-20261218-facturas.json`; enero estaba vacío. `08_Documentos/Ejecuciones/2026/12` y `2027/01` existen; diciembre contenía un artefacto de simulacro TPV y enero estaba vacío.
- La verificación de las 28 rutas completas depende del informe local íntegro del aprovisionador. Este informe no afirma haber consultado individualmente las 28 rutas en Graph.

## 4. Routing de facturación y custodia

**[VERIFICADO EN CÓDIGO]** `src/backend/exports/rawSharePointRouting.js` define:
- `invoices` → `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/07_Facturas/{YYYY}/{MM}`
- `closures` → `03_Cierres_Z_Diarios/{YYYY}/{MM}`
- `documents` y `executionTraces` → `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/...`

La decisión de arquitectura del propietario distingue las facturas recibidas de proveedores sin emisor Wix: se custodian en `02_Documentacion_Gestoria/{YYYY}/{MM}/01_Facturas_Recibidas`. Las carpetas manuales iniciales `01_Facturacion_Emitida` y `02_Facturacion_Recibida_Proveedores` no son destino del exportador Wix para el dominio `invoices`.

## 5. Capa 1 — política de reservas

**[OPERADOR — evidencia externa aportada]**
- Canales `PRESENCIAL` y `ONLINE` habilitados para todos los servicios.
- Fianza/depósito en 0 EUR.
- Flujo presencial: confirmación mediante Lightbox `ConfirmacionReserva`, `requiresPayment=false`.
- Flujo online: Checkout Wix por el 100 %, `requiresPayment=true`.
- Catálogo dual: 24 parejas de `ServiciosCatalogo` enlazadas con fases F2 ocultas; ventana de disponibilidad de 15 días con 11 días disponibles y cuatro días no disponibles por festivos/domingos.

La lectura Wix previa del 2026-12-30 encontró 94 servicios nativos y siete servicios de más de 100 EUR con `payment.options.deposit=false`. Esta observación es consistente con depósito 0 para esos siete, pero no sustituye un read-back de todos los servicios tras el cambio. La política universal de canales y la ruta de pago dual quedan pendientes de E2E autenticado en Preview.

## 6. Capa 2 — TPV y caja

- **[VERIFICADO EN API GITHUB]** PR #2145 mergeada en `25baf472776c08080f756a0b24f16aeee959e08a` (cobro POS offline sin pedido previo); PR #2144 en `ee5b78a73523983a9a811730de8c9062916b2658` (limpieza de modales por revocación de Dirección); PR #2133 en `8ccb46c30d4f259e59d81a79fa5d5b9089ee8158` y PR #1868 en `14f571869f16294df1a7bc2f06aa10dee007aa24` (exportaciones CSV).
- La documentación del proyecto recoge cierre Z v3, impresión 80 mm y persistencia de movimientos en `MovimientosCaja`. No se declara Runtime autenticado aceptado por este informe.
- Bootstrap de singleton `CAJA_PRINCIPAL` en `CajaActual` (0→1) requiere recuento físico y acción del operador. 300 EUR es referencia, no valor a insertar automáticamente.

## 7. Estado de código e invariantes

**[VERIFICADO EN CÓDIGO]** En `src/backend/internalConfig.js`:
- `SHAREPOINT_SYNC_CONFIG.ENABLED = false`.
- `AEAT_TPV_FISCAL_WRITES_ENABLED = false`.
- `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED = false`.
- `AEAT_ENVIRONMENT_CONFIG.ALLOWED_ENVIRONMENTS = ["TEST_EXTERNAL"]`.

**[VERIFICADO EN CÓDIGO]** El routing RAW no depende de `RawSourceOutbox`. Las referencias históricas en documentación marcada RETIRADA/SUPERSEDIDA no constituyen una ruta operativa ni autorización para reconstruir ese circuito. No reintroducir `RawSourceOutbox`.

## 8. PR #2244 — E2E Preview

**[VERIFICADO EN API GITHUB]**
- PR #2244 quedó cerrada y mergeada por squash en `e2a10c2595a286cc91966624ba4dcd4039c57637`.
- Head final de la PR: `407739286ec600ffa7120d0eb0d158ec1763a5b8`; Backend offline quality gates: SUCCESS; Wix platform guards: SUCCESS.
- La última ejecución E2E fue el run `52656317240`. Error: `BOOKING_QA_WRONG_SERVICE` al validar `#heroServiceTitle` del widget de reserva frente al servicio F1 esperado.
- Artefacto: `bookingSubmissionAttempted=false`, `businessWritesInvoked=false`, `bookingResult=NOT_STARTED`, `participantNotificationsRequested=false`, `cleanupRequired=false`. No se insertó cita ni se inició pago.
- El catálogo expuso el enlace del servicio `/service-page/balayage-signature-degradado-natural`; el runner lo abrió, pero el widget de calendario resolvió un título distinto del esperado. No inferir el motivo sin inspección del binding en Wix Editor. E2E permanece NOT PASS.

## 9. Inventario de limpieza de cutover

El operador ha identificado:
1. Carpeta vacía `2026/T4` en raíz de biblioteca.
2. `MM_QA_PERMISSION_PROBE_20261217.txt`.
3. `MM_QA_PERMISSION_PROBE_PRIMARY_20261217.txt`.
4. `QA-RAW-ROUTE-20261218-documentos.json`.

No ejecutar borrados desde ChatGPT. La ubicación de Auditoría es de solo lectura y cualquier limpieza requiere procedimiento humano autorizado compatible con retención y auditoría.

## 10. Decisión de salida

**RELEASE: NO-GO.** La infraestructura Capa 3 se mantiene en standby con sincronización deshabilitada. Faltan E2E Preview completo, sincronización/publicación de widgets en Editor, bootstrap físico de caja, aceptación Runtime autenticada de TPV/roles y limpieza QA controlada. AEAT/Veri*Factu permanece sellado e intocable en `TEST_EXTERNAL`.


## 11. Cierre de PRs y guards (2026-12-30)

- PR #2245 documental: merge SHA `4142578a6d65c0f3cb28260258439b51b42b67df`; Documentation quality y Backend offline quality gates SUCCESS.
- PR #2244 QA: merge SHA `e2a10c2595a286cc91966624ba4dcd4039c57637`; Backend offline quality gates y Wix platform guards SUCCESS. El workflow E2E externo falló antes de submit por `BOOKING_QA_WRONG_SERVICE`; no hubo reserva ni efectos de negocio.
- La nueva guarda de `tests/audit/wix-platform-guards.test.mjs` pasó y comprueba ausencia en backend de referencias ejecutables a `RawSourceOutbox`, importación directa de `wix-data`, uso de `suppressAuth`, y que `@wix/data` quede confinado a `dataAccess.js`.
- Tras el merge #2244, GitHub devolvió cero PRs abiertas. Los workflows de push a main deben cerrar con PASS para certificar el corte post-merge.
