# Auditoría de impacto y deuda posterior a ediciones — 2026-12-29

**Baseline:** `main@7fc9954ebeab7f4a6232333e2cceed4aad466f01`  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Alcance:** cambios de los chats de trabajo recientes sobre reservas/fianzas, widgets HTML, TPV, cierres Z, datos CMS, trazas y exportación documental.  
**Método:** contraste de PR/diffs, contenido actual de los archivos afectados, referencias activas y checks del SHA exacto. No se atribuye a esta auditoría una prueba Wix Runtime que no se haya ejecutado.

## 1. Resultado ejecutivo

- `main` está en `7fc9954ebeab7f4a6232333e2cceed4aad466f01`. Las PR #2151–#2157 revisadas están integradas; PR abiertas: **0** en la lectura del repositorio de este corte.
- Los checks Backend offline y Wix platform guards de los SHA de PR revisados terminaron SUCCESS. Documentation quality también SUCCESS donde estaba configurado.
- Los workflows post-merge de `main@7fc9954ebeab7f4a6232333e2cceed4aad466f01` terminaron **CANCELLED** tras la integración concurrente de PR #2156/#2157. Por tanto, no hay evidencia de CI post-merge verde sobre este SHA final.
- No se ha demostrado sincronización de los HTML embeds en Wix Editor clásico ni aceptación visual, TPV Runtime autenticado, checkout/pago E2E, persistencia/read-back de negocio ni ejecución Graph/SharePoint.
- La auditoría no encontró otro bloque de código demostrablemente muerto en los diffs revisados que pueda eliminarse sin riesgo. No se borran validadores, colecciones ni datos históricos por semejanza de nombre.

## 2. Matriz de cambios e impacto

| PR | Cambio integrado | Impacto / deuda residual |
|---|---|---|
| #2147 / #2148 | Mapper de depósitos Bookings V2 alineado con la combinación nativa aceptada por el endpoint; cierre documental. | Contrato offline y read-back de configuración no prueban checkout, cobro ni Runtime. La auditoría de disponibilidad posterior detecta servicios >100 EUR sin depósito configurado; no declarar fianzas operativas. |
| #2149 / #2150 | Avenir Light y ajuste de proporciones de los cinco widgets; cierre documental. | Los cuerpos HTML y scripts inline se mantuvieron idénticos. La fuente no está embebida y depende de disponibilidad local. Requiere copia manual al Editor clásico y comprobación visual. |
| #2151 | Retención de ControlOperativo y validación de updates parciales CitasF2 para DATETIME/enums. | CitasF2 no recibe expiresAt. No demuestra consistencia de datos Runtime ni conciliación completa de F1/F2. |
| #2152 / #2153 | Consolidación del CSS de #html1; retirada de posicionamiento de grid obsoleto y cargas Google Fonts sin uso; evidencia documental. | No se borraron selectores sin demostrar que carecían de consumidores. Los cinco embeds siguen pendientes de sincronización/validación Wix. |
| #2146 | Pruebas de contrato de proyección Wix CMS → SharePoint y gate de privacidad laboral. | Son pruebas offline con fixtures QA; no acreditan grants, ACL, Graph upload/read-back ni operación del writer. |
| #2154 | Bizum se proyecta en bizumAmount; exportación de cierres toma MovimientosCaja/TPV_LOGICAL_TICKET_Z; retirada de una rama inalcanzable de insertItem para HistoricoCierresZ. | La ruta de cierres SharePoint sigue fail-closed por privacidad. Sin sincronización Graph real. El hook CMS y el validador histórico siguen activos y no son código muerto. |
| #2155 | Lectura paginada de trazas de ejecución, máximo 20 páginas de 100 registros. | Límite deliberado de 2.000 filas; el fallo por límite y los envelopes inválidos se rechazan. PR #2157 eleva el límite del lector a 100 páginas; el cleanup conserva su límite independiente de 20. |
| #2156 | Cron nocturno consulta el ledger TPV canónico en MovimientosCaja; HistoricoCierresZ deja de ser la condición de existencia. | El cron sigue siendo observacional: no crea Z, no firma y no modifica CajaActual. CI de PR SUCCESS; CI post-merge final CANCELLED. |
| #2157 | Extiende paginación del lector a 10.000 registros y conecta exportación CSV del libro de facturas expedidas. | El CSV usa el agregador existente y exige acceso de colaborador y gerente; es lectura/exportación, no writer fiscal ni remisión AEAT. Debe mantenerse fuera de cualquier interpretación de Veri*Factu/producción fiscal. |

## 3. Limpieza de código: qué se elimina y qué se conserva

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

**P0 — CI final:** repetir/obtener Backend offline quality gates y Wix platform guards sobre el SHA final `7fc9954ebeab7f4a6232333e2cceed4aad466f01`; los runs post-merge observados quedaron CANCELLED. No confundir los checks verdes de los SHA de PR con el resultado post-merge.

**P1 — Wix Editor/Runtime:** sincronizar manualmente los cinco HTML embeds y verificar montaje, proporciones, tipografía, responsive y ausencia de scroll en Preview/Runtime. GitHub no actualiza esos elementos.

**P1 — TPV:** ejecutar la batería autenticada de STAFF/PROPIETARIO y gerente; verificar ventas, pagos mixtos, Bizum, devoluciones, CajaActual, arqueo X, segundo recuento, cierre Z, lectura posterior y conciliación contra MovimientosCaja. No ejecutar cobros reales.

**P1 — Reservas:** comprobar configuración real de depósitos en Bookings V2 y el flujo de checkout/estado/persistencia; la CI del mapper no prueba aceptación F1/F2 ni pago.

**P2 — SharePoint:** mantener el dominio closures fail-closed hasta resolver la revisión de privacidad y probar grants/ACL, upload y read-back desde Wix. No activar writers por esta auditoría.

**P2 — Documentación:** STATE-NOW e INDEX no reflejaban todavía las integraciones #2154–#2157; esta actualización los reconcilia con el HEAD vivo.

## 5. Evidencia CI revisada

Checks de PR exactos:
- #2146 `ac69076a1bdfebc70526cfe7c1563183c274cecf`: Backend offline SUCCESS; Wix platform guards SUCCESS.
- #2147 `641e530d97c122ad07e9e69608efe70cff5303e9`: Backend offline SUCCESS; Wix platform guards SUCCESS; Documentation quality SUCCESS.
- #2149 `b02919991f461e839eb5c72e4835ddd993b7613a`: Backend offline SUCCESS; Wix platform guards SUCCESS.
- #2151 `ffe33fa9d44f5c2ea416e8eb3af5a1786891929a`: Backend offline SUCCESS; Wix platform guards SUCCESS.
- #2152 `4e607e2490354967e941bb9202535b75810eaf9d`: Backend offline SUCCESS; Wix platform guards SUCCESS; Documentation quality SUCCESS. Post-merge #2152 en `b9ad5770adfbc25655a2ac03de0ed4556bdcde52`: los tres SUCCESS.
- #2154 `87ec28b723f4414a71fe44d5fa9cf91dc8ee588e`: Backend offline SUCCESS; Wix platform guards SUCCESS.
- #2155 `9405c9bdfd14d3254a78451a16f8aa8e0fb9a0ae`: Backend offline SUCCESS; Wix platform guards SUCCESS.
- #2156 `ec99bbcd2478901bd92ed97a700596e9f730f825`: Backend offline SUCCESS; Wix platform guards SUCCESS.
- #2157 `7be6937042259af9f2f2d80b3edd796fa325ebcc`: Backend offline SUCCESS; Wix platform guards SUCCESS.

**Límite:** no se ejecutó aquí npm local, Preview, Runtime Wix, tenant E2E, checkout, cobro, CMS write, Graph ni publicación. La release continúa NO-GO hasta aceptación por dominio.

## 6. Seguimiento posterior al corte

- PR #2158 integró la consolidación documental PR2/PR3 en `main` como `7fc9954ebeab7f4a6232333e2cceed4aad466f01`. Backend offline quality gates seguía IN_PROGRESS al corte; Documentation quality SUCCESS.
- La revisión de escala del cron nocturno detectó que `hasMore` se evaluaba antes de buscar un Z ya recuperado. PR #2161 propone el orden seguro y una regresión con 1.001 cierres. En el momento de esta actualización sus checks Backend offline y Wix platform guards están IN_PROGRESS; no se declara integrado ni corregido en `main`.
- PR #2160 (versión documental anterior) quedó desactualizada/dirty al entrar #2158 y se sustituye por esta actualización desde el HEAD vigente; no se fusiona esa rama antigua.

## 7. Decisión

La limpieza visual/CSS y las correcciones de contrato descritas están integradas en Git. No hay más código que pueda calificarse como obsoleto y eliminarse con seguridad a partir de los diffs revisados. La siguiente reducción de deuda debe partir de call graphs y consumidores actuales, no de nombres legacy ni de borrar artefactos probatorios.

