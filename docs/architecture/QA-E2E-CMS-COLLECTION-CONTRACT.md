# Contrato de colección CMS para anotaciones E2E sintéticas

**Estado:** contrato de diseño para revisión del propietario; no provisionado en Wix.  
**Destino:** colección CMS propia LIVE `QAE2ESimulaciones` del Site ID Marian Madrid.  
**Autoridad:** instrucción del propietario del 2026-12-22 para usar CMS LIVE en anotaciones sintéticas.  
**Límite:** no habilita reservas, TPV, pagos, cierres, notificaciones, automatizaciones, SharePoint sync ni remisiones fiscales.

## 1. Propósito y límites

Almacenar exclusivamente evidencia técnica sintética de ejecuciones QA. No es una colección de negocio, no sustituye logs ni ledger, no crea F1/F2 y no alimenta consumidores operativos.

La colección es independiente de:
- `CitasF2`: proyección de la saga de reservas.
- `ControlOperativo`: locks, idempotencia, claims, webhooks y auditoría TPV.
- `RegistroIntegracion`: eventos técnicos append-only.
- Caja, ventas, transacciones, devoluciones, pedidos, pagos y ledgers fiscales.
- Colecciones Wix App (Bookings, Orders, Payments), cuyos datos permanecen LIVE.

## 2. Contrato de campos

| Campo | Tipo lógico | Requerido | Regla |
|---|---|---:|---|
| `testRunId` | string | Sí | UUID aleatorio por ejecución; clave para consulta y limpieza selectiva. |\n| `qaMarker` | string | Sí | Formato obligatorio `QA-AAAAMMDD-XXXXXXX`, generado/validado por `qaRecordMarker.js`; la fecha solo aporta trazabilidad. |
| `scenarioId` | string | Sí | Identificador estable del caso QA; sin nombres ni datos de personas. |
| `status` | enum string | Sí | `STARTED`, `PASS`, `FAIL` o `BLOCKED`. Los registros se eliminan por `testRunId`; no se conserva un estado `CLEANED`. |
| `recordNature` | string | Sí | Valor fijo `SYNTHETIC_TEST`. |
| `environment` | string | Sí | Valor fijo `WIX_EDITOR_PREVIEW_LIVE_CMS`. |
| `commitSha` | string | Sí | SHA Git completo de 40 caracteres. |
| `traceId` | string | No | Correlación técnica opaca; nunca incluir tokens ni PII. |
| `schemaVersion` | string | Sí | Versión del contrato de esta colección. |
| `createdAt` | datetime | Sí | Fecha UTC de creación generada por backend. |
| `evidenceJson` | object | Sí | Allowlist de resultados booleanos, contadores y códigos de error no sensibles; sin payloads crudos. |

Wix puede añadir su campo de sistema `_id`. No almacenar `bookingId`, `contactId`, `memberId`, nombre, email, teléfono, dirección, tokens, cookies, payment IDs, datos bancarios ni respuestas completas de Wix.

## 3. Permisos y ruta de escritura

- Permisos de colección: `ADMIN` para read/insert/update/remove.
- Data permissions de item: `PRIVILEGED` para read/insert/update/remove.
- Solo backend autorizado puede escribir; nunca desde widgets, frontend, miembros o llamadas directas del navegador.
- La escritura debe pasar por el DAL existente y su política centralizada. No añadir una vía directa a `@wix/data` ni un bypass de hooks.
- No crear hooks, automations, webhooks ni consumidores para esta colección.
- No conceder acceso público ni acceso de Site Member.

La configuración anterior es el objetivo de provisión; debe confirmarse mediante read-back de Wix antes de considerar la colección lista. No se afirma que la colección exista ni que estos permisos estén aplicados.

## 4. Idempotencia, lectura y limpieza

- Cada registro pertenece a un único `testRunId`; nunca agrupar ejecuciones diferentes.
- El writer debe rechazar campos fuera de la allowlist, validar `qaMarker` con `qaRecordMarker.js` y rechazar valores `recordNature` o `environment` distintos de los fijados.
- Read-back consistente después de insertar; la evidencia de éxito exige recuperar el mismo `testRunId`, `scenarioId`, `commitSha` y `recordNature`.
- Limpieza selectiva solo por `testRunId`, después de inspeccionar el conjunto exacto de IDs a eliminar. Nunca ejecutar limpieza global ni por fecha.
- Si la inserción tiene resultado incierto, consultar primero por `testRunId`; no repetir a ciegas.
- La política y el plazo de retención se deben fijar antes de habilitar una limpieza automática.

## 5. Guardas de operación

La colección LIVE se limita a anotaciones documentales/técnicas. La autorización del propietario para estas anotaciones no autoriza escrituras en Wix App collections ni operaciones comerciales.

Mantener bloqueados:
- creación/cancelación de reservas F1/F2;
- ventas, pedidos, movimientos, devoluciones, caja y cierres Z;
- pagos, capturas, PSP y devoluciones externas;
- notificaciones a clientes/personal y automatizaciones;
- Power Automate, SharePoint sync/writers externos y AEAT.

La ausencia declarada de actividad comercial real no demuestra por sí sola que Wix haya desactivado notificaciones o integraciones. Ninguna anotación debe invocar estos canales.

## 6. Criterios de aceptación antes de provisionar

1. Revisión humana del presente contrato y confirmación de los campos/retención.
2. Provisionar `QAE2ESimulaciones` como colección NATIVE en Wix CMS LIVE.
3. Read-back de colección, campos y permisos efectivos.
4. Verificar que no tiene hooks, automations, webhooks ni consumidores operativos.
5. Implementar writer backend con validación allowlist, autorización server-side, idempotencia y auditoría.
6. Ejecutar una única anotación sintética con `testRunId` identificado y verificar read-back.
7. Probar limpieza selectiva por ese mismo `testRunId` y confirmar cero efectos externos.

Hasta cerrar estos criterios, el contrato está diseñado pero la colección no está provisionada y no se han insertado registros.
