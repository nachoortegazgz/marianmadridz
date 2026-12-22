# MVP TPV — alcance D

**Alcance aprobado:** ventas + caja + cierre Z.  
**Estado de entrega:** **NO-GO**. No hay evidencia Runtime suficiente para declarar MVP operativo.  
**Corte de evidencia:** 2026-12-18 · **main:** `0d538451bae7eb2a672b943bc1845a7810b3bce6`.

## Aceptación — 10 criterios simultáneos

| # | Criterio | Estado | Evidencia / pendiente |
|---:|---|---|---|
| 1 | E2E read-only Wix Test/Preview PASS | NOT RUN | Sin URL Preview verificada ni sesión de navegador. |
| 2 | E2E write con `QA-` y read-back CMS PASS | NOT RUN | Bloqueado hasta verificar almacenamiento y efectos externos. |
| 3 | Prefijo `QA-` obligatorio en backend | CODE VERIFIED IN PR #1482; NOT IN MAIN | La PR incorpora generación/rechazo; falta integración y Runtime. |
| 4 | Member autorizado / no autorizado rechazado | PR #1620; CI/RUNTIME PENDING | TPV usa `Permissions.Anyone` como transporte y `currentMember.getRoles()` en backend; STAFF/PROPIETARIO/Admin autorizan operaciones ordinarias y PROPIETARIO/Admin las administrativas. Wix Runtime publicado debe certificar miembros y colaboradores. |
| 5 | Idempotencia y concurrencia verificadas | OFFLINE PARTIAL; RUNTIME NOT RUN | No existe `ProcessedEvents` en inventario; no crear colección paralela. Falta prueba concurrente y read-back. |
| 6 | Puente con origen autenticado | LIMITACIÓN ABIERTA | Wix `HtmlComponent.onMessage` documenta `event.data`, no un origen autenticado. Nonce/bridgeId correlaciona sesión, no autentica origen web. |
| 7 | Backend ≤500 líneas | NOT VERIFIED | No hay conteo reproducible del alcance MVP en CI. |
| 8 | Un único flag `WIX_TPV_E2E_MODE` | NOT VERIFIED | Requiere inventario de referencias y comprobación en CI. |
| 9 | Onboarding de nuevo dev ≤30 min | NOT VERIFIED | No se ha ejecutado prueba cronometrada. |
| 10 | README ≤20 líneas por módulo | NOT VERIFIED | No existe conteo completo acreditado. |

## Entorno Wix: distinción obligatoria

- Site Context confirma sitio **Draft**, Editor clásico y Velo habilitado. No devuelve URL Preview ni acredita Sandbox por colección.
- **Editor Preview** puede utilizar colecciones Sandbox opcionales cuando están habilitadas; la sesión Preview tiene rol Admin y no acredita permisos Member/no-Staff.
- **Test Site** (`?rc=test-site`) comparte la base CMS con la revisión publicada. Sus escrituras afectan a ambas versiones; no es aislamiento CMS.
- Algunas colecciones de Wix Apps solo tienen versión Live.
- Wix Payments está instalado. La API devolvió 8 transacciones históricas, incluida una tarjeta aprobada; el estado actual de conexión del proveedor no está verificado.
- No ejecutar E2E write hasta identificar el entorno exacto, comprobar almacenamiento por colección y verificar proveedor de pago y efectos externos.

## Hallazgos CMS

- Inventario: 45 colecciones.
- `CajaActual`: 1 registro (`PRUEBA`, `OPEN`).
- `TransaccionesTPV`: 1 registro (`PRUEBA`, `SIMULATED`); su esquema no incluye `environment`, `fixtureId`, `testRunId` ni `commitSha`.
- `MovimientosCaja`: 1 registro (`ENTRADA_SIMULADA`).
- `AeatFiscalLedger`: 0 registros.
- `AeatFiscalOutbox`: 0 registros.
- No se encontró `ProcessedEvents`. No se creó almacenamiento paralelo.
- No se modificaron datos, permisos, secretos, pagos ni configuración Wix.

## Estado de integración

- PR #1482: marcadores QA y runner de aceptación; CI offline PASS, pendiente Runtime y merge.
- PR #1484: identidad criptográfica del puente; CI offline PASS, pendiente Runtime y merge.
- PR #1483: runbook operador corregido y fusionado en main.
- PR #1486: documentación de evidencia Wix y cierre; CI pendiente.
- PR #1481: rama documental antigua con conflictos; revisar cambios no portados antes de cerrar.

## Condición de cierre

No declarar MVP ni GO hasta que los diez criterios estén acreditados con evidencia proporcional. La CI offline no sustituye E2E Wix. No publicar, no activar pagos reales, no habilitar AEAT ni fusionar código TPV sin aceptación Runtime y del propietario.

**Informe:** [WIX-TPV-RUNTIME-VERIFICATION-2026-12-18.md](../WIX-TPV-RUNTIME-VERIFICATION-2026-12-18.md).  
**Runbook:** [PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md](../PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md).
