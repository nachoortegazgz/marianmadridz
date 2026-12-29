> **Aviso de vigencia:** este documento refleja el corte anterior `main@d4f5a3a4c83a19f2beb59148126ffee7c58b21d1`. La revisión consolidada posterior está en [Auditoría histórica de commits y deuda de código](2026-12-29-code-debt-history-review.md), con baseline `main@c58b86824b6efbe3657cdbab6ef453ce7237da60`. Usar esa auditoría y `docs/STATE-NOW.md` para el estado actual; las observaciones siguientes son una instantánea histórica.

# Auditoría de impacto y deuda posterior a ediciones — 2026-12-29

**Baseline:** `main@d4f5a3a4c83a19f2beb59148126ffee7c58b21d1`  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Alcance:** cambios de los chats de trabajo recientes sobre reservas/fianzas, widgets HTML, TPV, cierres Z, datos CMS, trazas y exportación documental.  
**Método:** contraste de PR/diffs, contenido actual de los archivos afectados, referencias activas y checks del SHA exacto. No se atribuye a esta auditoría una prueba Wix Runtime que no se haya ejecutado.

## 1. Resultado ejecutivo

- `main` está en `d4f5a3a4c83a19f2beb59148126ffee7c58b21d1`. Las PR #2140–#2158 y #2161 revisadas están integradas; la única PR abierta al actualizar esta auditoría es #2165, documental.
- Los checks Backend offline y Wix platform guards de los SHA de PR revisados terminaron SUCCESS. Documentation quality también SUCCESS donde estaba configurado.
- En `main@d4f5a3a4c83a19f2beb59148126ffee7c58b21d1`, Wix platform guards post-merge SUCCESS (run `52464859130`) y Backend offline quality gates SUCCESS (run `52464859193`).
- No se ha demostrado sincronización de los HTML embeds en Wix Editor clásico ni aceptación visual, TPV Runtime autenticado, checkout/pago E2E, persistencia/read-back de negocio ni ejecución Graph/SharePoint. La recuperación automática de ventas TPV tampoco está activa; PR #2171 permanece bloqueada por autorización de jobs.
- La auditoría no encontró otro bloque de código demostrablemente muerto en los diffs revisados que pueda eliminarse sin riesgo. No se borran validadores, colecciones ni datos históricos por semejanza de nombre.

## 2. Matriz de cambios e impacto

| PR | Cambio integrado | Impacto / deuda residual |
|---|---|---|
| #2140 | Corrección de la guía de autorización de roles MEMBER TPV. | Cambio documental; no altera permisos Wix ni el guard backend. La autorización efectiva requiere Runtime autenticado. |
| #2141 | Cobertura contractual del saldo 30/70 para reservas superiores a 100 EUR. | Test offline; no demuestra checkout ni pago real. |
| #2142 | Limpia el estado sensible del widget TPV al perder autorización: sesión, carrito, datos de cliente, modales y caché de última venta. | Solo UI; los guards backend siguen siendo la autoridad. El test es contractual/estático, no una prueba DOM/Runtime de revocación. |
| #2144 | Cierra modales manager-only cuando se pierde la capacidad de gerente sin revocar el acceso STAFF. | Diferencia correctamente revocación total y degradación de rol. Hay una pequeña repetición de reset de modal entre #2142 y #2144; se conserva porque los estados que limpian son distintos y no se justifica una abstracción adicional por seis líneas. Runtime pendiente. |
| #2145 | Recuperación de pago de reservas OFFLINE sin pedido eCommerce: crea pedido POS nativo idempotente, verifica read-back, registra pago/movimiento y concilia Bookings V2 + CitasF2. | Código nuevo concentrado en `tpvReservas.web.js`; usa `externalOrderId`/paymentIntent para recuperación, valida modalidad/importe y limita el total offline a 100 EUR. Los tests son contratos offline; no hay E2E Runtime. No toca `booking/`, `reservas.web.js`, `events.js` ni AEAT. PR #2143 se cerró sin merge y no aporta código activo. |
| #2147 / #2148 | Mapper de depósitos Bookings V2 alineado con la combinación nativa aceptada por el endpoint; cierre documental. | Contrato offline y read-back de configuración no prueban checkout, cobro ni Runtime. La auditoría de disponibilidad posterior detecta servicios >100 EUR sin depósito configurado; no declarar fianzas operativas. |
| #2149 / #2150 | Avenir Light y ajuste de proporciones de los cinco widgets; cierre documental. | Los cuerpos HTML y scripts inline se mantuvieron idénticos. La fuente no está embebida y depende de disponibilidad local. Requiere copia manual al Editor clásico y comprobación visual. |
| #2151 | Retención de ControlOperativo y validación de updates parciales CitasF2 para DATETIME/enums. | CitasF2 no recibe expiresAt. No demuestra consistencia de datos Runtime ni conciliación completa de F1/F2. |
| #2152 / #2153 | Consolidación del CSS de #html1; retirada de posicionamiento de grid obsoleto y cargas Google Fonts sin uso; evidencia documental. | No se borraron selectores sin demostrar que carecían de consumidores. Los cinco embeds siguen pendientes de sincronización/validación Wix. |
| #2146 | Pruebas de contrato de proyección Wix CMS → SharePoint y gate de privacidad laboral. | Son pruebas offline con fixtures QA; no acreditan grants, ACL, Graph upload/read-back ni operación del writer. |
| #2154 | Bizum se proyecta en bizumAmount; exportación de cierres toma MovimientosCaja/TPV_LOGICAL_TICKET_Z; retirada de una rama inalcanzable de insertItem para HistoricoCierresZ. | La ruta de cierres SharePoint sigue fail-closed por privacidad. Sin sincronización Graph real. El hook CMS y el validador histórico siguen activos y no son código muerto. |
| #2155 | Lectura paginada de trazas de ejecución, máximo 20 páginas de 100 registros. | Límite deliberado de 2.000 filas; el fallo por límite y los envelopes inválidos se rechazan. PR #2157 eleva el límite del lector a 100 páginas; el cleanup conserva su límite independiente de 20. |
| #2156 | Cron nocturno consulta el ledger TPV canónico en MovimientosCaja; HistoricoCierresZ deja de ser la condición de existencia. | El cron sigue siendo observacional: no crea Z, no firma y no modifica CajaActual. CI de PR SUCCESS; el post-merge del SHA intermedio `7d069db` se canceló al integrarse #2157/#2156; el HEAD posterior quedó validado tras #2161. |
| #2157 | Extiende paginación del lector a 10.000 registros y conecta exportación CSV del libro de facturas expedidas. | El CSV usa el agregador existente y exige acceso de colaborador y gerente; es lectura/exportación, no writer fiscal ni remisión AEAT. Debe mantenerse fuera de cualquier interpretación de Veri*Factu/producción fiscal. |

| #2169 | Completa `readMovementField` en `tpvRepository.js` para movementType, timestamp, hash, NIF e IRPF; preserva null cuando `taxValuesNotApplicable=true`. | Lector común compartido; prueba contractual de uso en el repositorio. No modifica writers. |
| #2171 (abierta) | Propone job horario de recuperación de ventas TPV pendientes. | No integrada ni autorizada. Requiere gate específico para jobs y escrituras operativas; no se considera parte del MVP activo. |\n\n## 3. Limpieza de código: qué se elimina y qué se conserva

### Eliminado correctamente

- CSS de override separado y reglas antiguas `grid-column:2` / `grid-row:1 / span 2` que podían crear una columna implícita en el nuevo layout de calendario.
- Imports/preconnects Google Fonts no utilizados en `#html1.txt`, `#html2.txt` y `#htmlWidgetCustomService.txt`.
- Rama de validación de inserción `HISTORICO_CIERRES_Z` en `dataAccess.insertItem`, ya que esa colección no es destino de escritura de la ruta TPV v3.

### No eliminar: falsos positivos de código obsoleto

- `assertHistoricoCierresZ` en `validation.js` y `HistoricoCierresZ_beforeInsert` en `data.js` siguen conectados como protección del hook CMS. La rama de `dataAccess.insertItem` retirada no convierte esos hooks en código muerto.
- La colección `HistoricoCierresZ` y sus datos históricos se conservan como legado de solo lectura/evidencia. No se purgan ni migran.
- `dalGet` en `crons.js` sigue teniendo otros consumidores; retirar su uso en el cron Z no permite borrar el helper ni el import sin revisar esas llamadas.
- Los registros append-only de MovimientosCaja, cierres, trazas y libros no se borran como tarea de limpieza.

## 4. Hallazgos pendientes y prioridad

**CI post-merge:** sobre `main@d4f5a3a4c83a19f2beb59148126ffee7c58b21d1`, Backend offline quality gates SUCCESS (run `52464859193`) y Wix platform guards SUCCESS (run `52464859130`). Los runs del SHA intermedio `7d069db` quedaron CANCELLED al producirse otra integración.

**P1 — Wix Editor/Runtime:** sincronizar manualmente los cinco HTML embeds y verificar montaje, proporciones, tipografía, responsive y ausencia de scroll en Preview/Runtime. GitHub no actualiza esos elementos.

**P1 — TPV:** ejecutar la batería autenticada de STAFF/PROPIETARIO y gerente; verificar ventas, pagos mixtos, Bizum, devoluciones, CajaActual, arqueo X, segundo recuento, cierre Z, lectura posterior y conciliación contra MovimientosCaja. No ejecutar cobros reales.

**P1 — Reservas:** comprobar configuración real de depósitos en Bookings V2 y el flujo de checkout/estado/persistencia; la CI del mapper no prueba aceptación F1/F2 ni pago.

**P2 — SharePoint:** mantener el dominio closures fail-closed hasta resolver la revisión de privacidad y probar grants/ACL, upload y read-back desde Wix. No activar writers por esta auditoría.

**P2 — Documentación:** STATE-NOW e INDEX no reflejaban todavía las integraciones #2154–#2157; esta actualización los reconcilia con el HEAD vivo.

## 5. Evidencia CI revisada

Checks de PR exactos:
- #2140 `0dfc81b3ebe50578441d3aa7c961673a0c2d761c`: Backend offline SUCCESS; Wix platform guards SUCCESS.
- #2141 `a5d05cba2c085af8c05dead51652138d320dbf5a`: Backend offline SUCCESS; Wix platform guards SUCCESS.
- #2142 `afc95cb942fdbc10c861a2ccc81b18a0d6e99c80`: Backend offline SUCCESS; Wix platform guards SUCCESS.
- #2144 `2e61989c3f9f86ccde122c1733c0b07347decf16`: Backend offline SUCCESS; Wix platform guards SUCCESS.
- #2145 `a031a1286f44eaf9b57e9778bdecf651037811c1`: Backend offline SUCCESS; Wix platform guards SUCCESS.
- #2146 `ac69076a1bdfebc70526cfe7c1563183c274cecf`: Backend offline SUCCESS; Wix platform guards SUCCESS.
- #2147 `641e530d97c122ad07e9e69608efe70cff5303e9`: Backend offline SUCCESS; Wix platform guards SUCCESS; Documentation quality SUCCESS.
- #2149 `b02919991f461e839eb5c72e4835ddd993b7613a`: Backend offline SUCCESS; Wix platform guards SUCCESS.
- #2151 `ffe33fa9d44f5c2ea416e8eb3af5a1786891929a`: Backend offline SUCCESS; Wix platform guards SUCCESS.
- #2152 `4e607e2490354967e941bb9202535b75810eaf9d`: Backend offline SUCCESS; Wix platform guards SUCCESS; Documentation quality SUCCESS. Post-merge #2152 en `b9ad5770adfbc25655a2ac03de0ed4556bdcde52`: los tres SUCCESS.
- #2154 `87ec28b723f4414a71fe44d5fa9cf91dc8ee588e`: Backend offline SUCCESS; Wix platform guards SUCCESS.
- #2155 `9405c9bdfd14d3254a78451a16f8aa8e0fb9a0ae`: Backend offline SUCCESS; Wix platform guards SUCCESS.
- #2156 `ec99bbcd2478901bd92ed97a700596e9f730f825`: Backend offline SUCCESS; Wix platform guards SUCCESS.
- #2157 `7be6937042259af9f2f2d80b3edd796fa325ebcc`: Backend offline SUCCESS; Wix platform guards SUCCESS.
- #2158 `7d7577779354b89b151475c3bbd93257cdc38a28`: Backend offline SUCCESS; Documentation quality SUCCESS.
- #2161 `3b4d813d4da39d7e8ed5b4f6d4777fcd00a25abb`: Backend offline SUCCESS; Wix platform guards SUCCESS.

**Límite:** no se ejecutó aquí npm local, Preview, Runtime Wix, tenant E2E, checkout, cobro, CMS write, Graph ni publicación. La release continúa NO-GO hasta aceptación por dominio.

## 6. Seguimiento posterior al corte

- PR #2158 integró la consolidación documental PR2/PR3; su commit forma parte del historial de `main@d4f5a3a4c83a19f2beb59148126ffee7c58b21d1`. Documentation quality SUCCESS; el check Backend de aquel SHA no se toma como prueba post-merge del HEAD actual.
- PR #2161 corrigió el orden del cron: busca primero el Z canónico ya recuperado y solo aplica `TPV_Z_LEDGER_SCAN_INCOMPLETE` si no lo encuentra y la consulta tiene más resultados. Añadió regresión con 1.001 cierres. PR #2161 fusionada en `main` mediante `d4f5a3a4c83a19f2beb59148126ffee7c58b21d1`; checks de su SHA exacto `3b4d813d4da39d7e8ed5b4f6d4777fcd00a25abb`: Backend offline SUCCESS y Wix platform guards SUCCESS. Checks post-merge de `main@d4f5a3a4c83a19f2beb59148126ffee7c58b21d1`: Backend offline SUCCESS (run `52464859193`) y Wix platform guards SUCCESS (run `52464859130`).
- PR #2160 y #2163 se cerraron como ramas documentales desactualizadas tras cambios concurrentes de base. La versión vigente de la auditoría está en PR #2165, reconstruida desde el HEAD actual.

## 7. Decisión

La limpieza visual/CSS y las correcciones de contrato descritas están integradas en Git. No hay más código que pueda calificarse como obsoleto y eliminarse con seguridad a partir de los diffs revisados. La siguiente reducción de deuda debe partir de call graphs y consumidores actuales, no de nombres legacy ni de borrar artefactos probatorios.

