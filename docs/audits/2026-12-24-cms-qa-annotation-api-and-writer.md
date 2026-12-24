# Auditoría — anotaciones QA CMS: API roundtrip y eliminación del gate Draft

**Fecha:** 2026-12-24  
**Rama:** `fix/qa-cms-annotation-writer-native-v2`  
**Baseline:** `main@f92a3b8eae8949a3084bc8275b8374ff55871527`

## Resultado tenant comprobado

Se verificó la colección real `QAE2ESimulaciones` antes de escribir:

- Tipo `NATIVE`; permisos de colección `ADMIN` para insert/update/remove/read.
- Permisos por elemento `PRIVILEGED`.
- Único plugin encontrado: `EDITABLE_PAGE_LINK`; no hay Draft Items plugin.
- No se alteraron permisos, esquema, hooks ni automatizaciones.

Se creó una sola anotación sintética mediante Wix Data API y se verificó con GET del ID y consulta independiente por `testRunId`:

| Campo | Valor |
|---|---|
| ID | `QA_c41a5c2f8b164e319c2a202612240001_CMS-DATA-API-ROUNDTRIP_PASS` |
| testRunId | `c41a5c2f-8b16-4e31-9c2a-202612240001` |
| Marcador | `QA-20261224-0000001` |
| Escenario / estado | `CMS-DATA-API-ROUNDTRIP / PASS` |
| Naturaleza / entorno | `SYNTHETIC_TEST / WIX_LIVE_CMS` |
| SHA | `c9e16acabab76ac9db8603ff702a4d64a879bfbe` |
| Evidencia | `recordCount=1`, `runtimeLayer=TENANT` |

**PASS acreditado:** insert/read-back de la colección mediante Wix Data API. No equivale a ejecución del WebMethod Velo, ni TPV E2E, ni reservas, pagos o conciliación fiscal. Total posterior de la colección: 11 elementos (8 heredados no conformes, 2 anotaciones sintéticas previas conformes y esta nueva fila PASS).

## Cambio de código propuesto

- Los WebMethods create/read/cleanup quedan bajo `Permissions.Admin`; se eliminan guards paralelos de roles TPV/Bookings.
- Se añade `insertQaE2eAnnotation`, un writer DAL fijado a `QAE2ESimulaciones`, con naturaleza/entorno sintéticos; no usa `adminDraftInsertItem`, no requiere modo Draft y no amplía la allowlist general.
- Se añade `removeQaE2eAnnotation`, también fijado a la colección, con lectura fuerte, versión esperada, naturaleza/entorno sintéticos y read-back de ausencia.
- Se eliminan QAE2E de `CMS_DRAFT_OWN_COLLECTIONS`, de los scopes de mantenimiento Draft y de la política de borrado Draft. La política Draft de otras colecciones permanece.
- Se conservan validación de esquema, marcador, UUID, SHA, evidencia escalar allowlisted, idempotencia, proyección sin PII y protección del lote histórico `TPV-1797976047595`.
- No se modifica ninguna política AEAT/SIF/Veri*Factu, ledger, outbox, remisión o aislamiento fiscal. Los gates fiscales siguen cerrados.

## Pruebas y límites

- Wix Data API insert: PASS.
- Wix Data API GET/read-back: PASS.
- Consulta independiente por testRunId: PASS (1 resultado exacto).
- CI de la rama: pendiente de ejecutar sobre el SHA final de PR.
- WebMethod Velo Runtime: NOT RUN.
- TPV E2E autenticado: NOT RUN.
- Test Site: GetSiteContext sigue mostrando sitio Draft. No se publicó ni desplegó Wix; la conexión GitHub disponible no expone workflow dispatch manual.
- No se crearon bookings, transacciones TPV, movimientos de caja, pagos, cierres, notificaciones, uploads Graph ni eventos AEAT. No se modificaron ni borraron registros previos.

## Criterio de aceptación pendiente

Para declarar el E2E solicitado debe ejecutarse el WebMethod desde un Runtime Wix disponible, con la identidad Wix autorizada, generar la anotación PASS desde el flujo real, leerla después desde el mismo WebMethod y verificarla en CMS por el mismo testRunId. El PASS de Data API no sustituye ese paso. No publicar el sitio ni disparar flujos de Bookings/TPV hasta resolver la precondición Runtime y contener efectos externos.
